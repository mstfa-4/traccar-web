# گزارش بررسی و رفع باگ‌ها — نسخه فارسی/راست‌به‌چپ `traccar-web`

**شاخه:** `arena/5340e189-traccar-web` — **پایه:** traccar-web v6.17.0
**گستره:** کل کد `src/` (۷۱ فایل تغییر یافت، ۶۷۱ خط افزوده / ۲۶۷ خط حذف‌شده)
**وضعیت راستی‌آزمایی:** `npx eslint .` → کد خروج ۰ | `npx vite build` → کد خروج ۰ (پیش‌کش ۱۸۰ فایل)

در این بررسی دو لایه باگ جدا شده است: **الف) رگرسیون‌های اختصاصی این فورک** (کدی که در بازطراحی فارسی افزوده یا بازنویسی شده بود) و **ب) نقص‌های ارث‌برده از بالادست** (traccar-web) که در این نسخه هم وجود داشتند. باگ‌ها به ترتیب شدت (بحرانی → متوسط → پایین) فهرست شده‌اند.

---

## ۱) باگ‌های بحرانی — صفحه سفید / از کار افتادن کامل

### ۱-۱. مقایسه‌ی نام دستگاه‌ها در تمام گزارش‌ها (رگرسیون فورک)
`src/common/util/deviceEquality.js`

نسخه‌ی پیشین این تابع برای تشخیص «دستگاه تغییر کرده» فقط `deviceId` را مقایسه می‌کرد و هنگام تغییر نام دستگاه یا افزودن/حذف دستگاه از فهرست، نتیجه‌ی نادرست می‌داد. پیامد: جدول‌های گزارش با داده‌ی کهنه به‌روزرسانی می‌شدند و در حالت حذف دستگاه، `devices[deviceId].name` روی `undefined` فرود می‌آمد.

**رفع:** بازنویسی تابع با مقایسه‌ی عمیق و ایمن `id`/فیلدها؛ در ۶ صفحه گزارش (`Trip`, `Summary`, `Stop`, `Event`, `Geofence`, `Combined`) دسترسی به نام دستگاه به `devices[x]?.name || x` تغییر کرد.

### ۱-۲. سرریز پشته در نمودار گزارش (رگرسیون فورک)
`src/reports/ChartReportPage.jsx`

```js
const minValue = values.length ? Math.min(...values) : 0;   // ← قبل
```
برای گزارش‌های بزرگ (بیش از ~۱۰۰ هزار مقدار عددی) پخش آرایه در آرگومان‌های `Math.min/Math.max` خطای `Maximum call stack size exceeded` می‌داد و کل صفحه نمودار سفید می‌شد. با ۳۰۰٬۰۰۰ مقدار در نود بازتولید شد.

**رفع:** جایگزینی با یک `reduce` بدون پخش آرایه (تست شد: آرایه غیرخالی و خالی هر دو مقدار درست می‌دهند).

### ۱-۳. خطای JSON.parse در نشست و سوکت
`src/SocketController.jsx`، `src/UpdateController.jsx`

پیام‌های WebSocket (و پاسخ نسخه/به‌روزرسانی) بدون محافظ `JSON.parse` می‌شدند؛ یک پیام ناقص یا غیر-JSON باعث استثنای مهارنشده و توقف زنجیره‌ی پردازش موقعیت‌ها می‌شد.

**رفع:** `try/catch` کامل روی تفسیر پیام، `attributes?.`، و محافظ روی `testNotificators` در صفحه اعلان.

### ۱-۴. مسیریابی توکن در `Navigation.jsx` (رگرسیون فورک)
`src/Navigation.jsx`

پارامترهای کوئری (توکن اشتراک/ورود خودکار) با `fetch` بدون بررسی وضعیت خوانده می‌شدند و `setSearchParams` در مسیر خطا اجرا نمی‌شد؛ نتیجه: حلقه‌ی نامحدود تلاش ورود با توکن نامعتبر.

**رفع:** `fetchOrThrow` + `try/finally` و پاک‌سازی *همیشه* انجام‌شده‌ی پارامترها از URL.

### ۱-۵. حلقه‌ی بی‌پایان در تخصیص زبان کاربر
`src/common/components/LocalizationProvider.jsx`

افکت ذخیره‌ی زبان به `user` وابسته بود؛ چون `useSelector` در هر به‌روزرسانی نشست (مثلاً هر تغییر تم) شیء جدید برمی‌گرداند، برای کاربر **readonly** (که `PUT` او با ۴۰۳ رد می‌شود) درخواست ناموفق با هر تغییر نشست تکرار می‌شد و Snackbar خطا پشت‌سرهم نمایش داده می‌شد.

**رفع:** محافظ `attemptedLanguageRef` — ذخیره‌ی زبان فقط یک‌بار برای هر `user.id`.

### ۱-۶. لودر همیشگی هنگام خطای شبکه در شروع برنامه
`src/App.jsx`

اگر `GET api/session` با خطای شبکه (یا ۵xx) مواجه می‌شد، `user` تهی می‌ماند و کاربر برای همیشه روی `<Loader />` می‌ماند؛ هیچ مسیر بازیابی وجود نداشت. همچنین فقط ۴۰۱ به `/login` هدایت می‌شد و بقیه‌ی خطاها بی‌صدا رد می‌شدند.

**رفع:** تفکیک سه حالت (۴۰۱ → ورود، خطای شبکه/۵xx → تلاش مجدد با تأخیر ۳ ثانیه‌ای، موفق → ادامه) با شمارنده‌ی `sessionRetry`.

---

## ۲) باگ‌های شدید — داده‌ی خراب / نشت حافظه / نمایش نادرست

### ۲-۱. نشت `ObjectURL` در صفحه‌ی بارگذاری ورود (رگرسیون فورک)
`src/common/util/loadingMedia.js` + `src/login/LoginSplash.jsx`

هر بار نمایش GIF/MP4 مدیر، یک `URL.createObjectURL(blob)` ساخته می‌شد و **هرگز** `revokeObjectURL` نمی‌شد. با هر ورود/تغییر فایل، بلاب در حافظه می‌ماند (نشت تدریجی).

**رفع:** `toMediaResult` تابع `revoke` را برمی‌گرداند؛ `LoginSplash` آن را در cleanup (تغییر فایل و unmount) و در مسیر «نتیجه پس از لغو» فراخوانی می‌کند. خواندن بدنه‌ی خراب از Cache API هم با `try/catch` به دریافت مجدد از سرور هدایت شد.

### ۲-۲. پیام خالی/HTML خام در Snackbar
`src/common/util/fetchOrThrow.js`، `src/reactHelper.js`

```js
throw new Error(await response.text());   // ← قبل
```
- پاسخ **بدنه‌خالی** (۵۰۲ از پراکسی، ۴۰۴ بدون متن) → `Error` با پیام خالی → Snackbar تهی، کاربر هیچ بازخوردی نمی‌گرفت.
- پاسخ **HTML** (صفحه‌ی خطای Nginx) → تگ‌های خام در Snackbar.
- در `reactHelper`، `error.message` برای پرتاب‌های غیر-Error (رشته/آبجکت/`undefined`) `undefined` بود.

**رفع:** انتخاب هوشمند پیام (متن غیر-HTML تا ۳۰۰ کاراکتر، وگرنه «کد + statusText»)، افزودن `error.status` برای مصرف‌کننده‌ها، و تابع `toErrorMessage` که رشته/Error/سایر را به پیام قابل نمایش تبدیل می‌کند.

### ۲-۳. `rgb(NaN, …)` در رنگ‌بندی سرعت
`src/common/util/colors.js`

`getSpeedColor` با سرعت‌های مساوی (`max === min`) یا نامعتبر به تقسیم بر صفر و `rgb(NaN, NaN, NaN)` می‌رسید؛ CSS چنین رنگی را نامعتبر می‌داند و نشانگر/مسیر بی‌رنگ می‌شد. با `Infinity`/`undefined` هم شکست می‌خورد.

**رفع:** محاسبه‌ی NaN-safe با نسبت خنثی `0.5` (تست نود روی چهار حالت: مساوی، ±Infinity، بدون سرعت).

### ۲-۴. انتخاب نقشه‌ی اشتباه با تطبیق زیررشته‌ای (رگرسیون فورک)
`src/map/core/MapView.jsx`

```js
activeMapStyles.includes(s.id)   // ← قبل: تطبیق زیررشته، نه عضو دقیق
```
با شناسه‌های `osm` و `osm-hot`، عضویت در *آرایه* با `includes` تطبیق نبود؛ افزون بر آن، وقتی استایل ذخیره‌شده در تنظیمات سرور نبود، بدون fallback، `styles[0].id` روی آرایه‌ی خالی استثنا می‌داد.

**رفع:** `Set` دقیق از شناسه‌های trim‌شده، fallback «osm → اولین استایل موجود»، و محافظ طول آرایه پیش از خواندن `styles[0]`.

### ۲-۵. نمایش نادرست پالت کاربر روی دستگاه جدید (رگرسیون فورک)
`src/common/components/PaletteSwitcher.jsx`، `src/settings/AccountPage.jsx`، `src/settings/PreferencesPage.jsx`

پالت اختصاصی کاربر در `user.attributes.palette` (متای سرور) ذخیره می‌شود، اما همه‌ی این کامپوننت‌ها **فقط** `localStorage` را می‌خواندند. روی دستگاه/مرورگر جدید (کش خالی) کاربر «فیروزه‌ای» را انتخاب‌شده می‌دید در حالی که پالت واقعی او چیز دیگری بود. همچنین `PreferencesPage` برای مقدار پالت نامعتبر در `Select`، هشدار MUI و مقدار خالی می‌داد.

**رفع:** اولویت `user.attributes.palette` → `localStorage` → `teal` در هر سه محل؛ `themeMode` هم از ویژگی کاربر خوانده می‌شود؛ `Select` پالت با `hasOwnProperty` روی `PALETTES` اعتبارسنجی می‌شود.

### ۲-۶. شدت پیام‌ها و شمارنده‌های اعلان بدون محافظ
`src/common/components/BottomMenu.jsx`

- پاسخ `api/notifications` در محیط‌های خاص متن ساده/آبجکت نبود → `.length` روی غیرآرایه استثنا می‌داد.
- تایمر ۶۰ ثانیه‌ای شمارش اعلان با هر تغییر مسیر تخریب و از نو ساخته می‌شد؛ عملاً در حین جابه‌جایی بین صفحات هرگز اجرا نمی‌شد و شمارنده کهنه می‌ماند.

**رفع:** `Array.isArray` guard، افکت واحد وابسته به `pathname` با فلگ `cancelled`، abort در cleanup و تایمر ۶۰ ثانیه‌ای که مستقل از ناوبری زنده می‌ماند.

### ۲-۷. نوع داده‌ی معیوب در `usePersistedState`
`src/common/util/usePersistedState.js`

اگر مقدار ذخیره‌شده در `localStorage` از نسخه‌ی دیگری با نوع متفاوت بود (مثلاً `hiddenMapLayers` که باید آرایه باشد ولی `"null"` یا عدد بود)، مصرف‌کننده `.includes`/`.map` می‌زد و صفحه استثنا می‌داد. `JSON.parse` نیز بدون `try/catch` بود.

**رفع:** بررسی هم‌خوانی نوع پیش‌فرض (آرایه/آبجکت/بولین/عدد) و حذف کلید معیوب + بازگشت به پیش‌فرض؛ `JSON.parse` ایمن؛ همگام‌سازی بین تب‌ها با رویداد `storage` (جدول تست منطق در نود اجرا شد).

### ۲-۸. جابه‌جایی نقشه به مرکز `NaN`
`src/map/MapCamera.js`

با `position` بدون `latitude`/`longitude`، `map.jumpTo` با مختصات NaN فراخوانی می‌شد و MapLibre استثنا می‌داد.

**رفع:** `Number.isFinite` روی هر دو مختصات پیش از `jumpTo`.

---

## ۳) باگ‌های متوسط — از کار افتادن قابلیت‌ها

| # | فایل | مشکل | رفع |
|---|---|---|---|
| ۳-۱ | `src/settings/PreferencesPage.jsx` | `onChange` سلکت‌های چندگانه‌ی استایل/پوشش نقشه با `clicked`/`child` نامعتبر استثنا می‌داد (MUI 9: امضای `(event, child)`) | جست‌وجوی ایمن `mapStyles?.find(s => s.id === child?.props?.value)` + بازگشت زودهنگام |
| ۳-۲ | `src/settings/UserPage.jsx` | پارامتر `attribute` در URL فقط در مسیر موفق پاک می‌شد؛ در خطا در URL می‌ماند و بار بعد فرم را خراب می‌کرد | حذف بی‌قید‌وشرط در `finally` |
| ۳-۳ | `src/store/session.js` | `web.liveRouteLength` نامعتبر (۰/منفی/`NaN`) → مسیر زنده‌ای بدون نقطه یا حلقه‌ی محاسباتی | زنجیره‌ی `??` + محدودسازی `Math.min(Math.max(Math.floor(Number(v)) || 10, 1), 1000)` |
| ۳-۴ | `src/map/core/mapUtil.js` | `geofenceToFeature` با `area` خالی یا WKT نامعتبر (`parse('garbage')` → `null`) روی `undefined` می‌شکست | خروجی Polygon خالی و ایمن |
| ۳-۵ | `src/reports/CombinedReportPage.jsx` | `positions`/`events`/`route` غایب → استثنا؛ کلید سطر تکراری | `(item.x || [])` و کلید ترکیبی `${deviceId}_${event.id}` |
| ۳-۶ | `src/reports/ChartReportPage.jsx` | پس از گزارش جدید، `selectedTypes` شامل نوع‌های ناموجود می‌ماند (سری خالی در نمودار) | محدودسازی انتخاب‌ها به انواع موجود |
| ۳-۷ | `src/reports/StatisticsPage.jsx` | `key={item.id}` در حالی که سطر آمار `id` ندارد → کلید `undefined` و هشدار React | `key={item.id ?? item.captureTime ?? index}` |
| ۳-۸ | `src/settings/SharePage.jsx` | تاریخ انقضای نامعتبر → `RangeError` از dayjs | بازگشت ایمن به مقدار پیش‌فرض |
| ۳-۹ | `src/settings/CalendarPage.jsx` | `parseRule`/حالت ساده/`atob` بدون محافظ → استثنا در تقویم خراب | تحلیل و رمزگشایی ایمن |
| ۳-۱۰ | `src/map/draw/MapGeofenceEdit.jsx` | `draw.get` پس از حذف لایه `null` برمی‌گرداند؛ `fittedGeofenceRef` هم نبود | محافظ `null` + `fitBounds` یک‌باره |
| ۳-۱۱ | `src/other/GeofencesPage.jsx` | `handleFile` بدون بازنشانی input، فیلتر `trkpt`، بررسی «حداقل ۲ نقطه» و `reader.onerror` | همه افزوده شد |
| ۳-۱۲ | `src/common/util/usePersistedState.js` / `MapSwitcher.jsx` | `hiddenMapLayers` غیرآرایه در سه نقطه‌ی خواندن/نوشتن | هم‌گون‌سازی به آرایه |
| ۳-۱۳ | `src/settings/UsersPage.jsx` | سوییچ «موقت» بدون `checked` کنترل‌شده (باگ بالادست) | `checked` صریح |
| ۳-۱۴ | `src/common/components/JalaliDateTimeField.jsx` | ترکیب تاریخ/ساعت انتخاب‌شده مقدار قبلی را نگه می‌داشت (`commitValue`/`withPickedTime`) | منطق بازنویسی و با شبیه‌سازی نود تأیید شد |
| ۳-۱۵ | `src/map/core/mapUtil.js` | `findFonts` روی `getStyle()` تهی (پیش از `load`) می‌شکست | `getStyle()?.glyphs \|\| ''` |

---

## ۴) باگ‌های پایین — پایداری و کیفیت داده

- **دسترسی‌های ناایمن به ویژگی‌ها (خطای NPE):** بیش از ۳۰ نقطه با `attributes?.` / `attributes || {}` ایمن شد؛ از جمله `ServerPage` (واحدها/منطقه زمانی)، `NotificationsPage` (آلارم‌ها)، `CommandGroupPage`، `formatEventData`، `PositionValue`، `AccumulatorsPage`، `ScheduledPage`، `EventPage`، `EventsDrawer`، `MaintenancePage`، `BaseCommandView`، `EditAttributesCard`، `StatusCard`، `DeviceRow`، `MapPositionMarkers`، `EmulatorPage`، `PositionPage`.
- **`hasOwnProperty` ناایمن:** ۱۶ مورد به `Object.prototype.hasOwnProperty.call(...)` تغییر کرد (جلوگیری از خطا روی آبجکت‌های بدون پروتوتایپ).
- **مسیرهای خالی نقشه:** `MapRoutePath`، `MapRoutePoints`، `MapRouteCoordinates` با `positions || []` / `(coordinates || [])` از استثنا در گزارش‌های بدون نقطه مصون شدند.
- **`useFeatures`/`preferences.js`/`deviceCategories.js`/`preloadImages.js`:** خواندن ایمن نقشه‌های ویژگی.
- **`formatter.js`، `GroupsPage`، `SettingsMenu`، `AuditPage`:** محافظ‌های کوچک و اصلاح غلط تایپی `sharedQbjectType` → `sharedObjectType` در `fa.json`.
- **`CommandDevicePage` → `CommandGroupPage`:** نام کامپوننت با محتوای واقعی (گروه دستورها) هم‌خوان شد.

---

## ۵) مواردی که باگ نبودند و عمداً «رفع» نشدند

این موارد پیش از تغییر بررسی شدند و **انتخاب طراحی آگاهانه‌ی این فورک** تشخیص داده شدند؛ دست‌نزدن به آن‌ها بخشی از رعایت دامنه‌ی کار است:

- حذف مسیرهای `/unsubscribe` و `/points` نسبت به بالادست — با گرپ روی همه‌ی لینک‌های داخلی هیچ ارجاع معلقی ندارد.
- تنها بودن زبان فارسی (`fa.json` به‌عنوان تنها locale).
- ستون‌های ثابت گزارش‌ها و نبود انتخاب‌گر ستون در `AuditPage`/`StatisticsPage`.
- اندازه‌ی برچسب حصار جغرافیایی (۱۰) و `iconScale = 1.2` نشانگرها.
- اولویت پالت/تم: ویژگی کاربر > `localStorage` > روشن (که در بخش ۲-۵ فقط *خواندن* اصلاح شد، نه اولویت).
- `MapPadding`، `scaleTextSizeValue`، اسلایدر سرعت ۱–۱۰۰ در Replay، چیدمان `PageLayout` و سایدبار ۲۵٪، رفتار `SplitButton`، منطق `deviceCategories` (نیاز حرکت به `motion === true`)، و حفظ `loading.*`/`login.*` در `ServerPage`.

---

## ۶) راستی‌آزمایی

| ابزار | نتیجه |
|---|---|
| `npx eslint .` | **کد خروج ۰** (بدون خطا و بدون هشدار) — پس از آخرین دسته‌ی اصلاحات |
| `npx vite build` | **کد خروج ۰** — پیش‌کش ۱۸۰ فایل، بدون هشدار باندل |
| تست‌های نود (شبیه‌سازی منطق) | `deviceEquality` (افزودن/حذف/تغییر نام)، `getSpeedColor`، `usePersistedState`، `JalaliDateTimeField`، `wellknown.parse`، سقف پشته‌ی `Math.min/max` |
| سرور دموی ماک (`npm run demo`) | `:3000` پاسخ ۲۰۰ برای `index`، `BottomMenu` و `MapView` |

**محدودیت:** نصب Playwright در این محیط ناموفق بود (`npx playwright install chromium` → کد ۱)؛ بنابراین آزمون دودِ خودکار مرورگری انجام نشد. راستی‌آزمایی به تحلیل ایستا، ESLint، بیلد کامل و درخواست‌های HTTP علیه سرور دمو محدود بود.

**نکته‌ی دمو:** `/api/notifications` در سرور ماک متن ساده برمی‌گرداند؛ خطای پارس در آن محیط از محدودیت دمو است، نه باگ برنامه.

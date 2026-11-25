# خلاصه تغییرات — traccar-web-2511-updated (ویرایش دوم)

این بسته کد منبع کامل و خروجی build به‌روز است. تمام پنج درخواست اعمال شده، `npm run lint` بدون خطا و `npm run build` با موفقیت اجرا شده است.

نکته مهم درباره این ویرایش: در بسته قبلی پوشه‌ی `src/resources` (فایل fa.json، آیکن‌ها و لوگو) و `public/` جا افتاده بود و پروژه بیلد نمی‌شد؛ در این نسخه بازسازی شده است. همچنین سرویس سمت سرور `LoadingResource.java` (کپی مرجع در ریشه‌ی همین بسته) باید در مسیر `src/main/java/org/traccar/api/resource/` سورس سرور قرار بگیرد — در بسته‌ی سرور پیوست، این فایل از قبل در جای درست کپی شده است.

## ۱) سایدبار صفحه اصلی

- **۱.۱ صفحه‌بندی و «تعداد در هر صفحه» در یک ردیف** (`src/common/components/TablePagination.jsx`, `src/main/DeviceTable.jsx`):
  حالت قبلی (انتخابگر زیر ردیف صفحه‌بندی) حذف شد. اکنون همه‌چیز در یک ردیف است: در چیدمان RTL «شماره صفحه‌ها» در سمت راست، خلاصه رکوردها در میان و «تعداد در هر صفحه» در سمت چپِ همان ردیف می‌نشیند. این چیدمان به‌طور خودکار در فوتر تمام جدول‌های گزارش‌ها و تنظیمات نیز یکسان اعمال می‌شود.
- **۱.۲ حذف جعبه جستجوی دستگاه‌ها** (`src/main/MainToolbar.jsx`, `src/main/MainPage.jsx`):
  فیلد جستجوی سراسری (`MuiInputBase-root MuiOutlinedInput-root ... MuiInputBase-adornedEnd`) همراه با پاپ‌آپ نتایج آن حذف شده است؛ چون جستجو در هر ستون لیست و فیلترهای دسته‌ها موجود است. تنها دکمه‌ی «فیلترها» (وضعیت/گروه‌ها/ژئوفنس‌ها/مرتب‌سازی/فیلتر نقشه) به‌صورت دکمه مستقل با نشانگر Badge حفظ شده است.
- **۱.۳ اندازه استاندارد متن و فیلدها** (`src/main/DeviceTable.jsx`, `MainToolbar`, `TablePagination`):
  متن سرستون‌ها ۰٫۷۲rem، متن سلول‌ها و فیلدهای جستجوی ستونی ۰٫۷۵rem، نقطه وضعیت ۸px، فاصله‌های سلول‌ها و پنل فیلتر فشرده‌تر و کنترل‌های پاپ‌آپ فیلتر در اندازه کوچک استاندارد شدند.

## ۲) چیدمان کارت‌ها در همه صفحات

- `src/settings/components/CardsGrid.jsx` (جدید) + `src/settings/common/useSettingsStyles.js`:
  شبکه‌ی واکنش‌گرای کارت‌ها؛ هر کارت حداقل ۴۰۰px و در نمایشگرهای بزرگ دو یا چند کارت در یک ردیف، هم‌ارتفاع، و هم‌عرض کل container.
- `src/settings/components/EditItemView.jsx`: container از `xs` به `lg` widened شد و کارت‌های تمام صفحات ویرایش (دستگاه، کاربر، گروه، ژئوفنس، راننده، تقویم، فرمان، نگهداری، اعلان‌ها و ...) در همان شبکه قرار می‌گیرند.
- صفحات مستقل نیز به `lg` و شبکه کارت‌ها منتقل شدند: `ServerPage`, `PreferencesPage`, `AccountPage`, `AnnouncementPage`, `SharePage`, `AccumulatorsPage`, `DeviceConnectionsPage`, `GroupConnectionsPage`, `UserConnectionsPage`, `CommandGroupPage`, `CommandDevicePage` و صفحه جزئیات موقعیت (`PositionPage`).
- `src/common/components/StatusCard.jsx` + `src/common/theme/dimensions.js`: کارت پاپ‌آپ روی نقشه عریض‌تر (۴۴۰px) شده و فیلدهای آن به‌جای ردیف‌های لیستی، در شبکه‌ای واکنش‌گرا و تمام‌عرض کارت نمایش داده می‌شوند.

## ۳) رنگ نشانگرها روی نقشه

- `src/map/MapPositionMarkers.jsx`: رنگ هر نشانگر از «وضعیت یکپارچه» (`resolveDeviceStatus`) همان منبع ستون وضعیت سایدبار محاسبه می‌شود:
  - روشن (درحال حرکت) → سبز (`success`)
  - روشن (درجا) → آبی (`info`)
  - خاموش → خاکستری (`neutral`)
  - آفلاین (قطع ارتباط بیش از ۴۸ ساعت) → قرمز (`error`)
- آیکن‌های `{category}-{success|info|neutral|error}` قبلاً در `preloadImages.js` از پالت برنامه ساخته می‌شوند؛ رنگ‌ها دقیقاً با رنگ‌های سایدبار یکی هستند. اگر دستگاه attribute رنگ اختصاصی داشته باشد همان اولویت دارد.

## ۴ و ۵) صفحه بارگذاری (Loading) صفحه ورود — نسخه ویندوز و موبایل

- **تنظیمات مدیر** (`src/settings/ServerPage.jsx` → کارت «صفحه بارگذاری ورود (Loading)» با کامپوننت جدید `src/settings/components/LoadingScreenCard.jsx`):
  برای هر پلتفرم (نسخه ویندوز / نسخه موبایل): انتخاب فایل GIF یا MP4 (حداکثر ۲۵MB)، پیش‌نمایش فعال (تصویر/ویدیو)، حذف فایل فعال و تعیین «مدت پخش (ثانیه)» با پیش‌فرض **۴٫۵ ثانیه**. فهرست فایل‌های بارگذاری‌شده روی سرور با دکمه‌ی «استفاده برای ویندوز/موبایل» و حذف نمایش داده می‌شود.
  مقادیر در ویژگی‌های سرور ذخیره می‌شوند:
  `loading.windows.file`، `loading.mobile.file`، `loading.windows.duration`، `loading.mobile.duration` (میلی‌ثانیه)
- **سرویس سرور** (`LoadingResource.java` در سورس سرور و کپی مرجع در ریشه‌ی این بسته):
  - `POST api/server/loading/{name}` بارگذاری (فقط مدیر)
  - `GET api/server/loading` فهرست فایل‌ها (فقط مدیر)
  - `GET api/server/loading/{name}` دانلود (عمومی، `@PermitAll`) با هدر کش `public, max-age=31536000, immutable` و ETag — نام فایل‌ها timestampدار است، بنابراین آپلود جدید خودبه‌خود کش را می‌شکند.
  - `DELETE api/server/loading/{name}` حذف (فقط مدیر)
  - محل ذخیره فایل‌ها: `./data/loading` (قابل تغییر با `loading.path` در traccar.xml)
- **صفحه ورود** (`src/login/LoginPage.jsx`, `src/login/LoginSplash.jsx`, `src/login/loadingScreen.js`, `src/common/util/loadingMedia.js`):
  - نوع پلتفرم به‌صورت خودکار تشخیص داده می‌شود (`platform.js`) و فایل همان پلتفرم فول‌اسکرین و تمام‌صفحه (بدون حاشیه، `object-fit: cover`) پخش می‌شود؛ MP4 بی‌صدا و لوپ‌شده، GIF به‌صورت تصویر متحرک.
  - تا پایان مدت تنظیم‌شده (پیش‌فرض ۴٫۵ ثانیه؛ قابل تنظیم توسط مدیر برای هر پلتفرم) فرم ورود رندر نمی‌شود.
  - در نبود فایل تنظیم‌شده، انیمیشن پیش‌فرض داخلی پلتفرم پخش می‌شود.
  - فایل در Cache API مرورگر (`traccar-loading-v1`) و کش HTTP (هدر immutable) کش می‌شود تا در دفعات بعد بدون درخواست شبکه نمایش داده شود؛ با تعویض/حذف فایل توسط مدیر، نسخه‌ی کش‌شده‌ی قبلی پاک می‌شود (`purgeLoadingCache`).

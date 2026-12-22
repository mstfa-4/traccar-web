import 'maplibre-gl/dist/maplibre-gl.css';
import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { googleProtocol } from 'maplibre-google-maps';
import { Protocol } from 'pmtiles';
import { useRef, useLayoutEffect, useEffect, useState, useMemo } from 'react';
import { useTheme } from '@mui/material';
import { useDispatch } from 'react-redux';
import MapSwitcher from '../control/MapSwitcher';
import { useAttributePreference, usePreference } from '../../common/util/preferences';
import usePersistedState from '../../common/util/usePersistedState';
import { mapImages } from './preloadImages';
import useMapStyles from './useMapStyles';
import { scaleMapStyleTextSize } from './mapUtil';
import { useUiPermission } from '../../common/util/uiPermissions';
import { messagesActions } from '../../store';
import { useTranslation } from '../../common/components/LocalizationProvider';

const element = document.createElement('div');
element.style.width = '100%';
element.style.height = '100%';
element.style.boxSizing = 'initial';

maplibregl.setWorkerUrl(maplibreWorkerUrl);
maplibregl.addProtocol('google', googleProtocol);
maplibregl.addProtocol('pmtiles', new Protocol().tile);

export const map = new maplibregl.Map({
  container: element,
  attributionControl: false,
  // Required to capture replay frames from the WebGL canvas.
  preserveDrawingBuffer: true,
});

let ready = false;
const readyListeners = new Set();

/*
 * شکل‌دهی و ترتیب راست‌به‌چپ متن‌های فارسی/عربی در maplibre 6.18 «داخلی» است:
 * در خود worker، تابع داخلی applyArabicShaping (تبدیل حروف به کدپوینت‌های
 * Presentation Forms-A/B) و processBidirectionalText بدون هیچ افزونه‌ای اجرا
 * می‌شود؛ فقط وقتی افزونهٔ RTL ثبت شده باشد جایگزین پیاده‌سازی داخلی می‌شود.
 * پس نیازی به setRTLTextPlugin و worker سفارشی نیست — شرط تنها این است که
 * فایل‌های گلیفِ فونتِ سبک نقشه (public/fonts؛ تولیدشده با
 * scripts/generate_glyphs.py از فونت Vazirmatn) کدپوینت‌های Presentation
 * Forms را داشته باشند، در غیر این صورت حروف به شکل جدا رسم می‌شوند.
 * هشدار: worker را به‌سوی فایل سفارشی حاوی افزونه تغییر ندهید؛ در build
 * تولیدی، advancedChunks کد worker رسمی را به chunk جدا می‌برد و افزونه قبل
 * از تعریف قلاب registerRTLTextPlugin اجرا می‌شود (خطای «Worker failed to
 * load» و رندر نشدن نشانگرها/کاشی‌ها).
 */

const addReadyListener = (listener) => {
  readyListeners.add(listener);
  listener(ready);
};

const removeReadyListener = (listener) => {
  readyListeners.delete(listener);
};

const updateReadyValue = (value) => {
  ready = value;
  readyListeners.forEach((listener) => listener(value));
};

export const useMapReady = () => {
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    const listener = (value) => setMapReady(value);
    addReadyListener(listener);
    return () => {
      removeReadyListener(listener);
    };
  }, []);

  return mapReady;
};

const initMap = async () => {
  if (ready) return;
  if (!map.hasImage('background')) {
    Object.entries(mapImages).forEach(([key, value]) => {
      map.addImage(key, value, {
        pixelRatio: window.devicePixelRatio,
      });
    });
  }
};

const MapView = ({ children }) => {
  const theme = useTheme();
  const t = useTranslation();
  const dispatch = useDispatch();
  const canChangeMapStyle = useUiPermission('map.changeStyle', 'actions');

  const containerRef = useRef(null);

  const mapReady = useMapReady();

  const mapStyles = useMapStyles();
  const activeMapStyles = useAttributePreference(
    'activeMapStyles',
    'openFreeMap,locationIqStreets,locationIqDark',
  );
  const [selectedStyleId, setSelectedStyleId] = usePersistedState(
    'selectedMapStyle',
    usePreference('map', 'openFreeMap'),
  );
  const maxZoom = useAttributePreference('web.maxZoom');

  const styles = useMemo(() => {
    /*
     * مقایسه با includes روی رشته، تطبیق زیررشته‌ای انجام می‌داد (مثلاً سبک
     * «osm» با فهرست فعالی که «openFreeMap» دارد…) و می‌توانست سبک‌های
     * ناخواسته را فعال کند. فهرست به‌صورت مجموعه‌ی شناسه‌ها مقایسه می‌شود.
     */
    const active = new Set(
      String(activeMapStyles || '')
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean),
    );
    const filtered = mapStyles.filter(
      (s) => s.available && (active.has(s.id) || s.id.startsWith('offline:')),
    );
    const fallback = mapStyles.filter((s) => s.available && s.id === 'osm');
    return filtered.length
      ? filtered
      : fallback.length
        ? fallback
        : mapStyles.filter((s) => s.available);
  }, [mapStyles, activeMapStyles]);

  /*
   * سوئیچ خودکار به نقشه‌ی داخلی ذخیره‌شده روی سرور (درخواست ۴):
   * اگر سبک جاری به منبع بیرونی (گوگل، OSM و…) وابسته باشد و بارگیری
   * کاشی‌ها/سبک به‌طور مکرر شکست بخورد — مثلاً در قطع اینترنت بین‌الملل —
   * نقشه به‌صورت خودکار به نخستین سبک آفلاین نصب‌شده روی سرور منتقل و به
   * کاربر اطلاع داده می‌شود. خطاهای پراکنده (یک یا دو کاشی ناقص) باعث
   * تغییر نمی‌شوند؛ برای این کار آستانه‌ی تعداد خطا در پنجره‌ی زمانی کوتاه
   * تعیین شده است. اگر خود سبک بیرونی از ابتدا بارگیری نشود، همان خطای
   * اول برای سوئیچ کافی است. کاربر می‌تواند هر زمان از انتخاب‌گر نقشه دوباره
   * سبک بیرونی را انتخاب کند؛ در صورت قطع بودن، سوئیچ مجدداً انجام می‌شود.
   */
  const mapErrorsRef = useRef([]);
  const mapFallbackDoneRef = useRef(false);

  useEffect(() => {
    mapErrorsRef.current = [];
    mapFallbackDoneRef.current = false;
  }, [selectedStyleId]);

  useEffect(() => {
    const currentStyle = styles.find((s) => s.id === selectedStyleId);
    const offlineStyle = styles.find((s) => s.id.startsWith('offline:'));
    if (!currentStyle || !offlineStyle || selectedStyleId.startsWith('offline:')) {
      return undefined;
    }

    const onError = () => {
      if (mapFallbackDoneRef.current) {
        return;
      }
      const now = Date.now();
      const recent = mapErrorsRef.current.filter((time) => now - time < 30000);
      recent.push(now);
      mapErrorsRef.current = recent;
      /*
       * آستانه: ۵ خطا در ۳۰ ثانیه، یا خطای اول در حالی که سبک هنوز
       * بارگیری نشده است (ناتوانی در دریافت فایل سبک از میزبان بیرونی).
       */
      const styleNeverLoaded = !map.isStyleLoaded() && !map.loaded();
      if (recent.length >= 5 || (styleNeverLoaded && recent.length >= 1)) {
        mapFallbackDoneRef.current = true;
        setSelectedStyleId(offlineStyle.id);
        dispatch(
          messagesActions.push({
            message: t('mapFallbackNotice'),
            severity: 'info',
            duration: 8000,
          }),
        );
      }
    };

    map.on('error', onError);
    return () => {
      map.off('error', onError);
    };
  }, [styles, selectedStyleId, setSelectedStyleId, dispatch, t]);

  useEffect(() => {
    const attribution = new maplibregl.AttributionControl({ compact: true });
    const navigation = new maplibregl.NavigationControl();
    map.addControl(attribution, theme.direction === 'rtl' ? 'bottom-left' : 'bottom-right');
    map.addControl(navigation, theme.direction === 'rtl' ? 'top-left' : 'top-right');
    return () => {
      map.removeControl(navigation);
      map.removeControl(attribution);
    };
  }, [theme.direction]);

  useEffect(() => {
    if (maxZoom) {
      map.setMaxZoom(maxZoom);
    }
  }, [maxZoom]);

  useEffect(() => {
    const style = styles.find((s) => s.id === selectedStyleId);
    if (!style) {
      // در نبود هیچ سبک فعالی (تنظیمات ناسازگار کاربر/سرور) نباید styles[0]
      // استثنا بدهد؛ نقشه با همان سبک فعلی باقی می‌ماند.
      if (styles.length) {
        setSelectedStyleId(styles[0].id);
      }
      return;
    }
    updateReadyValue(false);
    map.coordinateSystem = style.coordinateSystem;
    map.setStyle(style.style, { diff: false });
    map.setTransformRequest(style.transformRequest);
    /*
     * نوشته‌های استایل پایه (نام خیابان‌ها، شهرها و POIها) با هر بارگذاری
     * استایل کوچک می‌شوند تا متن روی نقشه یکدست کوچک‌تر باشد (requirement #2).
     * این شنونده فقط لایه‌های همان استایل پایه را پردازش می‌کند؛ لایه‌های خود
     * برنامه پس از رویداد styledata اضافه می‌شوند و مقادیر مستقل دارند.
     * سبک‌های آفلاین از این کوچک‌سازی مستثنی هستند: اندازهٔ متن سبک رسمی
     * Protomaps از قبل برای خوانایی در همهٔ سطوح زوم تنظیم شده و کوچک‌تر
     * کردن آن باعث ناخوانا و «شکسته» دیده شدن برچسب‌های فارسی در زومهای
     * پایین می‌شود (مقایسه با maps.protomaps.com).
     */
    const scaleBaseText = () => {
      if (!selectedStyleId.startsWith('offline:')) {
        scaleMapStyleTextSize(map, 0.8);
      }
    };
    map.on('style.load', scaleBaseText);
    let timeoutId;
    const waiting = () => {
      if (!map.loaded()) {
        timeoutId = setTimeout(waiting, 33);
      } else {
        initMap();
        updateReadyValue(true);
      }
    };
    map.once('styledata', waiting);
    return () => {
      clearTimeout(timeoutId);
      map.off('style.load', scaleBaseText);
    };
  }, [styles, selectedStyleId, setSelectedStyleId]);

  useLayoutEffect(() => {
    const currentEl = containerRef.current;
    currentEl.appendChild(element);
    map.resize();
    /*
     * با تغییر اندازه ظرف نقشه (مثلاً باز و بسته شدن سایدبار در صفحه اصلی که
     * عرض نوار نقشه بین calc(75vw - 24px) و تمام‌صفحه تغییر می‌کند) باید map.resize()
     * فراخوانی شود تا بوم نقشه با اندازه جدید هم‌تراز بماند.
     */
    const observer = new ResizeObserver(() => map.resize());
    observer.observe(currentEl);
    return () => {
      observer.disconnect();
      currentEl.removeChild(element);
    };
  }, [containerRef]);

  return (
    <div style={{ width: '100%', height: '100%' }} ref={containerRef}>
      {canChangeMapStyle && (
        <MapSwitcher styles={styles} selectedId={selectedStyleId} onSelect={setSelectedStyleId} />
      )}
      {mapReady && children}
    </div>
  );
};

export default MapView;

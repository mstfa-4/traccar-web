import 'maplibre-gl/dist/maplibre-gl.css';
import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { googleProtocol } from 'maplibre-google-maps';
import { Protocol } from 'pmtiles';
import { useRef, useLayoutEffect, useEffect, useState, useMemo } from 'react';
import { useTheme, Box, Alert, Button, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import MapSwitcher from '../control/MapSwitcher';
import { useAttributePreference, usePreference } from '../../common/util/preferences';
import { useUiActionAllowed, useUiSectionAllowed } from '../../common/util/uiPermissions';
import usePersistedState from '../../common/util/usePersistedState';
import { mapImages } from './preloadImages';
import useMapStyles from './useMapStyles';
import { scaleMapStyleTextSize } from './mapUtil';
import { useAsyncTask } from '../../reactHelper';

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
});

let ready = false;
const readyListeners = new Set();

/*
 * افزونه متن راست‌به‌چپ (RTL) maplibre فقط یک بار در طول عمر صفحه مجاز است
 * تنظیم شود؛ فراخوانی مجدد آن خطای «setRTLTextPlugin cannot be called
 * multiple times» می‌دهد. چون MapView با جابه‌جایی بین صفحه اصلی و صفحات
 * تنظیمات بارها mount/unmount می‌شود، وضعیت آن باید در سطح ماژول (خارج از
 * کامپوننت) نگه داشته شود تا با هر mount دوباره ثبت نشود.
 */
let rtlTextPluginLoaded = false;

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
  const navigate = useNavigate();
  const [styleLoadError, setStyleLoadError] = useState(false);
  const [styleErrorMessage, setStyleErrorMessage] = useState('');
  const [styleRetryKey, setStyleRetryKey] = useState(0);

  const containerRef = useRef(null);

  const mapReady = useMapReady();

  const mapStyles = useMapStyles();
  const canChangeMapStyle = useUiActionAllowed('map.changeStyle');
  const showMapControls = useUiSectionAllowed('map.controls');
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
    const filtered = mapStyles.filter((s) => s.available && active.has(s.id));
    const fallback = mapStyles.filter((s) => s.available && s.id === 'osm');
    return filtered.length
      ? filtered
      : fallback.length
        ? fallback
        : mapStyles.filter((s) => s.available);
  }, [mapStyles, activeMapStyles]);

  useAsyncTask(async () => {
    if (theme.direction === 'rtl' && !rtlTextPluginLoaded) {
      rtlTextPluginLoaded = true;
      maplibregl.setRTLTextPlugin(new URL('mapbox-gl-rtl-text.js', document.baseURI).href);
    }
  }, [theme.direction]);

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
    setStyleLoadError(false);
    setStyleErrorMessage('');
    map.coordinateSystem = style.coordinateSystem;

    /*
     * آماده‌شدن رابط نقشه فقط به بارگذاری Style وابسته است، نه به پایان
     * دانلود تمام کاشی‌های خارجی. map.loaded() تا زمانی که هر منبع کاشی
     * پاسخ دهد false می‌ماند و polling قبلی می‌توانست بی‌نهایت ادامه پیدا
     * کند؛ به همین دلیل از رویداد style.load استفاده می‌کنیم.
     */
    let disposed = false;
    let timeoutId;
    const scaleBaseText = () => scaleMapStyleTextSize(map, 0.8);
    const handleMapError = (event) => {
      if (disposed) return;
      const message = event?.error?.message;
      if (message) {
        setStyleErrorMessage((current) => current || String(message).slice(0, 240));
      }
    };
    const handleStyleLoad = async () => {
      if (disposed) return;
      clearTimeout(timeoutId);
      try {
        scaleBaseText();
        await initMap();
        if (!disposed) {
          setStyleLoadError(false);
          setStyleErrorMessage('');
          updateReadyValue(true);
        }
      } catch (error) {
        console.error('Map initialization failed after style load', error);
        if (!disposed) {
          setStyleLoadError(true);
          setStyleErrorMessage(String(error?.message || 'Map initialization failed').slice(0, 240));
          updateReadyValue(false);
        }
      }
    };

    map.once('style.load', handleStyleLoad);
    map.on('error', handleMapError);
    timeoutId = setTimeout(() => {
      if (!disposed) setStyleLoadError(true);
    }, 20000);

    try {
      map.setTransformRequest(style.transformRequest);
      map.setStyle(style.style, { diff: false });
    } catch (error) {
      clearTimeout(timeoutId);
      setStyleLoadError(true);
      setStyleErrorMessage(String(error?.message || 'Map style could not be applied').slice(0, 240));
      console.error('Map style could not be applied', error);
    }

    return () => {
      disposed = true;
      clearTimeout(timeoutId);
      map.off('style.load', handleStyleLoad);
      map.off('error', handleMapError);
    };
  }, [styles, selectedStyleId, setSelectedStyleId, styleRetryKey]);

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
    <div style={{ width: '100%', height: '100%', position: 'relative' }} ref={containerRef}>
      {canChangeMapStyle && showMapControls && <MapSwitcher styles={styles} selectedId={selectedStyleId} onSelect={setSelectedStyleId} />}
      {mapReady && children}
      {styleLoadError && !mapReady && (
        <Box sx={{ position: 'absolute', inset: 0, zIndex: 20, display: 'grid', placeItems: 'center', p: 2, bgcolor: 'background.default' }}>
          <Alert severity="error" sx={{ maxWidth: 480, width: '100%' }}>
            <Typography fontWeight={700} gutterBottom>بارگذاری سبک نقشه انجام نشد</Typography>
            <Typography variant="body2" sx={{ mb: 2 }}>
              اتصال به سبک نقشه کامل نشد. می‌توانید دوباره تلاش کنید یا بدون رفرش صفحه به پیشخوان برگردید.
            </Typography>
            {styleErrorMessage && <Typography variant="caption" component="div" sx={{ mb: 2, overflowWrap: 'anywhere' }} dir="ltr">{styleErrorMessage}</Typography>}
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              <Button size="small" variant="contained" onClick={() => { setStyleErrorMessage(''); setStyleRetryKey((value) => value + 1); }}>تلاش مجدد</Button>
              <Button size="small" onClick={() => navigate('/dashboard')}>بازگشت به پیشخوان</Button>
            </Box>
          </Alert>
        </Box>
      )}
    </div>
  );
};

export default MapView;

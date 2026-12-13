import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { CssBaseline, StyledEngineProvider } from '@mui/material';
import './global.css';
import store from './store';
import { LocalizationProvider } from './common/components/LocalizationProvider';
import MessageHandler from './common/components/MessageHandler';
import Navigation from './Navigation';
import preloadImages from './map/core/preloadImages';
import NativeInterface from './common/components/NativeInterface';
import ServerProvider from './ServerProvider';
import ErrorBoundary from './ErrorBoundary';
import AppThemeProvider from './AppThemeProvider';
import { startSessionPrefetch } from './common/util/sessionPrefetch';

/*
 * دریافت نشست هم‌زمان با دریافت اطلاعات سرور شروع می‌شود (requirement #2):
 * این دو درخواست به‌جای پشت‌سرهم، موازی اجرا می‌شوند و صفحه سریع‌تر آماده
 * می‌شود. App نتیجه همین درخواست را مصرف می‌کند.
 */
startSessionPrefetch();

/*
 * آماده‌سازی تصاویر نشانگرهای نقشه (~۱۴۰ آیکن رنگ‌آمیزی‌شده روی canvas) از
 * مسیر بحرانی راه‌اندازی خارج شده و به زمان بیکاری مرورگر موکول می‌شود
 * (requirement #2 - سرعت): رندر اولیه صفحه منتظر این کار نیست و
 * نشانگرها معمولاً پس از رسیدن اولین موقعیت‌ها (چند صد میلی‌ثانیه بعد)
 * لازم می‌شوند؛ تا آن موقع آیکن‌ها آماده‌اند.
 */
const prepareMapImages = () => {
  preloadImages();
};
if ('requestIdleCallback' in window) {
  requestIdleCallback(prepareMapImages, { timeout: 1500 });
} else {
  setTimeout(prepareMapImages, 200);
}

const root = createRoot(document.getElementById('root'));
root.render(
  <ErrorBoundary>
    <Provider store={store}>
      <LocalizationProvider>
        <StyledEngineProvider injectFirst>
          <AppThemeProvider>
            <CssBaseline />
            <ServerProvider>
              <BrowserRouter basename={new URL(document.baseURI).pathname}>
                <Navigation />
              </BrowserRouter>
              <MessageHandler />
              <NativeInterface />
            </ServerProvider>
          </AppThemeProvider>
        </StyledEngineProvider>
      </LocalizationProvider>
    </Provider>
  </ErrorBoundary>,
);

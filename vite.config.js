import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import svgr from 'vite-plugin-svgr';
import { VitePWA } from 'vite-plugin-pwa';

/*
 * شناسهٔ یکتای هر بیلد؛ در نشانی گلیف‌های فونت نقشه (?v=) استفاده می‌شود
 * تا کش سرویس‌ورکر بعد از هر انتشار، نسخهٔ جدید فونت‌ها را دریافت کند و
 * نسخه‌های کهنه/ناقص فونت از استقرارهای قبلی به کاربر سرو نده شوند.
 */
const buildId = Date.now().toString(36);

export default defineConfig(() => ({
  base: './',
  define: {
    __BUILD_ID__: JSON.stringify(buildId),
  },
  server: {
    port: 3000,
    proxy: {
      '/api/socket': 'ws://localhost:8082',
      '/api': 'http://localhost:8082',
    },
  },
  build: {
    outDir: 'build',
    chunkSizeWarningLimit: 1100,
    /*
     * تفکیک کتابخانه‌های اصلی به chunks مستقل (requirement #2 - سرعت):
     * کدهای برنامه (که با هر انتشار تغییر می‌کنند) از کتابخانه‌های پایدار
     * جدا می‌شوند تا مرورگر بتواند بخش‌های تغییرنکرده را از کش بخواند و
     * فقط بخش کوچک‌ترِ برنامه را دوباره دانلود کند. علاوه بر آن، فایل‌های
     * مستقل به‌صورت موازی دانلود می‌شوند و زمان بارگذاری اولیه کاهش می‌یابد.
     * از advancedChunks (روش بومی Rolldown/Vite 8) استفاده می‌شود؛
     * کتابخانه‌های فقط-دینامیک (exceljs, hls.js) در این فهرست نیستند تا
     * فقط در صورت نیاز بارگذاری شوند.
     */
    rolldownOptions: {
      output: {
        advancedChunks: {
          groups: [
            {
              name: 'react-vendor',
              test: /[\\/]node_modules[\\/](react|react-dom|react-router|react-router-dom|react-redux|scheduler|dayjs|@reduxjs[\\/]toolkit|redux|immer|reselect|use-sync-external-store)[\\/]/,
            },
            {
              name: 'mui-vendor',
              test: /[\\/]node_modules[\\/](@mui|@emotion|@pmmmwh|tss-react|stylis)[\\/]/,
            },
            {
              name: 'map-vendor',
              test: /[\\/]node_modules[\\/](maplibre-gl|maplibre-google-maps|@mapbox|pmtiles|@tmcw|@turf|gcoord|wellknown)[\\/]/,
            },
            {
              name: 'chart-vendor',
              test: /[\\/]node_modules[\\/]recharts[\\/]/,
            },
          ],
        },
      },
    },
  },
  plugins: [
    svgr(),
    react(),
    VitePWA({
      injectRegister: false,
      includeAssets: [
        'favicon.ico',
        'apple-touch-icon-180x180.png',
      ],
      workbox: {
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        navigateFallbackDenylist: [/\/api(\/|$)/],
        /*
         * فقط دارایی‌های سبکِ کد (JS/CSS/HTML/فونت) در زمان نصب سرویس‌ورکر
         * پیش‌کش می‌شوند؛ تصاویر و انیمیشن‌های سنگین از مسیر نصب حذف شدند
         * تا «نخستین بارگذاری» بعد از هر انتشار سریع باشد (پیش‌کشِ همه‌ی
         * فایل‌ها یعنی دانلود اجباری همه‌ی آنها در اولین بازدید — علت کندی
         * نسبت به نسخه‌ی پایه). قابلیت آفلاین حفظ می‌شود: تصاویر پس از
         * نخستین نمایش با سیاست CacheFirst در کش سرویس‌ورکر می‌مانند
         * (بخش runtimeCaching پایین).
         */
        globPatterns: [
          '**/*.{js,css,html,woff,woff2,mp3}',
        ],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        runtimeCaching: [
          {
            /*
             * کاشی‌های نقشه آفلاین (api/offline-maps/.../tiles/...) با پاسخ
             * کامل 200 و Cache-Control immutable ارائه می‌شوند؛ کشِ آنها در
             * سرویس‌ورکر باعث می‌شود بارگذاری تکراری نقشه برای هر کاربر
             * تقریباً بدون هیچ درخواست شبکه انجام شود و نقشه در حالت
             * بدون اینترنت هم کامل نمایش داده شود. نشانی کاشی‌ها با ?v=
             * نسخه‌گذاری شده است تا با جایگزینی فایل نقشه، کش خودبه‌خود
             * تازه شود.
             */
            urlPattern: ({ url }) =>
              url.pathname.includes('/api/offline-maps/') && url.pathname.includes('/tiles/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'offline-map-tiles',
              expiration: {
                maxEntries: 3000,
                maxAgeSeconds: 60 * 60 * 24 * 30, // 30 days
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            /*
             * TileJSON نقشه آفلاین (مشخصات زوم/محدوده) کوچک است؛ تازه‌سازی
             * در پس‌زمینه انجام می‌شود و در حالت آفلاین نسخهٔ کششده سرو
             * داده می‌شود تا نقشه بدون اینترنت هم لود شود.
             */
            urlPattern: ({ url }) =>
              url.pathname.includes('/api/offline-maps/') && url.pathname.endsWith('/tilejson'),
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'offline-map-tilejson',
              expiration: {
                maxEntries: 32,
                maxAgeSeconds: 60 * 60 * 24 * 7,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            // فایل‌های گلیف فونت نقشه (pbf لوکال) بعد از اولین دریافت، همیشه
            // از کش سرویس‌ورکر خوانده می‌شوند تا حتی در حالت آفلاین هم متن‌های
            // روی نقشه درست رندر شوند.
            urlPattern: /\/fonts\/.+\.pbf(\?.*)?$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'map-glyph-fonts',
              expiration: {
                maxEntries: 512,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            // Cache-First for every image request: once fetched, the browser
            // keeps serving the local copy without hitting the network again.
            urlPattern: ({ request, url }) =>
              (request.destination === 'image' ||
                /\.(?:gif|png|jpe?g|webp|svg|ico)$/i.test(url.pathname)) &&
              !url.pathname.startsWith('/api/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'traccar-images',
              expiration: {
                maxEntries: 120,
                maxAgeSeconds: 60 * 60 * 24 * 180, // 180 days
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            // Google Fonts / map tile fonts stay offline-available as well.
            urlPattern: /^https:\/\/fonts\.(?:googleapis|gstatic)\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts',
              expiration: {
                maxEntries: 30,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
      manifest: {
        short_name: '${title}',
        name: '${description}',
        theme_color: '${colorPrimary}',
        icons: [
          {
            src: 'pwa-64x64.png',
            sizes: '64x64',
            type: 'image/png',
          },
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
    }),
    /*
     * شکل‌دهی فارسی/عربی در maplibre 6.18 داخلی است؛ افزونه RTL و worker
     * سفارشی حذف شدند (worker سفارشی در build تولیدی با advancedChunks
     * سازگار نبود و باعث خطای «Worker failed to load» می‌شد).
     */
  ],
}));

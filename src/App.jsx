import { useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useMediaQuery, useTheme } from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import BottomMenu from './common/components/BottomMenu';
import SocketController from './SocketController';
import CachingController from './CachingController';
import { useCatch, useAsyncTask } from './reactHelper';
import { sessionActions } from './store';
import MotionController from './main/MotionController';
import TermsDialog from './common/components/TermsDialog';
import Loader from './common/components/Loader';
import useFeatures from './common/util/useFeatures';
import fetchOrThrow from './common/util/fetchOrThrow';
import { consumeSessionPrefetch } from './common/util/sessionPrefetch';
import { bootSetTarget } from './common/util/bootProgress';

const useStyles = makeStyles()(() => ({
  page: {
    flex: '1 1 auto',
    minHeight: 0,
    minWidth: 0,
    overflow: 'auto',
  },
  menu: {
    zIndex: 4,
    flexShrink: 0,
    '@media print': {
      display: 'none',
    },
  },
}));

const App = () => {
  const { classes } = useStyles();
  const theme = useTheme();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  const features = useFeatures();

  const desktop = useMediaQuery(theme.breakpoints.up('md'));

  /*
   * شمارنده تلاش مجدد برای دریافت نشست هنگام خطای موقت شبکه/سرور؛ با تغییر
   * مقدار آن effect نشست دوباره اجرا می‌شود.
   */

  const [sessionRetry, setSessionRetry] = useState(0);

  const newServer = useSelector((state) => state.session.server.newServer);
  const termsUrl = useSelector((state) => state.session.server.attributes?.termsUrl);
  const user = useSelector((state) => state.session.user);

  const acceptTerms = useCatch(async () => {
    const response = await fetchOrThrow(`api/users/${user.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...user, attributes: { ...user.attributes, termsAccepted: true } }),
    });
    dispatch(sessionActions.updateUser(await response.json()));
  });

  useAsyncTask(
    async ({ signal }) => {
      if (!user) {
        bootSetTarget(78, 'بررسی نشست کاربر');
        /*
         * نتیجه درخواست نشستی که هم‌زمان با اطلاعات سرور شروع شده بود
         * (requirement #2 - سرعت) اینجا مصرف می‌شود؛ اگر پیش‌واکشی در دسترس
         * نباشد (مثلاً تلاش مجدد پس از خطای موقت)، درخواست مثل قبل به‌صورت
         * زنده ارسال می‌شود.
         */
        const prefetched = consumeSessionPrefetch();
        let response;
        if (prefetched) {
          const result = await prefetched;
          if (result.ok) {
            dispatch(sessionActions.updateUser(result.user));
          } else if (result.status === 401 || result.status === 404) {
            // ۴۰۱ یعنی نشست منقضی شده و ۴۰۴ یعنی اصلاً نشستی وجود ندارد؛ سرور
            // Traccar برای استعلام نشستِ کاربرِ واردنشده عمداً ۴۰۴ برمی‌گرداند
            // (SessionResource.get). در هر دو حالت باید به صفحه ورود رفت.
            window.sessionStorage.setItem('postLogin', location.pathname + location.search);
            bootSetTarget(95, 'هدایت به صفحه ورود');
            navigate(newServer ? '/register' : '/login', { replace: true });
          } else {
            // خطای موقت سرور (5xx) — تلاش مجدد با تأخیر
            bootSetTarget(85, 'خطای موقت سرور؛ تلاش دوباره…');
            setTimeout(() => setSessionRetry((value) => value + 1), 3000);
          }
          return null;
        }
        try {
          // دریافت نشست هرگز از کش مرورگر معتبر نیست؛ پاسخ ذخیره‌شده‌ی ۴۰۱/۴۰۴
          // می‌توانست کاربر وارد‌شده را به اشتباه به صفحه ورود منتقل کند.
          response = await fetch('api/session', { signal, cache: 'no-store' });
        } catch (error) {
          // خطای شبکه‌ای هنگام شروع برنامه نباید کاربر را برای همیشه روی
          // Loader نگه دارد؛ با تأخیر کوتاه دوباره تلاش می‌شود.
          if (error.name !== 'AbortError') {
            setTimeout(() => setSessionRetry((value) => value + 1), 3000);
          }
          return null;
        }
        if (response.ok) {
          dispatch(sessionActions.updateUser(await response.json()));
        } else if (response.status === 401 || response.status === 404) {
          // ۴۰۱ یعنی نشست منقضی شده و ۴۰۴ یعنی اصلاً نشستی وجود ندارد؛ سرور
          // Traccar برای استعلام نشستِ کاربرِ واردنشده عمداً ۴۰۴ برمی‌گرداند
          // (SessionResource.get). در هر دو حالت باید به صفحه ورود رفت، وگرنه
          // این حلقه‌ی retry هر ۳ ثانیه تکرار می‌شود و کاربر برای همیشه روی
          // Loader گیر می‌کند.
          window.sessionStorage.setItem('postLogin', location.pathname + location.search);
          bootSetTarget(95, 'هدایت به صفحه ورود');
          navigate(newServer ? '/register' : '/login', { replace: true });
        } else {
          // خطای موقت سرور (5xx) — تلاش مجدد با تأخیر
          bootSetTarget(85, 'خطای موقت سرور؛ تلاش دوباره…');
          setTimeout(() => setSessionRetry((value) => value + 1), 3000);
        }
      }
      return null;
    },
    // sessionRetry عمداً در وابستگی‌هاست تا پس از خطای موقت، دریافت نشست دوباره اجرا شود
    // eslint-disable-next-line @eslint-react/exhaustive-deps
    [user, dispatch, navigate, newServer, location.pathname, location.search, sessionRetry],
  );

  if (user == null) {
    return <Loader />;
  }
  if (termsUrl && !user.attributes?.termsAccepted) {
    return <TermsDialog open onCancel={() => navigate('/login')} onAccept={() => acceptTerms()} />;
  }
  return (
    <>
      <SocketController />
      <CachingController />
      <MotionController />
      <div className={classes.page}>
        <Outlet />
      </div>
      {!desktop && !features.disableTabs && (
        <div className={classes.menu}>
          <BottomMenu />
        </div>
      )}
    </>
  );
};

export default App;

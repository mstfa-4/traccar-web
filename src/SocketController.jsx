import { useCallback, useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { devicesActions, messagesActions, sessionActions } from './store';
import { useCatchCallback, useAsyncTask } from './reactHelper';
import { snackBarDurationLongMs } from './common/util/duration';
import alarm from './resources/alarm.mp3';
import { eventsActions } from './store/events';
import useFeatures from './common/util/useFeatures';
import { useAttributePreference } from './common/util/preferences';
import {
  handleNativeNotificationListeners,
  nativePostMessage,
} from './common/components/NativeInterface';
import fetchOrThrow from './common/util/fetchOrThrow';

const logoutCode = 4000;

let alarmAudio;
const playAlarm = () => {
  if (!alarmAudio) {
    alarmAudio = new Audio(alarm);
  }
  alarmAudio.currentTime = 0;
  alarmAudio.play();
};

const SocketController = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const authenticated = useSelector((state) => Boolean(state.session.user));
  const includeLogs = useSelector((state) => state.session.includeLogs);

  const socketRef = useRef();
  const reconnectTimeoutRef = useRef();
  /*
   * شمارنده‌ی نسل اتصال سوکت: چون باز کردن سوکت اکنون پس از دریافت توکن به‌صورت
   * غیرهمزمان انجام می‌شود، این شمارنده تضمین می‌کند درخواستِ اتصال قدیمی‌تر
   * نتواند سوکتی باقی‌مانده از تلاش قبلی را جایگزین کند یا پس از cleanup باز شود.
   */
  const connectGenerationRef = useRef(0);

  const clearReconnectTimeout = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }
  }, []);

  const soundEvents = useAttributePreference('soundEvents', '');
  const soundAlarms = useAttributePreference('soundAlarms', 'sos');

  const features = useFeatures();

  const handleEvents = useCallback(
    (events) => {
      if (!features.disableEvents) {
        dispatch(eventsActions.add(events));
      }
      if (
        events.some(
          (e) =>
            soundEvents.includes(e.type) ||
            (e.type === 'alarm' && soundAlarms.includes(e.attributes?.alarm)),
        )
      ) {
        playAlarm();
      }
      events.forEach((event) => {
        if (event.attributes?.message) {
          dispatch(
            messagesActions.push({
              message: event.attributes.message,
              severity: 'info',
              duration: snackBarDurationLongMs,
            }),
          );
        }
      });
    },
    [features, dispatch, soundEvents, soundAlarms],
  );

  const handleEventsRef = useRef(handleEvents);
  handleEventsRef.current = handleEvents;

  const includeLogsRef = useRef(includeLogs);
  includeLogsRef.current = includeLogs;

  const connectSocketRef = useRef();

  const connectSocket = useCallback(() => {
    clearReconnectTimeout();
    if (socketRef.current && socketRef.current.readyState !== WebSocket.CLOSED) {
      socketRef.current.close();
    }
    const generation = (connectGenerationRef.current += 1);

    const openSocket = async () => {
      const url = new URL('api/socket', document.baseURI);
      url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
      /*
       * مقاوم‌سازی هندشیک سوکت در محیط CDN: اگر CDN/پراکسی هدر کوکی را در
       * درخواست ارتقای WebSocket حذف کند، احراز هویت مبتنی بر کوکی شکست می‌خورد.
       * سرور از قبل پارامتر «token» را در AsyncSocketServlet می‌پذیرد؛ بنابراین
       * پیش از اتصال یک توکن نشست از api/session/token گرفته می‌شود و به‌صورت
       * کوئری‌پارامتر ارسال می‌شود. اگر دریافت توکن ناموفق بود، اتصال همانند
       * گذشته فقط با کوکی تلاش می‌شود (رفتار قبلی حفظ شده است).
       */
      try {
        const tokenResponse = await fetch('api/session/token', {
          method: 'POST',
          credentials: 'same-origin',
          cache: 'no-store',
          // هدر Content-Type فرم الزامی است: endpoint «session/token»
          // پارامتر فرم دارد و Jersey درخواست بدون Content-Type را با
          // IllegalStateException رد می‌کرد که به ۴۰۰ نشان داده می‌شد.
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        });
        if (connectGenerationRef.current !== generation) {
          return;
        }
        if (tokenResponse.ok) {
          const token = (await tokenResponse.text()).trim();
          if (token) {
            url.searchParams.set('token', token);
          }
        }
      } catch {
        // دریافت توکن شکست خورد؛ اتصال با احراز هویت کوکی ادامه می‌یابد
      }
      if (connectGenerationRef.current !== generation) {
        return;
      }
      const socket = new WebSocket(url);
      socketRef.current = socket;

      socket.onopen = () => {
        dispatch(sessionActions.updateSocket(true));
        socket.send(JSON.stringify({ logs: includeLogsRef.current }));
      };

      socket.onclose = async (event) => {
        dispatch(sessionActions.updateSocket(false));
        if (event.code === logoutCode) return;
        try {
          const devicesResponse = await fetch('api/devices', { cache: 'no-store' });
          if (socketRef.current !== socket) return;
          if (devicesResponse.ok) {
            dispatch(devicesActions.update(await devicesResponse.json()));
          }
          const positionsResponse = await fetch('api/positions', { cache: 'no-store' });
          if (socketRef.current !== socket) return;
          if (positionsResponse.ok) {
            dispatch(sessionActions.updatePositions(await positionsResponse.json()));
          }
          if (devicesResponse.status === 401 || positionsResponse.status === 401) {
            /*
             * پاسخ ۴۰۱ لزوماً به معنای پایان نشست نیست؛ اگر لبه‌ی CDN (سیاست
             * «SMART» لبه‌های WCDN) یا کش مرورگر یک ۴۰۱ قدیمی را برای
             * /api/devices نگه داشته باشد، کاربرِ واقعاً واردشده هم باید
             * پیش از خروج اجباری استعلام تازه بگیرد. نشست مستقیماً از سرور
             * بررسی می‌شود: فقط در صورت ۴۰۴ (بدون نشست) یا ۴۰۱ قطعی کاربر به
             * صفحه ورود منتقل می‌شود؛ خطاهای موقت (۵xx و...) باعث خروج نمی‌شوند.
             */
            const sessionResponse = await fetch('api/session', { cache: 'no-store' });
            if (socketRef.current !== socket) return;
            if (sessionResponse.status === 404 || sessionResponse.status === 401) {
              navigate('/login');
              return;
            }
            if (sessionResponse.ok) {
              // نشست سالم است؛ ۴۰۱ قبلی پاسخ کش‌شده بوده است و فقط اتصال مجدد لازم است
            }
          }
        } catch {
          // ignore errors
        }
        if (socketRef.current !== socket) return;
        clearReconnectTimeout();
        reconnectTimeoutRef.current = setTimeout(() => {
          reconnectTimeoutRef.current = null;
          connectSocketRef.current?.();
        }, 60000);
      };

      socket.onmessage = (event) => {
        // پیام نامعتبر (مثلاً پاسخ HTML پروکسی به ارتقای سوکت) نباید هندلر
        // پیام‌ها را با استثنای JSON.parse بشکند.
        let data;
        try {
          data = JSON.parse(event.data);
        } catch {
          return;
        }
        if (!data || typeof data !== 'object') {
          return;
        }
        if (data.devices) {
          dispatch(devicesActions.update(data.devices));
        }
        if (data.positions) {
          dispatch(sessionActions.updatePositions(data.positions));
        }
        if (data.events) {
          handleEventsRef.current(data.events);
        }
        if (data.logs) {
          dispatch(sessionActions.updateLogs(data.logs));
        }
      };
    };

    openSocket();
  }, [clearReconnectTimeout, dispatch, navigate]);

  connectSocketRef.current = connectSocket;

  useEffect(() => {
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({ logs: includeLogs }));
    }
  }, [includeLogs]);

  useAsyncTask(
    async ({ signal }) => {
      if (authenticated) {
        const response = await fetchOrThrow('api/devices', { signal });
        dispatch(devicesActions.refresh(await response.json()));
        nativePostMessage('authenticated');
        connectSocket();
        return () => {
          clearReconnectTimeout();
          connectGenerationRef.current += 1;
          socketRef.current?.close(logoutCode);
        };
      }
      return null;
    },
    [authenticated, dispatch, clearReconnectTimeout, connectSocket],
  );

  const handleNativeNotification = useCatchCallback(
    async (message) => {
      const eventId = message.data.eventId;
      if (eventId) {
        const response = await fetch(`api/events/${eventId}`, { cache: 'no-store' });
        if (response.ok) {
          const event = await response.json();
          const eventWithMessage = {
            ...event,
            attributes: { ...event.attributes, message: message.notification.body },
          };
          handleEvents([eventWithMessage]);
        }
      }
    },
    [handleEvents],
  );

  useEffect(() => {
    handleNativeNotificationListeners.add(handleNativeNotification);
    return () => handleNativeNotificationListeners.delete(handleNativeNotification);
  }, [handleNativeNotification]);

  useEffect(() => {
    if (!authenticated) return;
    const reconnectIfNeeded = () => {
      const socket = socketRef.current;
      if (!socket || socket.readyState === WebSocket.CLOSED) {
        connectSocket();
      } else if (socket.readyState === WebSocket.OPEN) {
        try {
          socket.send('{}');
        } catch {
          // test connection
        }
      }
    };
    const onVisibility = () => {
      if (!document.hidden) {
        reconnectIfNeeded();
      }
    };
    window.addEventListener('online', reconnectIfNeeded);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('online', reconnectIfNeeded);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [authenticated, connectSocket]);

  return null;
};

export default SocketController;

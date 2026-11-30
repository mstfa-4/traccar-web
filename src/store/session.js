import { createSlice } from '@reduxjs/toolkit';

const { reducer, actions } = createSlice({
  name: 'session',
  initialState: {
    server: null,
    user: null,
    socket: null,
    includeLogs: false,
    logs: [],
    positions: {},
    history: {},
  },
  reducers: {
    updateServer(state, action) {
      state.server = action.payload;
    },
    updateUser(state, action) {
      state.user = action.payload;
    },
    updateSocket(state, action) {
      state.socket = action.payload;
    },
    enableLogs(state, action) {
      state.includeLogs = action.payload;
      if (!action.payload) {
        state.logs = [];
      }
    },
    updateLogs(state, action) {
      state.logs.push(...action.payload);
    },
    updatePositions(state, action) {
      // موقعیت‌ها ممکن است پیش از تکمیل بارگذاری نشست (user/server) برسند؛
      // قبلاً این حالت با خطای «Cannot read properties of null» ردیوسر را
      // می‌شکست.
      const liveRoutes =
        state.user?.attributes?.mapLiveRoutes || state.server?.attributes?.mapLiveRoutes || 'none';
      /*
       * مقدار ویژگی ممکن است رشته باشد یا با ۰/مقدار منفی تنظیم شود؛ در آن
       * حالت `route.slice(1 - limit)` طول تاریخچه را واقعاً محدود نمی‌کرد و
       * آرایه بی‌پایان رشد می‌کرد. حداقل ۱ و حداکثر ۱۰۰۰ در نظر گرفته می‌شود.
       */
      const rawLiveRoutesLimit =
        state.user?.attributes?.['web.liveRouteLength'] ??
        state.server?.attributes?.['web.liveRouteLength'] ??
        10;
      const liveRoutesLimit = Math.min(
        Math.max(Math.floor(Number(rawLiveRoutesLimit)) || 10, 1),
        1000,
      );
      action.payload.forEach((position) => {
        state.positions[position.deviceId] = position;
        if (liveRoutes !== 'none') {
          const route = state.history[position.deviceId] || [];
          const last = route.at(-1);
          if (!last || last[0] !== position.longitude || last[1] !== position.latitude) {
            state.history[position.deviceId] = [
              ...route.slice(1 - liveRoutesLimit),
              [position.longitude, position.latitude],
            ];
          }
        } else {
          state.history = {};
        }
      });
    },
  },
});

export { actions as sessionActions };
export { reducer as sessionReducer };

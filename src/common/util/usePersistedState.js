import { useEffect, useRef, useState } from 'react';

const listeners = new Map();

const broadcast = (key, value) => {
  listeners.get(key)?.forEach((listener) => listener(value));
};

export const savePersistedState = (key, value) => {
  window.localStorage.setItem(key, JSON.stringify(value));
  broadcast(key, value);
};

export default (key, defaultValue) => {
  const defaultRef = useRef(defaultValue);

  const [value, setValue] = useState(() => {
    const stickyValue = window.localStorage.getItem(key);
    if (stickyValue === null) {
      return defaultRef.current;
    }
    try {
      const parsed = JSON.parse(stickyValue);
      /*
       * اگر نوع مقدار ذخیره‌شده با نوع پیش‌فرض هم‌خوان نباشد (مثلاً آرایه‌ای
       * که پس از نسخه‌ای دیگر عدد/رشته شده است) همان مقدار معیوب به مصرف‌کننده
       * می‌رسید و مثلاً `.includes`/`.map` استثنا می‌داد. در این حالت مقدار
       * پیش‌فرض بازگردانده و مقدار معیوب پاک می‌شود.
       */
      const expectedArray = Array.isArray(defaultRef.current);
      const parsedArray = Array.isArray(parsed);
      const expectedObject = defaultRef.current !== null && typeof defaultRef.current === 'object';
      const parsedObject = parsed !== null && typeof parsed === 'object';
      const typeMismatch =
        (expectedArray && !parsedArray) ||
        (expectedObject && !expectedArray && (!parsedObject || parsedArray)) ||
        (typeof defaultRef.current === 'boolean' && typeof parsed !== 'boolean') ||
        (typeof defaultRef.current === 'number' && typeof parsed !== 'number');
      if (typeMismatch) {
        window.localStorage.removeItem(key);
        return defaultRef.current;
      }
      return parsed;
    } catch {
      // مقدار ذخیره‌شده معیوب (مثلاً از نسخه قبلی برنامه) نباید کل صفحه را
      // با استثنای JSON.parse از کار بیندازد؛ به مقدار پیش‌فرض برمی‌گردیم.
      window.localStorage.removeItem(key);
      return defaultRef.current;
    }
  });

  useEffect(() => {
    if (!listeners.has(key)) {
      listeners.set(key, new Set());
    }
    listeners.get(key).add(setValue);
    return () => listeners.get(key).delete(setValue);
  }, [key]);

  /*
   * تغییر مقدار در زبانه/پنجره دیگر مرورگر هم بدون رفرش منعکس می‌شود؛ قبلاً
   * فقط کامپوننت‌های همان زبانه از تغییر باخبر می‌شدند.
   */
  useEffect(() => {
    const listener = (event) => {
      if (event.key !== key) {
        return;
      }
      let next = defaultRef.current;
      if (event.newValue !== null) {
        try {
          next = JSON.parse(event.newValue);
        } catch {
          next = defaultRef.current;
        }
      }
      broadcast(key, next);
    };
    window.addEventListener('storage', listener);
    return () => window.removeEventListener('storage', listener);
  }, [key]);

  useEffect(() => {
    if (value !== defaultRef.current) {
      window.localStorage.setItem(key, JSON.stringify(value));
    } else {
      window.localStorage.removeItem(key);
    }
    broadcast(key, value);
  }, [key, value]);

  return [value, setValue];
};

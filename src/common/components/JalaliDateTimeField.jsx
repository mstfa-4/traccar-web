import { useEffect, useRef, useState } from 'react';
import {
  Box,
  Button,
  IconButton,
  InputAdornment,
  Popover,
  TextField,
  Typography,
} from '@mui/material';
import CalendarTodayIcon from '@mui/icons-material/CalendarToday';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import KeyboardDoubleArrowLeftIcon from '@mui/icons-material/KeyboardDoubleArrowLeft';
import KeyboardDoubleArrowRightIcon from '@mui/icons-material/KeyboardDoubleArrowRight';
import { useTranslation } from './LocalizationProvider';
import {
  JALALI_MONTHS,
  JALALI_WEEKDAYS,
  jalaaliMonthLength,
  toGregorian,
  toJalaali,
} from '../util/jalaali';
import { instantFromShiftedDate, tehranShiftedDate } from '../util/tehranTime';

const pad = (n) => String(n).padStart(2, '0');

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

const normalizeDigits = (text) =>
  String(text)
    .split('')
    .map((char) => {
      const persian = PERSIAN_DIGITS.indexOf(char);
      if (persian >= 0) {
        return String(persian);
      }
      const arabic = ARABIC_DIGITS.indexOf(char);
      if (arabic >= 0) {
        return String(arabic);
      }
      return char;
    })
    .join('')
    .replace(/\D/g, '');

/*
 * نمایش مقدار: تاریخ/ساعت همیشه «به وقت تهران» نمایش داده می‌شود؛ حتی اگر
 * منطقه زمانی مرورگر کاربر چیز دیگری باشد. tehranShiftedDate تاریخی می‌سازد
 * که فیلدهای محلی آن برابر ساعت دیواری تهران است.
 */
const valueToText = (value, withTime) => {
  if (!value) {
    return '';
  }
  const d = tehranShiftedDate(value);
  if (Number.isNaN(d.getTime())) {
    return '';
  }
  const j = toJalaali(d);
  let text = `${j.jy}/${pad(j.jm)}/${pad(j.jd)}`;
  if (withTime) {
    text += ` ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
  return text;
};

const maskDigits = (digits, withTime) => {
  let text = digits.slice(0, 4);
  if (digits.length >= 4) {
    text += '/';
  }
  if (digits.length > 4) {
    text += digits.slice(4, 6);
  }
  if (digits.length >= 6) {
    text += '/';
  }
  if (digits.length > 6) {
    text += digits.slice(6, 8);
  }
  if (withTime && digits.length >= 8) {
    text += ' ';
    if (digits.length > 8) {
      text += digits.slice(8, 10);
    }
    if (digits.length >= 10) {
      text += ':';
    }
    if (digits.length > 10) {
      text += digits.slice(10, 12);
    }
  }
  return text;
};

const maskTimeDigits = (digits) => {
  let text = digits.slice(0, 2);
  if (digits.length >= 2) {
    text += ':';
  }
  if (digits.length > 2) {
    text += digits.slice(2, 4);
  }
  return text;
};

/*
 * تبدیل ارقام واردشده (تاریخ جلالی + ساعت دیواری تهران) به لحظه UTC.
 */
const digitsToDate = (digits, withTime, base) => {
  const jy = Number(digits.slice(0, 4));
  const jm = Number(digits.slice(4, 6));
  const jd = Number(digits.slice(6, 8));
  if (jy < 1300 || jy > 1500 || jm < 1 || jm > 12 || jd < 1 || jd > jalaaliMonthLength(jy, jm)) {
    return null;
  }
  const g = toGregorian(jy, jm, jd);
  let hh = 0;
  let mm = 0;
  if (withTime) {
    if (digits.length >= 10) {
      hh = Math.min(Number(digits.slice(8, 10)), 23);
      mm = digits.length >= 12 ? Math.min(Number(digits.slice(10, 12)), 59) : 0;
    } else {
      // ساعت واردشده‌ای وجود ندارد؛ ساعت فعلی «به وقت تهران» حفظ می‌شود.
      hh = base.getHours();
      mm = base.getMinutes();
    }
  }
  const selected = instantFromShiftedDate(new Date(g.gy, g.gm - 1, g.gd, hh, mm, 0));
  return Number.isNaN(selected.getTime()) ? null : selected;
};

/*
 * اعمال زمان ثابت روی مقدار انتخاب‌شده (requirement #4): وقتی hideTime فعال باشد
 * بخش انتخاب «زمان ساعت» از رابط کاربری حذف می‌شود و زمان به‌صورت خودکار برابر
 * fixedTime (مثلاً 00:00 برای «از» و 23:59 برای «تا») قرار می‌گیرد.
 *
 * نکته صحت: عملیات روی فیلدهای «ساعت دیواری تهران» انجام می‌شود
 * (tehranShiftedDate)، نه فیلدهای محلی مرورگر؛ در غیر این صورت اگر منطقه
 * زمانی مرورگر کاربر با تهران بسیار متفاوت باشد، ساعت ثابت می‌توانست
 * مقدار را به روز تقویمی بعدی/قبلی منتقل کند (خطای جابه‌جایی یک‌روزه فیلد
 * «تا» در مرورگرهای خارج از تهران).
 */
const applyFixedTimeOfDay = (value, fixedTime) => {
  if (!value || Number.isNaN(value.getTime())) {
    return value;
  }
  const [hh, mm] = String(fixedTime)
    .split(':')
    .map((part) => Math.min(Number(part) || 0, 59));
  const shifted = tehranShiftedDate(value);
  shifted.setHours(Math.min(hh, 23), mm, 0, 0);
  return instantFromShiftedDate(shifted);
};

const JalaliDateTimeField = ({
  label,
  value,
  onChange,
  type = 'date',
  hideTime = false,
  fixedTime = '00:00',
  disabled = false,
  error = false,
  helperText,
  required = false,
  autoFocus = false,
  ...rest
}) => {
  const t = useTranslation();
  const withTime = type === 'datetime';
  // با hideTime فقط تاریخ نمایش داده و انتخاب می‌شود؛ زمان به‌صورت خودکار ثابت می‌ماند
  const withTimeUI = withTime && !hideTime;

  const [text, setText] = useState(() => valueToText(value, withTimeUI));
  const [invalid, setInvalid] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [anchorEl, setAnchorEl] = useState(null);
  const [view, setView] = useState({ jy: 0, jm: 1 });
  const [pickerTime, setPickerTime] = useState('00:00');
  const previousTextRef = useRef('');

  useEffect(() => {
    if (!pickerOpen) {
      setText(valueToText(value, withTimeUI));
      setInvalid(false);
    }
  }, [value, withTimeUI, pickerOpen]);

  const handleTextChange = (event) => {
    const current = event.target.value;
    let digits = normalizeDigits(current);
    const previous = previousTextRef.current;
    previousTextRef.current = current;
    // when a separator character (/, :, space) is deleted, drop the last digit instead
    if (current.length < previous.length && digits.length === normalizeDigits(previous).length) {
      digits = digits.slice(0, -1);
    }
    digits = digits.slice(0, withTimeUI ? 12 : 8);
    setText(maskDigits(digits, withTimeUI));
    setInvalid(false);
    if (digits.length === 0) {
      onChange(null);
      return;
    }
    if (digits.length >= 8) {
      const base =
        value && !Number.isNaN(new Date(value).getTime())
          ? tehranShiftedDate(value)
          : tehranShiftedDate(new Date());
      const selected = digitsToDate(digits, withTimeUI, base);
      if (selected) {
        onChange(applyFixedTimeOfDay(selected, fixedTime).toISOString());
      } else {
        setInvalid(true);
      }
    }
  };

  const handleBlur = () => {
    const digits = normalizeDigits(text);
    if (digits.length === 0) {
      onChange(null);
      setText('');
      setInvalid(false);
      return;
    }
    if (digits.length < 8 || invalid) {
      setText(valueToText(value, withTimeUI));
      setInvalid(false);
    }
  };

  const openPicker = (event) => {
    const base =
      value && !Number.isNaN(new Date(value).getTime())
        ? tehranShiftedDate(value)
        : tehranShiftedDate(new Date());
    const j = toJalaali(base);
    setView({ jy: j.jy, jm: j.jm });
    setPickerTime(withTimeUI ? `${pad(base.getHours())}:${pad(base.getMinutes())}` : '');
    setAnchorEl(event.currentTarget);
    setPickerOpen(true);
  };

  const closePicker = () => {
    setPickerOpen(false);
    setAnchorEl(null);
  };

  const applyPickerTime = (jd) => {
    const g = toGregorian(view.jy, view.jm, jd);
    const base =
      value && !Number.isNaN(new Date(value).getTime())
        ? tehranShiftedDate(value)
        : tehranShiftedDate(new Date());
    let hh = base.getHours();
    let mm = base.getMinutes();
    if (withTime) {
      if (!withTimeUI) {
        // زمان ثابت بر اساس ویژگی fixedTime (requirement #4)
        const [fixedHh, fixedMm] = String(fixedTime)
          .split(':')
          .map((part) => Math.min(Number(part) || 0, 59));
        hh = Math.min(fixedHh, 23);
        mm = fixedMm;
      } else {
        const timeDigits = normalizeDigits(pickerTime);
        if (timeDigits.length >= 4) {
          hh = Math.min(Number(timeDigits.slice(0, 2)), 23);
          mm = Math.min(Number(timeDigits.slice(2, 4)), 59);
        } else {
          return null;
        }
      }
    }
    const selected = instantFromShiftedDate(new Date(g.gy, g.gm - 1, g.gd, hh, mm, 0));
    return Number.isNaN(selected.getTime()) ? null : selected;
  };

  /*
   * ساعتِ مقدار نهایی را تعیین می‌کند:
   *  - فیلد بدون انتخاب ساعت (hideTime یا type=date): همیشه fixedTime؛
   *  - فیلد با ورودی ساعت: ساعتی که کاربر در picker تایپ کرده است (نه ساعت
   *    فعلی سیستم). قبلاً دکمه «امروز» ساعت تایپ‌شده را با ساعت فعلی بازنویسی
   *    می‌کرد و کاربر متوجه نمی‌شد چرا زمان انتخاب‌شده تغییر کرد.
   */
  const withPickedTime = (date) => {
    if (!date || Number.isNaN(date.getTime())) {
      return date;
    }
    if (!withTimeUI) {
      return applyFixedTimeOfDay(date, fixedTime);
    }
    const digits = normalizeDigits(pickerTime);
    if (digits.length >= 4) {
      const hh = Math.min(Number(digits.slice(0, 2)), 23);
      const mm = Math.min(Number(digits.slice(2, 4)), 59);
      // مثل applyFixedTimeOfDay: ساعت روی فیلدهای «ساعت دیواری تهران» اعمال
      // می‌شود تا در مرورگرهای با منطقه زمانی متفاوت، تاریخ جابه‌جا نشود.
      const shifted = tehranShiftedDate(date);
      shifted.setHours(hh, mm, 0, 0);
      return instantFromShiftedDate(shifted);
    }
    return date;
  };

  const commitValue = (selected) => {
    const asDate = selected instanceof Date ? selected : selected?.toDate?.();
    if (!asDate || Number.isNaN(asDate.getTime())) {
      return;
    }
    onChange(asDate.toISOString());
    setText(valueToText(asDate.toISOString(), withTimeUI));
    previousTextRef.current = valueToText(asDate.toISOString(), withTimeUI);
    closePicker();
  };

  const selectDay = (jd) => {
    commitValue(applyPickerTime(jd));
  };

  const selectToday = () => {
    const nowShifted = tehranShiftedDate(new Date());
    const j = toJalaali(nowShifted);
    setView({ jy: j.jy, jm: j.jm });
    const g = toGregorian(j.jy, j.jm, j.jd);
    // «امروز» فقط تاریخ را عوض می‌کند و ساعتِ واردشده (یا fixedTime) حفظ می‌شود.
    commitValue(
      withPickedTime(
        instantFromShiftedDate(
          new Date(g.gy, g.gm - 1, g.gd, nowShifted.getHours(), nowShifted.getMinutes()),
        ),
      ),
    );
  };

  const selectNow = () => {
    const now = new Date();
    if (withTimeUI) {
      const nowShifted = tehranShiftedDate(now);
      setPickerTime(`${pad(nowShifted.getHours())}:${pad(nowShifted.getMinutes())}`);
    }
    // «اکنون» یعنی تاریخ و ساعت فعلی؛ fixedTime فقط برای فیلدهای بدون ساعت معنا دارد.
    commitValue(withTime ? now : applyFixedTimeOfDay(now, fixedTime));
  };

  const shiftView = (months) => {
    let jy = view.jy;
    let jm = view.jm + months;
    while (jm > 12) {
      jm -= 12;
      jy += 1;
    }
    while (jm < 1) {
      jm += 12;
      jy -= 1;
    }
    setView({ jy, jm });
  };

  const renderCalendar = () => {
    const monthLength = jalaaliMonthLength(view.jy, view.jm);
    const firstGregorian = toGregorian(view.jy, view.jm, 1);
    const firstDate = new Date(firstGregorian.gy, firstGregorian.gm - 1, firstGregorian.gd);
    const offset = (firstDate.getDay() + 1) % 7;
    const cells = [];
    for (let i = 0; i < offset; i += 1) {
      cells.push(null);
    }
    for (let d = 1; d <= monthLength; d += 1) {
      cells.push(d);
    }

    const currentJalaali =
      value && !Number.isNaN(new Date(value).getTime())
        ? toJalaali(tehranShiftedDate(value))
        : null;
    const todayJalaali = toJalaali(tehranShiftedDate(new Date()));

    return (
      <Box dir="rtl" sx={{ p: 1.5, width: 270 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
          <Box sx={{ display: 'flex' }}>
            <IconButton size="small" onClick={() => shiftView(-12)}>
              <KeyboardDoubleArrowRightIcon fontSize="small" />
            </IconButton>
            <IconButton size="small" onClick={() => shiftView(-1)}>
              <ChevronRightIcon fontSize="small" />
            </IconButton>
          </Box>
          <Typography variant="body2" fontWeight="bold">
            {`${JALALI_MONTHS[view.jm - 1]} ${view.jy}`}
          </Typography>
          <Box sx={{ display: 'flex' }}>
            <IconButton size="small" onClick={() => shiftView(1)}>
              <ChevronLeftIcon fontSize="small" />
            </IconButton>
            <IconButton size="small" onClick={() => shiftView(12)}>
              <KeyboardDoubleArrowLeftIcon fontSize="small" />
            </IconButton>
          </Box>
        </Box>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 0.25 }}>
          {JALALI_WEEKDAYS.map((weekday) => (
            <Typography key={weekday} variant="caption" align="center" color="text.secondary">
              {weekday}
            </Typography>
          ))}
          {cells.map((day, index) =>
            day === null ? (
              <Box key={`empty-${index}`} />
            ) : (
              <Button
                key={day}
                size="small"
                variant={
                  currentJalaali &&
                  currentJalaali.jy === view.jy &&
                  currentJalaali.jm === view.jm &&
                  currentJalaali.jd === day
                    ? 'contained'
                    : 'text'
                }
                color={
                  currentJalaali &&
                  currentJalaali.jy === view.jy &&
                  currentJalaali.jm === view.jm &&
                  currentJalaali.jd === day
                    ? 'primary'
                    : 'inherit'
                }
                onClick={() => selectDay(day)}
                sx={{
                  minWidth: 30,
                  px: 0,
                  py: 0.5,
                  ...(todayJalaali.jy === view.jy &&
                  todayJalaali.jm === view.jm &&
                  todayJalaali.jd === day &&
                  !currentJalaali
                    ? {
                        border: 1,
                        borderColor: 'primary.main',
                      }
                    : {}),
                }}
              >
                {day}
              </Button>
            ),
          )}
        </Box>
        {withTimeUI && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1 }}>
            <TextField
              size="small"
              label={t('sharedClockTime')}
              value={pickerTime}
              onChange={(event) => {
                const digits = normalizeDigits(event.target.value).slice(0, 4);
                setPickerTime(maskTimeDigits(digits));
              }}
              sx={{ width: 110, '& input': { direction: 'ltr', textAlign: 'center' } }}
              placeholder="00:00"
            />
            <Button size="small" onClick={selectNow}>
              {t('sharedNow')}
            </Button>
          </Box>
        )}
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: withTime ? 0.5 : 1 }}>
          <Button size="small" onClick={selectToday}>
            {t('sharedToday')}
          </Button>
        </Box>
      </Box>
    );
  };

  return (
    <>
      <TextField
        {...rest}
        label={label}
        value={text}
        required={required}
        disabled={disabled}
        error={error || invalid}
        helperText={invalid ? t('errorInvalidDate') : helperText}
        autoFocus={autoFocus}
        onChange={handleTextChange}
        onBlur={handleBlur}
        placeholder={withTimeUI ? '1404/01/01 00:00' : '1404/01/01'}
        sx={{
          ...(rest.sx || {}),
          '& input': { direction: 'ltr' },
        }}
        slotProps={{
          input: {
            endAdornment: (
              <InputAdornment position="end">
                <IconButton size="small" edge="end" disabled={disabled} onClick={openPicker}>
                  <CalendarTodayIcon fontSize="small" />
                </IconButton>
              </InputAdornment>
            ),
          },
        }}
      />
      <Popover
        open={pickerOpen}
        anchorEl={anchorEl}
        onClose={closePicker}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { overflowX: 'hidden' } } }}
      >
        {renderCalendar()}
      </Popover>
    </>
  );
};

export default JalaliDateTimeField;

import dayjs from 'dayjs';
import { useState } from 'react';
import { useDispatch } from 'react-redux';
import TextField from '@mui/material/TextField';
import { Typography, FormControl, InputLabel, Select, MenuItem } from '@mui/material';
import SectionCard from './components/SectionCard';
import FileInput from '../common/components/FileInput';
import EditItemView from './components/EditItemView';
import EditAttributesCard from './components/EditAttributesCard';
import { useTranslation } from '../common/components/LocalizationProvider';
import SettingsMenu from './components/SettingsMenu';
import { prefixString } from '../common/util/stringUtils';
import { calendarsActions } from '../store';
import { useCatch } from '../reactHelper';
import fetchOrThrow from '../common/util/fetchOrThrow';
import JalaliDateTimeField from '../common/components/JalaliDateTimeField';

const formatCalendarTime = (time, tzid = Intl.DateTimeFormat().resolvedOptions().timeZone) =>
  `TZID=${tzid}:${time.locale('en').format('YYYYMMDDTHHmmss')}`;

const calendarTimeZone = (line) => line.match(/TZID=([^:;]+)/)?.[1];

const parseRule = (rule) => {
  // قاعده معیوب یا ناقص (مثلاً فایل ICS دستی‌ساخته) نباید رندر صفحه را بشکند.
  if (typeof rule !== 'string' || !rule.startsWith('RRULE:')) {
    return { frequency: 'DAILY' };
  }
  if (rule.endsWith('COUNT=1')) {
    return { frequency: 'ONCE' };
  }
  const fragments = rule.split(';');
  const frequency = fragments[0].substring('RRULE:FREQ='.length);
  const by =
    fragments.length > 1 && fragments[1].includes('=')
      ? fragments[1].split('=')[1].split(',')
      : null;
  return { frequency, by };
};

const formatRule = (rule) => {
  const by = rule.by && rule.by.join(',');
  switch (rule.frequency) {
    case 'DAILY':
      return `RRULE:FREQ=${rule.frequency}`;
    case 'WEEKLY':
      return `RRULE:FREQ=${rule.frequency};BYDAY=${by || 'SU'}`;
    case 'MONTHLY':
      return `RRULE:FREQ=${rule.frequency};BYMONTHDAY=${by || 1}`;
    default:
      return 'RRULE:FREQ=DAILY;COUNT=1';
  }
};

const updateCalendar = (lines, index, element) =>
  window.btoa(lines.map((e, i) => (i !== index ? e : element)).join('\n'));

const simpleCalendar = () =>
  window.btoa(
    [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Traccar//NONSGML Traccar//EN',
      'BEGIN:VEVENT',
      'UID:00000000-0000-0000-0000-000000000000',
      `DTSTART;${formatCalendarTime(dayjs())}`,
      `DTEND;${formatCalendarTime(dayjs().add(1, 'hours'))}`,
      'RRULE:FREQ=DAILY',
      'SUMMARY:Event',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\n'),
  );

const CalendarPage = () => {
  const dispatch = useDispatch();
  const t = useTranslation();

  const [item, setItem] = useState();
  const [file, setFile] = useState(null);

  /*
   * داده ذخیره‌شده همیشه base64 معتبر نیست (مثلاً ویرایش دستی یا آپلود فایل
   * نامعتبر)؛ atob در چنین حالتی استثنا می‌دهد و کل صفحه سفید می‌شد.
   */
  let decoded = null;
  if (item?.data) {
    try {
      decoded = window.atob(item.data);
    } catch {
      decoded = null;
    }
  }

  /*
   * فقط وقتی داده با ساختار تقویم ساده‌ی خودمان مطابقت دارد (شامل نشانه
   * PRODID و دست‌کم ۹ خط) حالت «ساده» فعال می‌شود؛ پیش‌تر هر داده‌ای که
   * نشانه را داشته باشد کافی بود و در نبود خطوط کافی، خواندن lines[5..7]
   * باعث خطای زمان اجرا می‌شد.
   */
  const lines = decoded ? decoded.split('\n') : null;

  const simple = Boolean(
    lines && lines.length > 7 && decoded.indexOf('//Traccar//') > 0 && /^RRULE:/.test(lines[7]),
  );

  const rule = simple ? parseRule(lines[7]) : null;
  const localTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const fromTimeZone = simple ? calendarTimeZone(lines[5]) : null;
  const toTimeZone = simple ? calendarTimeZone(lines[6]) : null;

  const handleFileChange = (newFile) => {
    setFile(newFile);
    if (newFile) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const { result } = event.target;
        setItem({ ...item, data: result.slice(result.indexOf(',') + 1) });
      };
      reader.readAsDataURL(newFile);
    }
  };

  const onItemSaved = useCatch(async () => {
    const response = await fetchOrThrow('api/calendars');
    dispatch(calendarsActions.refresh(await response.json()));
  });

  const validate = () => item && item.name && item.data;

  return (
    <EditItemView
      endpoint="calendars"
      item={item}
      setItem={setItem}
      defaultItem={{ data: simpleCalendar() }}
      validate={validate}
      onItemSaved={onItemSaved}
      menu={<SettingsMenu />}
      breadcrumbs={['settingsTitle', 'sharedCalendar']}
    >
      {item && (
        <>
          <SectionCard
            title={
              <>
                <Typography variant="subtitle1">{t('sharedRequired')}</Typography>
              </>
            }
          >
            <TextField
              value={item.name || ''}
              onChange={(event) => setItem({ ...item, name: event.target.value })}
              label={t('sharedName')}
            />
            <FormControl>
              <InputLabel>{t('sharedType')}</InputLabel>
              <Select
                label={t('sharedType')}
                value={simple ? 'simple' : 'custom'}
                onChange={(e) =>
                  setItem({
                    ...item,
                    data: e.target.value === 'simple' ? simpleCalendar() : null,
                  })
                }
              >
                <MenuItem value="simple">{t('calendarSimple')}</MenuItem>
                <MenuItem value="custom">{t('reportCustom')}</MenuItem>
              </Select>
            </FormControl>
            {simple ? (
              <>
                <JalaliDateTimeField
                  label={t('reportFrom')}
                  helperText={fromTimeZone !== localTimeZone ? fromTimeZone : null}
                  type="datetime"
                  hideTime
                  fixedTime="00:00"
                  value={dayjs(lines[5].slice(-15)).locale('en').format('YYYY-MM-DDTHH:mm')}
                  onChange={(value) => {
                    if (!value) {
                      return;
                    }
                    const time = formatCalendarTime(dayjs(value), fromTimeZone);
                    setItem({ ...item, data: updateCalendar(lines, 5, `DTSTART;${time}`) });
                  }}
                />
                <JalaliDateTimeField
                  label={t('reportTo')}
                  helperText={toTimeZone !== localTimeZone ? toTimeZone : null}
                  type="datetime"
                  hideTime
                  fixedTime="23:59"
                  value={dayjs(lines[6].slice(-15)).locale('en').format('YYYY-MM-DDTHH:mm')}
                  onChange={(value) => {
                    if (!value) {
                      return;
                    }
                    const time = formatCalendarTime(dayjs(value), toTimeZone);
                    setItem({ ...item, data: updateCalendar(lines, 6, `DTEND;${time}`) });
                  }}
                />
                <FormControl>
                  <InputLabel>{t('calendarRecurrence')}</InputLabel>
                  <Select
                    label={t('calendarRecurrence')}
                    value={rule.frequency}
                    onChange={(e) =>
                      setItem({
                        ...item,
                        data: updateCalendar(lines, 7, formatRule({ frequency: e.target.value })),
                      })
                    }
                  >
                    {['ONCE', 'DAILY', 'WEEKLY', 'MONTHLY'].map((it) => (
                      <MenuItem key={it} value={it}>
                        {t(prefixString('calendar', it.toLowerCase()))}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                {['WEEKLY', 'MONTHLY'].includes(rule.frequency) && (
                  <FormControl>
                    <InputLabel>{t('calendarDays')}</InputLabel>
                    <Select
                      multiple
                      label={t('calendarDays')}
                      value={rule.by}
                      onChange={(e) =>
                        setItem({
                          ...item,
                          data: updateCalendar(
                            lines,
                            7,
                            formatRule({ ...rule, by: e.target.value }),
                          ),
                        })
                      }
                    >
                      {rule.frequency === 'WEEKLY'
                        ? [
                            'sunday',
                            'monday',
                            'tuesday',
                            'wednesday',
                            'thursday',
                            'friday',
                            'saturday',
                          ].map((it) => (
                            <MenuItem key={it} value={it.substring(0, 2).toUpperCase()}>
                              {t(prefixString('calendar', it))}
                            </MenuItem>
                          ))
                        : Array.from({ length: 31 }, (_, i) => i + 1).map((it) => (
                            <MenuItem key={it} value={String(it)}>
                              {it}
                            </MenuItem>
                          ))}
                    </Select>
                  </FormControl>
                )}
              </>
            ) : (
              <FileInput
                placeholder={t('sharedSelectFile')}
                value={file}
                onChange={handleFileChange}
              />
            )}
          </SectionCard>
          <EditAttributesCard
            attributes={item.attributes}
            setAttributes={(attributes) => setItem({ ...item, attributes })}
            definitions={{}}
          />
        </>
      )}
    </EditItemView>
  );
};

export default CalendarPage;

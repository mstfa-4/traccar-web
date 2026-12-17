import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button, TextField, Typography } from '@mui/material';
import { useDispatch, useSelector } from 'react-redux';
import dayjs from 'dayjs';
import { useTranslation } from '../../common/components/LocalizationProvider';
import {
  tehranDayEndAsUtc,
  tehranDayStartAsUtc,
  tehranEndOfDay,
  tehranStartOfDay,
  tehranWallTime,
  tehranTimeToInstant,
  wallAsUtc,
} from '../../common/util/tehranTime';
import useReportStyles from '../common/useReportStyles';
import SplitButton from '../../common/components/SplitButton';
import SelectField from '../../common/components/SelectField';
import JalaliDateTimeField from '../../common/components/JalaliDateTimeField';
import { useRestriction } from '../../common/util/permissions';
import { useReportDisabled } from '../../common/util/reportPermissions';
import { useUiPermission } from '../../common/util/uiPermissions';
import { deviceEquality } from '../../common/util/deviceEquality';
import { reportsActions } from '../../store';

/*
 * بازه پیش‌فرض «از/تا» (requirement #4): کل روز امروز به وقت تهران؛ زمان در
 * «از» ۰۰:۰۰ و در «تا» ۲۳:۵۹ (ساعت دیواری تهران) قرار می‌گیرد. مرز روز
 * مستقل از منطقه زمانی مرورگر، دقیقاً بر اساس تقویم تهران محاسبه می‌شود.
 */
const getPeriodRange = () => [tehranStartOfDay().toISOString(), tehranEndOfDay().toISOString()];

/*
 * نرمال‌سازی مقادیر «از/تا» با زمان ثابت: در «از» ساعت 00:00 و در «تا» ساعت 23:59
 * «به وقت تهران» اعمال می‌شود تا همیشه یک بازه کامل روز گزارش گرفته شود
 * (requirement #4). ورودی‌ها لحظه‌های UTC هستند و مرز روز در تقویم تهران
 * محاسبه می‌شود.
 */
export const normalizeFixedRange = (fromValue, toValue) => {
  const from = fromValue ? new Date(fromValue) : null;
  const to = toValue ? new Date(toValue) : null;
  const validFrom = from && !Number.isNaN(from.getTime());
  const validTo = to && !Number.isNaN(to.getTime());
  const fromWall = validFrom ? tehranWallTime(from) : null;
  const toWall = validTo ? tehranWallTime(to) : null;
  return [
    validFrom
      ? new Date(
          tehranTimeToInstant(fromWall.year, fromWall.month, fromWall.day, 0, 0, 0),
        ).toISOString()
      : getPeriodRange()[0],
    validTo
      ? new Date(
          tehranTimeToInstant(toWall.year, toWall.month, toWall.day, 23, 59, 59) + 999,
        ).toISOString()
      : getPeriodRange()[1],
  ];
};

/*
 * تبدیل بازه «از/تا» (لحظه‌های واقعی UTC) به فضای ذخیره‌سازی fixTime در
 * پایگاه داده (ساعت دیواری تهران به‌صورت UTC خام) پیش از ارسال به سرور.
 *
 * علت: fixTime ردیاب‌ها بدون تبدیل منطقه‌ای ذخیره می‌شود؛ اگر مرزها با
 * لحظهٔ واقعی فرستاده شوند پنجره ۳:۳۰ ساعت عقب‌تر می‌افتد (داده عصر دیروز
 * داخل امروز و داده عصر امروز بیرون آن) — علت خطای «عملکرد امروز» پیشخوان
 * و عملکرد نادرست فیلد «تا» در بازپخش. توضیح کامل در tehranTime.js.
 */
export const toServerRange = (fromValue, toValue) => {
  const from = fromValue ? new Date(fromValue) : null;
  const to = toValue ? new Date(toValue) : null;
  const validFrom = from && !Number.isNaN(from.getTime());
  const validTo = to && !Number.isNaN(to.getTime());
  const fromWall = validFrom ? tehranWallTime(from) : null;
  const toWall = validTo ? tehranWallTime(to) : null;
  return [
    validFrom
      ? wallAsUtc(fromWall.year, fromWall.month, fromWall.day, 0, 0, 0, 0).toISOString()
      : tehranDayStartAsUtc().toISOString(),
    validTo
      ? wallAsUtc(toWall.year, toWall.month, toWall.day, 23, 59, 59, 999).toISOString()
      : tehranDayEndAsUtc().toISOString(),
  ];
};

export const updateReportParams = (searchParams, setSearchParams, key, values) => {
  const newParams = new URLSearchParams(searchParams);
  newParams.delete(key);
  newParams.delete('from');
  newParams.delete('to');
  values.forEach((value) => newParams.append(key, value));
  setSearchParams(newParams, { replace: true });
};

const ReportFilter = ({
  children,
  trailingAction,
  onShow,
  onExport,
  onSchedule,
  deviceType,
  loading,
  formats,
  allowEmptySelection = false,
}) => {
  const { classes } = useReportStyles();
  const t = useTranslation();
  const dispatch = useDispatch();

  const [searchParams, setSearchParams] = useSearchParams();

  const readonly = useRestriction('readonly');
  const scheduledDisabled = useReportDisabled('scheduled');
  const canExport = useUiPermission('report.export', 'actions');

  const devices = useSelector((state) => state.devices.items, deviceEquality(['id', 'name']));
  const groups = useSelector((state) => state.groups.items);
  const deviceList = useMemo(
    () => [
      { id: 'all', name: t('notificationAlways') },
      ...Object.values(devices).sort((a, b) => a.name.localeCompare(b.name)),
    ],
    [devices, t],
  );
  const groupList = useMemo(
    () => Object.values(groups).sort((a, b) => a.name.localeCompare(b.name)),
    [groups],
  );

  const deviceIds = useMemo(
    () => searchParams.getAll('deviceId').map((it) => (it === 'all' ? it : Number(it))),
    [searchParams],
  );
  const groupIds = useMemo(() => searchParams.getAll('groupId').map(Number), [searchParams]);
  const from = searchParams.get('from');
  const to = searchParams.get('to');
  /*
   * The period filter is always fixed to "custom" so the "from" and "to" fields
   * are always visible and the period dropdown stays hidden.
   */
  const period = 'custom';
  const [range, setRange] = useState(() =>
    from && to ? normalizeFixedRange(from, to) : getPeriodRange(),
  );
  const [selectedOption, setSelectedOption] = useState('json');

  const [description, setDescription] = useState();
  const [calendarId, setCalendarId] = useState();

  const selectedFrom = dayjs(range[0]);
  const selectedTo = dayjs(range[1]);
  const validRange =
    selectedFrom.isValid() && selectedTo.isValid() && selectedTo.isAfter(selectedFrom);

  const evaluateDisabled = () => {
    if (deviceType === 'single' && !deviceIds.length) {
      return true;
    }
    if (
      deviceType === 'multiple' &&
      !allowEmptySelection &&
      !deviceIds.length &&
      !groupIds.length
    ) {
      return true;
    }
    if (selectedOption === 'schedule' && (!description || !calendarId)) {
      return true;
    }
    return loading || (selectedOption !== 'schedule' && !validRange);
  };
  const disabled = evaluateDisabled();
  const loaded = from && to && !loading;

  const evaluateOptions = () => {
    const result = {
      json: t('reportShow'),
    };
    if (onExport && loaded && canExport) {
      formats.forEach((format) => {
        result[format] = `${t('reportExport')} (${format.toUpperCase()})`;
      });
      result.print = t('reportPrint');
    }
    if (onSchedule && !readonly && !scheduledDisabled) {
      result.schedule = t('reportSchedule');
    }
    return result;
  };
  const options = evaluateOptions();

  useEffect(() => {
    if (from && to) {
      /*
       * مرزها در فضای ذخیره‌سازی fixTime (ساعت دیواری تهران به‌صورت UTC) به
       * سرور فرستاده می‌شوند تا پنجره دقیقاً همان روز تقویم تهران باشد.
       */
      const [serverFrom, serverTo] = toServerRange(from, to);
      onShow({
        deviceIds: deviceIds.filter((it) => it !== 'all'),
        groupIds,
        from: serverFrom,
        to: serverTo,
      });
    }
  }, [deviceIds, groupIds, from, to, onShow]);
  const showReport = () => {
    dispatch(reportsActions.updatePeriod({ period, range }));
    const newParams = new URLSearchParams(searchParams);
    newParams.set('period', period);
    newParams.set('from', selectedFrom.toISOString());
    newParams.set('to', selectedTo.toISOString());
    setSearchParams(newParams, { replace: true });
  };

  const onSelected = (type) => {
    switch (type) {
      case 'xlsx':
      case 'csv':
      case 'gpx':
      case 'kml':
      case 'kmz': {
        /*
         * خروجی‌ها هم باید در همان فضای fixTime جست‌وجو کنند تا با نمایش
         * گزارش (همان رکوردها) هم‌خوان بمانند.
         */
        const [serverFrom, serverTo] = toServerRange(from, to);
        onExport({
          deviceIds: deviceIds.filter((it) => it !== 'all'),
          groupIds,
          from: serverFrom,
          to: serverTo,
          format: type,
        });
        break;
      }
      case 'print':
        window.print();
        break;
      default:
        setSelectedOption(type);
        break;
    }
  };

  const onClick = (type) => {
    switch (type) {
      case 'schedule':
        onSchedule(
          deviceIds.filter((it) => it !== 'all'),
          groupIds,
          {
            description,
            calendarId,
            attributes: {},
          },
        );
        break;
      case 'json':
      default:
        showReport();
        break;
    }
  };

  return (
    <div className={classes.filter}>
      {deviceType !== 'none' && (
        <div className={classes.filterItem}>
          <SelectField
            label={t(deviceType === 'multiple' ? 'deviceTitle' : 'reportDevice')}
            data={
              deviceType === 'multiple' ? deviceList : deviceList.filter((it) => it.id !== 'all')
            }
            value={deviceType === 'multiple' ? deviceIds : deviceIds.find(() => true)}
            allValue="all"
            onChange={(e) => {
              const values =
                deviceType === 'multiple' ? e.target.value : [e.target.value].filter((id) => id);
              updateReportParams(searchParams, setSearchParams, 'deviceId', values);
            }}
            multiple={deviceType === 'multiple'}
            singleLine={deviceType === 'multiple'}
            fullWidth
          />
        </div>
      )}
      {deviceType === 'multiple' && (
        <div className={classes.filterItem}>
          <SelectField
            label={t('settingsGroups')}
            data={groupList}
            value={groupIds}
            onChange={(e) => {
              const values = e.target.value;
              updateReportParams(searchParams, setSearchParams, 'groupId', values);
            }}
            multiple
            singleLine
            fullWidth
          />
        </div>
      )}
      {selectedOption !== 'schedule' ? (
        <>
          <div className={classes.filterItem}>
            <JalaliDateTimeField
              label={t('reportFrom')}
              type="datetime"
              hideTime
              fixedTime="00:00"
              value={range[0]}
              onChange={(value) => setRange([value || '', range[1]])}
              fullWidth
            />
          </div>
          <div className={classes.filterItem}>
            <JalaliDateTimeField
              label={t('reportTo')}
              type="datetime"
              hideTime
              fixedTime="23:59"
              value={range[1]}
              onChange={(value) => setRange([range[0], value || ''])}
              fullWidth
            />
          </div>
        </>
      ) : (
        <>
          <div className={classes.filterItem}>
            <TextField
              value={description || ''}
              onChange={(event) => setDescription(event.target.value)}
              label={t('sharedDescription')}
              fullWidth
            />
          </div>
          <div className={classes.filterItem}>
            <SelectField
              value={calendarId}
              onChange={(event) => setCalendarId(Number(event.target.value))}
              endpoint="api/calendars"
              label={t('sharedCalendar')}
              fullWidth
            />
          </div>
        </>
      )}
      {children}
      <div className={trailingAction ? classes.filterButtons : classes.filterItem}>
        <div className={trailingAction ? classes.filterButton : undefined}>
          {Object.keys(options).length === 1 ? (
            <Button
              fullWidth
              variant="outlined"
              color="secondary"
              disabled={disabled}
              onClick={onClick}
            >
              <Typography variant="button" noWrap>
                {t(loading ? 'sharedLoading' : 'reportShow')}
              </Typography>
            </Button>
          ) : (
            <SplitButton
              fullWidth
              variant="outlined"
              color="secondary"
              disabled={disabled}
              onClick={onClick}
              selected={selectedOption}
              setSelected={onSelected}
              options={options}
            />
          )}
        </div>
        {trailingAction}
      </div>
    </div>
  );
};

export default ReportFilter;

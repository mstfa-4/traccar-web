import { useState } from 'react';
import { useSelector } from 'react-redux';
import { useTheme } from '@mui/material/styles';
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
} from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import CloseIcon from '@mui/icons-material/Close';
import ReportFilter from './components/ReportFilter';
import ReportExportButton from './components/ReportExportButton';
import PageLayout from '../common/components/PageLayout';
import ReportsMenu from './components/ReportsMenu';
import TableShimmer from '../common/components/TableShimmer';
import useReportStyles from './common/useReportStyles';
import { useTranslation } from '../common/components/LocalizationProvider';
import { useCatch, useCatchCallback } from '../reactHelper';
import fetchOrThrow from '../common/util/fetchOrThrow';
import exportExcel from '../common/util/exportExcel';
import {
  formatAltitude,
  formatBoolean,
  formatCoordinate,
  formatDistance,
  formatNumber,
  formatPercentage,
  formatSpeed,
  formatTime,
  formatDeviceTime,
} from '../common/util/formatter';
import { useAttributePreference, usePreference } from '../common/util/preferences';
import {
  useTablePagination,
  RowNumberHeaderCell,
  RowNumberCell,
  TablePaginationBar,
} from '../common/components/TablePagination';

const columns = [
  ['deviceName', 'deviceDataDeviceName'],
  ['fixTime', 'deviceDataPositionTime'],
  ['serverTime', 'deviceDataReceivedTime'],
  ['latitude', 'deviceDataLatitude'],
  ['longitude', 'deviceDataLongitude'],
  ['speed', 'deviceDataSpeed'],
  ['ignition', 'deviceDataIgnition'],
  ['distance', 'deviceDataDistance'],
  ['totalDistance', 'deviceDataTotalDistance'],
  ['course', 'deviceDataCourse'],
  ['altitude', 'deviceDataAltitude'],
  ['gsm', 'deviceDataGsmAntenna'],
  ['gprs', 'deviceDataGprsAntenna'],
  ['batteryLevel', 'deviceDataBatteryLevel'],
];

const attributeAliases = {
  gsm: ['gsmSignalLevel', 'gsmSignal', 'gsmRssi', 'gsmLevel', 'rssi'],
  gprs: ['gprsSignal', 'gprsRssi', 'gprsLevel', 'gprsAntenna', 'gprs', 'gprsQuality'],
  // batteryLevel is a percentage. Do not include `battery` here because the
  // server uses that key for battery voltage (KEY_BATTERY), not charge percent.
  batteryLevel: [
    'batteryLevel',
    'gpsBatteryLevel',
    'batteryPercent',
    'batteryPercentage',
    'gpsBatteryPercent',
    'batteryPct',
    'battLevel',
    'battPercent',
    'battery_level',
    'battery_percent',
  ],
};

const getAttributeEntry = (position, names) => {
  const attributes = position.attributes || {};
  const key = names.find((name) => attributes[name] !== null && attributes[name] !== undefined);
  return key ? { key, value: attributes[key] } : null;
};

const parseBoolean = (value) => {
  if (typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'number') {
    if (value === 1) return true;
    if (value === 0) return false;
    return null;
  }
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    const trueValues = ['true', '1', 'on', 'yes', 'y', 'بلی', 'بله', 'روشن', 'active', 'enabled'];
    const falseValues = ['false', '0', 'off', 'no', 'n', 'خیر', 'خاموش', 'inactive', 'disabled'];
    if (trueValues.includes(normalized)) {
      return true;
    }
    if (falseValues.includes(normalized)) {
      return false;
    }
  }
  return null;
};

// Prefer the standard Traccar ignition attribute. A small set of common ACC
// names is supported for devices whose decoder preserves the original key.
// A missing/unknown value is deliberately not treated as OFF.
const getIgnitionState = (position) => {
  const candidates = [
    position.attributes?.ignition,
    position.ignition,
    position.attributes?.acc,
    position.attributes?.ACC,
    position.attributes?.accStatus,
    position.attributes?.ignitionStatus,
    position.attributes?.engineIgnitionStatus,
    position.attributes?.['engine.ignition.status'],
  ];
  for (const candidate of candidates) {
    const state = parseBoolean(candidate);
    if (state !== null) {
      return state;
    }
  }
  return null;
};

const parseBatteryPercentage = (rawValue) => {
  if (rawValue === null || rawValue === undefined || typeof rawValue === 'boolean') {
    return null;
  }
  const normalizedValue =
    typeof rawValue === 'string' ? rawValue.trim().replace(/%$/, '').trim() : rawValue;
  if (normalizedValue === '') {
    return null;
  }
  const numericValue = Number(normalizedValue);
  return Number.isFinite(numericValue) && numericValue >= 0 && numericValue <= 100
    ? numericValue
    : null;
};

const sanitizeFilenamePart = (value) =>
  String(value || '')
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const formatFilenameDate = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return 'unknown-date';
  }
  try {
    const parts = new Intl.DateTimeFormat('fa-IR-u-ca-persian-nu-latn', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const dateParts = Object.fromEntries(parts.map(({ type, value: part }) => [type, part]));
    return `${dateParts.year}-${dateParts.month}-${dateParts.day}`;
  } catch {
    return date.toISOString().slice(0, 10);
  }
};

const getBatteryLevel = (position) => {
  const attributes = position.attributes || {};
  const candidates = [
    ...attributeAliases.batteryLevel.map((key) => attributes[key]),
    position.batteryLevel,
  ];
  for (const candidate of candidates) {
    const percentage = parseBatteryPercentage(candidate);
    if (percentage !== null) {
      return percentage;
    }
  }
  return null;
};

const getBatteryMissingTitle = (position) => {
  const voltage = position.attributes?.battery ?? position.battery;
  const voltageLevel = position.attributes?.powerLevel ?? position.attributes?.batteryVoltageLevel;
  if (voltageLevel !== null && voltageLevel !== undefined && voltageLevel !== '') {
    return `در این بسته فقط سطح ولتاژ/توان دستگاه (${voltageLevel} در مقیاس ۰ تا ۶) گزارش شده است؛ این مقدار درصد شارژ باتری نیست.`;
  }
  if (voltage !== null && voltage !== undefined && voltage !== '') {
    return `در این بسته درصد شارژ ارسال نشده و فقط ولتاژ باتری (${voltage} ولت) موجود است؛ ولتاژ با درصد شارژ یکسان نیست.`;
  }
  return 'در این بسته اطلاعات درصد شارژ باتری GPS دریافت نشده است؛ خط تیره به معنی صفر درصد نیست.';
};

const formatGsmSignal = (value) => {
  const levels = ['بدون سیگنال', 'بسیار ضعیف', 'ضعیف', 'خوب', 'قوی'];
  const numeric = Number(value);
  return Number.isInteger(numeric) && numeric >= 0 && numeric <= 4
    ? `${levels[numeric]} (${numeric}/4)`
    : String(value);
};

/*
 * بعضی ردیاب‌ها چند بسته با fixTime یکسان می‌فرستند؛ در این حالت serverTime
 * جلو می‌رود اما موقعیت GPS عوض نشده است. برای گزارشِ موقعیت، آخرین بسته‌ی
 * دریافتی هر fixTime نگه داشته می‌شود و attributeهای قبلیِ ارسال‌نشده حفظ
 * می‌شوند تا بسته‌های telemetry ناقص باعث خالی‌شدن ستون‌ها نشوند.
 */
const collapseDuplicateFixTimes = (positions) => {
  const grouped = new Map();
  const withoutFixTime = [];

  positions.forEach((position) => {
    const fixTimestamp = position.fixTime ? new Date(position.fixTime).getTime() : NaN;
    if (!Number.isFinite(fixTimestamp)) {
      withoutFixTime.push(position);
      return;
    }

    const key = `${position.deviceId}:${fixTimestamp}`;
    const previous = grouped.get(key);
    if (!previous) {
      grouped.set(key, position);
      return;
    }

    const previousReceived = previous.serverTime ? new Date(previous.serverTime).getTime() : 0;
    const currentReceived = position.serverTime ? new Date(position.serverTime).getTime() : 0;
    const latest = currentReceived >= previousReceived ? position : previous;
    const earlier = latest === position ? previous : position;
    const merged = { ...earlier, ...latest };

    // Keep the most recent known GPS values if a later status-only packet omits them.
    [
      'latitude',
      'longitude',
      'speed',
      'course',
      'altitude',
      'accuracy',
      'valid',
      'deviceTime',
    ].forEach((field) => {
      if (merged[field] == null) {
        merged[field] = earlier[field];
      }
    });
    merged.attributes = { ...(earlier.attributes || {}), ...(latest.attributes || {}) };
    grouped.set(key, merged);
  });

  return [...grouped.values(), ...withoutFixTime].sort((left, right) => {
    const leftTime = new Date(left.fixTime || left.serverTime || 0).getTime();
    const rightTime = new Date(right.fixTime || right.serverTime || 0).getTime();
    return leftTime - rightTime;
  });
};

const DeviceDataReportPage = () => {
  const { classes } = useReportStyles();
  const t = useTranslation();
  const theme = useTheme();
  const devices = useSelector((state) => state.devices.items);
  const distanceUnit = useAttributePreference('distanceUnit');
  const speedUnit = useAttributePreference('speedUnit');
  const altitudeUnit = useAttributePreference('altitudeUnit');
  const coordinateFormat = usePreference('coordinateFormat');

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [exportRange, setExportRange] = useState(null);
  const pagination = useTablePagination(items, { storageKey: 'deviceDataReportPageSize' });

  const onShow = useCatchCallback(async ({ deviceIds, from, to }) => {
    if (!deviceIds.length) {
      setItems([]);
      setExportRange(null);
      return;
    }
    const query = new URLSearchParams({
      deviceId: String(deviceIds[0]),
      from,
      to,
      reportType: 'performance',
    });
    setLoading(true);
    try {
      const response = await fetchOrThrow(`api/positions?${query.toString()}`, {
        headers: { Accept: 'application/json' },
      });
      const data = await response.json();
      setItems(Array.isArray(data) ? collapseDuplicateFixTimes(data) : []);
      setExportRange({ deviceId: deviceIds[0], from, to });
    } finally {
      setLoading(false);
    }
  }, []);

  const displayValue = (position, key) => {
    switch (key) {
      case 'deviceName':
        return devices[position.deviceId]?.name || String(position.deviceId);
      case 'fixTime':
        /*
         * زمان موقعیت، ساعت خود دستگاه است (ساعت دیواری تهران ذخیره‌شده)
         * و بدون آفست اضافی نمایش داده می‌شود.
         */
        return position.fixTime ? formatDeviceTime(position.fixTime, 'seconds') : '—';
      case 'serverTime':
        return position.serverTime ? formatTime(position.serverTime, 'seconds') : '—';
      case 'latitude':
      case 'longitude':
        return position[key] != null ? formatCoordinate(key, position[key], coordinateFormat) : '—';
      case 'speed':
        return position.speed != null ? formatSpeed(position.speed, speedUnit, t) : '—';
      case 'ignition': {
        const ignition = getIgnitionState(position);
        return ignition !== null ? formatBoolean(ignition, t) : '—';
      }
      case 'distance':
      case 'totalDistance':
        return position.attributes?.[key] != null
          ? formatDistance(position.attributes[key], distanceUnit, t)
          : '—';
      case 'course':
        return position.course != null ? `${formatNumber(position.course, 0)}°` : '—';
      case 'altitude':
        return position.altitude != null ? formatAltitude(position.altitude, altitudeUnit, t) : '—';
      case 'gsm':
      case 'gprs': {
        const attribute = getAttributeEntry(position, attributeAliases[key]);
        return attribute
          ? key === 'gsm'
            ? formatGsmSignal(attribute.value)
            : String(attribute.value)
          : '—';
      }
      case 'batteryLevel': {
        const batteryLevel = getBatteryLevel(position);
        return batteryLevel !== null ? formatPercentage(batteryLevel) : '—';
      }
      default:
        return '—';
    }
  };

  const onExport = useCatch(async () => {
    if (!items.length) {
      return;
    }
    const rows = items.map((position, index) => {
      const row = { [t('sharedRowNumber')]: index + 1 };
      columns.forEach(([key, label]) => {
        row[t(label)] = displayValue(position, key);
      });
      return row;
    });
    const title = t('reportDeviceData');
    const selectedDevice = exportRange?.deviceId != null ? devices[exportRange.deviceId] : null;
    const deviceName = sanitizeFilenamePart(
      selectedDevice?.name || displayValue(items[0], 'deviceName'),
    );
    const fromDate = formatFilenameDate(exportRange?.from);
    const toDate = formatFilenameDate(exportRange?.to);
    const fileName = `${deviceName || 'device'} - ${fromDate} - ${toDate}.xlsx`;
    await exportExcel(title, fileName, new Map([[title, rows]]), theme);
  });

  const renderCell = (position, key) => {
    if (key === 'ignition') {
      const ignition = getIgnitionState(position);
      if (ignition === null) {
        return (
          <Tooltip
            arrow
            title="وضعیت سوئیچ در این بسته موقعیت ارسال نشده است؛ خط تیره به معنی خاموش بودن نیست."
          >
            <span style={{ color: theme.palette.text.disabled, cursor: 'help' }}>—</span>
          </Tooltip>
        );
      }
      return (
        <Tooltip arrow title={formatBoolean(ignition, t)}>
          <span style={{ display: 'inline-flex', alignItems: 'center', verticalAlign: 'middle' }}>
            {ignition ? (
              <CheckIcon sx={{ color: 'success.main', fontSize: 21 }} />
            ) : (
              <CloseIcon sx={{ color: 'error.main', fontSize: 21 }} />
            )}
          </span>
        </Tooltip>
      );
    }
    if (key === 'batteryLevel' && getBatteryLevel(position) === null) {
      return (
        <Tooltip arrow title={getBatteryMissingTitle(position)}>
          <span style={{ color: theme.palette.text.disabled, cursor: 'help' }}>—</span>
        </Tooltip>
      );
    }
    return displayValue(position, key);
  };

  return (
    <PageLayout
      menu={<ReportsMenu />}
      breadcrumbs={['reportTitle', 'reportPerformance', 'reportDeviceData']}
    >
      <div className={classes.header}>
        <ReportFilter
          onShow={onShow}
          deviceType="single"
          loading={loading}
          trailingAction={
            <ReportExportButton onClick={onExport} disabled={!items.length || loading} />
          }
        />
      </div>
      <TableContainer sx={{ overflow: 'visible' }}>
        <Table size="small" stickyHeader>
          <TableHead>
            <TableRow>
              <RowNumberHeaderCell />
              {columns.map(([key, label]) => (
                <TableCell key={key} sx={{ whiteSpace: 'nowrap' }}>
                  {t(label)}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {!loading ? (
              pagination.pageItems.map((position, index) => (
                <TableRow key={position.id || `${position.deviceId}-${position.fixTime}-${index}`}>
                  <RowNumberCell value={pagination.rowNumber(index)} />
                  {columns.map(([key]) => (
                    <TableCell
                      key={key}
                      sx={{
                        whiteSpace: 'nowrap',
                        textAlign: key === 'ignition' ? 'center' : undefined,
                      }}
                    >
                      {renderCell(position, key)}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableShimmer columns={columns.length + 1} />
            )}
          </TableBody>
          <TablePaginationBar
            page={pagination.page}
            totalPages={pagination.totalPages}
            pageSize={pagination.pageSize}
            total={pagination.total}
            onPageChange={pagination.setPage}
            onPageSizeChange={pagination.setPageSize}
            colSpan={columns.length + 1}
            disabled={loading}
          />
        </Table>
      </TableContainer>
    </PageLayout>
  );
};

export default DeviceDataReportPage;

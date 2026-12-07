import { useState } from 'react';
import { useSelector } from 'react-redux';
import { useTheme } from '@mui/material/styles';
import {
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
} from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import FileDownloadIcon from '@mui/icons-material/FileDownload';
import CloseIcon from '@mui/icons-material/Close';
import ReportFilter from './components/ReportFilter';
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
  gsm: ['gsmSignal', 'gsmRssi', 'gsmLevel', 'rssi'],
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
    const trueValues = [
      'true', '1', 'on', 'yes', 'y', 'بلی', 'بله', 'روشن', 'active', 'enabled',
    ];
    const falseValues = [
      'false', '0', 'off', 'no', 'n', 'خیر', 'خاموش', 'inactive', 'disabled',
    ];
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
  if (voltage !== null && voltage !== undefined && voltage !== '') {
    return `در این بسته درصد شارژ ارسال نشده و فقط ولتاژ باتری (${voltage} ولت) موجود است؛ ولتاژ با درصد شارژ یکسان نیست.`;
  }
  return 'در این بسته اطلاعات درصد شارژ باتری GPS دریافت نشده است؛ خط تیره به معنی صفر درصد نیست.';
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
  const pagination = useTablePagination(items, { storageKey: 'deviceDataReportPageSize' });

  const onShow = useCatchCallback(async ({ deviceIds, from, to }) => {
    if (!deviceIds.length) {
      setItems([]);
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
      setItems(Array.isArray(data) ? data : []);
    } finally {
      setLoading(false);
    }
  }, []);

  const displayValue = (position, key) => {
    switch (key) {
      case 'deviceName':
        return devices[position.deviceId]?.name || String(position.deviceId);
      case 'fixTime':
      case 'serverTime':
        return position[key] ? formatTime(position[key], 'seconds') : '—';
      case 'latitude':
      case 'longitude':
        return position[key] != null
          ? formatCoordinate(key, position[key], coordinateFormat)
          : '—';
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
        return position.altitude != null
          ? formatAltitude(position.altitude, altitudeUnit, t)
          : '—';
      case 'gsm':
      case 'gprs': {
        const attribute = getAttributeEntry(position, attributeAliases[key]);
        return attribute ? String(attribute.value) : '—';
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
    await exportExcel(title, 'device-data.xlsx', new Map([[title, rows]]), theme);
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
            <Button
              variant="contained"
              color="primary"
              size="small"
              startIcon={<FileDownloadIcon />}
              onClick={onExport}
              disabled={!items.length || loading}
              sx={{ whiteSpace: 'nowrap', minHeight: 40 }}
            >
              {t('reportExport')} (Excel)
            </Button>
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

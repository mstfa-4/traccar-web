import { useState } from 'react';
import { useSelector } from 'react-redux';
import { useTheme } from '@mui/material/styles';
import { Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from '@mui/material';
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
  batteryLevel: ['batteryLevel', 'gpsBatteryLevel', 'batteryPercent'],
};

const getAttributeKey = (position, key) => {
  const names = attributeAliases[key] || [key];
  return names.find((name) => position.attributes?.[name] != null);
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
    const attributeKey = getAttributeKey(position, key);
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
      case 'ignition':
        return position.attributes?.ignition != null
          ? formatBoolean(position.attributes.ignition, t)
          : '—';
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
      case 'gprs':
        return attributeKey ? String(position.attributes[attributeKey]) : '—';
      case 'batteryLevel':
        return attributeKey && position.attributes[attributeKey] != null
          ? formatPercentage(position.attributes[attributeKey])
          : '—';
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

  const renderCell = (position, key) => displayValue(position, key);

  return (
    <PageLayout menu={<ReportsMenu />} breadcrumbs={['reportTitle', 'reportPerformance', 'reportDeviceData']}>
      <div className={classes.header}>
        <ReportFilter
          onShow={onShow}
          onExport={onExport}
          deviceType="single"
          loading={loading}
          formats={['xlsx']}
        />
      </div>
      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow>
              <RowNumberHeaderCell />
              {columns.map(([key, label]) => (
                <TableCell key={key} sx={{ whiteSpace: 'nowrap' }}>{t(label)}</TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {!loading ? (
              pagination.pageItems.map((position, index) => (
                <TableRow key={position.id || `${position.deviceId}-${position.fixTime}-${index}`}>
                  <RowNumberCell value={pagination.rowNumber(index)} />
                  {columns.map(([key]) => (
                    <TableCell key={key} sx={{ whiteSpace: 'nowrap' }}>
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

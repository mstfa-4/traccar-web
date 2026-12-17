import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from '@mui/material';
import GpsFixedIcon from '@mui/icons-material/GpsFixed';
import LocationSearchingIcon from '@mui/icons-material/LocationSearching';
import { useSelector } from 'react-redux';
import { useTheme } from '@mui/material/styles';
import { formatAddress, formatDeviceTime, formatEventTime } from '../common/util/formatter';
import ReportFilter, { updateReportParams } from './components/ReportFilter';
import ReportExportButton from './components/ReportExportButton';
import { prefixString, unprefixString } from '../common/util/stringUtils';
import { useTranslation, useTranslationKeys } from '../common/components/LocalizationProvider';
import PageLayout from '../common/components/PageLayout';
import ReportsMenu from './components/ReportsMenu';
import ResizeHandle from './components/ResizeHandle';
import { useCatch, useCatchCallback, useAsyncTask } from '../reactHelper';
import useReportStyles from './common/useReportStyles';
import TableShimmer from '../common/components/TableShimmer';
import { useAttributePreference, usePreference } from '../common/util/preferences';
import MapView from '../map/core/MapView';
import MapGeofence from '../map/MapGeofence';
import MapMarkers from '../map/MapMarkers';
import MapCamera from '../map/MapCamera';
import scheduleReport from './common/scheduleReport';
import MapScale from '../map/MapScale';
import SelectField from '../common/components/SelectField';
import fetchOrThrow from '../common/util/fetchOrThrow';
import exportExcel from '../common/util/exportExcel';
import AddressValue from '../common/components/AddressValue';
import {
  useTablePagination,
  RowNumberHeaderCell,
  RowNumberCell,
  TablePaginationBar,
} from '../common/components/TablePagination';
import formatEventData from './common/formatEventData';
import { eventIconKey } from '../map/core/preloadImages';
import { deviceEquality } from '../common/util/deviceEquality';

const columnsArray = [
  ['eventTime', 'positionFixTime'],
  ['type', 'sharedType'],
  ['geofenceId', 'sharedGeofence'],
  ['maintenanceId', 'sharedMaintenance'],
  ['address', 'positionAddress'],
  ['attributes', 'commandData'],
];
const columnsMap = new Map(columnsArray);

const EventReportPage = () => {
  const navigate = useNavigate();
  const { classes } = useReportStyles();
  const t = useTranslation();
  const theme = useTheme();

  const [searchParams, setSearchParams] = useSearchParams();

  const devices = useSelector(
    (state) => state.devices.items,
    deviceEquality(['id', 'name', 'uniqueId']),
  );
  const geofences = useSelector((state) => state.geofences.items);
  const maintenances = useSelector((state) => state.maintenances.items);

  const speedUnit = useAttributePreference('speedUnit');
  const coordinateFormat = usePreference('coordinateFormat');

  const [allEventTypes, setAllEventTypes] = useState([{ id: 'allEvents', label: 'eventAll' }]);

  const alarms = useTranslationKeys((it) => it.startsWith('alarm')).map((it) => ({
    key: unprefixString('alarm', it),
    name: t(it),
  }));

  /*
   * ستون‌ها همیشه شامل همه‌ی موارد و گزینه‌های موجود هستند؛ فیلد انتخاب ستون‌ها
   * مخفی می‌ماند و جدول و خروجی اکسل همیشه با تمام ستون‌ها ساخته می‌شوند.
   */
  const columns = columnsArray.map(([key]) => key);
  const eventTypes = useMemo(() => searchParams.getAll('eventType'), [searchParams]);
  const alarmTypes = useMemo(() => searchParams.getAll('alarmType'), [searchParams]);
  const [items, setItems] = useState([]);
  const [positions, setPositions] = useState({});
  const [loading, setLoading] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [position, setPosition] = useState(null);

  const pagination = useTablePagination(items);

  useEffect(() => {
    if (!eventTypes.length) {
      updateReportParams(searchParams, setSearchParams, 'eventType', ['allEvents']);
    }
  }, [searchParams, setSearchParams, eventTypes]);

  useEffect(() => {
    if (selectedItem?.positionId) {
      setPosition(positions[selectedItem.positionId] || null);
    } else {
      setPosition(null);
    }
  }, [selectedItem, positions]);

  useAsyncTask(async ({ signal }) => {
    const response = await fetchOrThrow('api/notifications/types', { signal });
    const types = await response.json();
    setAllEventTypes((previous) => [
      ...previous,
      ...types.map((it) => ({ id: it.type, label: prefixString('event', it.type) })),
    ]);
  }, []);

  const onShow = useCatchCallback(
    async ({ deviceIds, groupIds, from, to }) => {
      const query = new URLSearchParams({ from, to });
      deviceIds.forEach((deviceId) => query.append('deviceId', deviceId));
      groupIds.forEach((groupId) => query.append('groupId', groupId));
      eventTypes.forEach((it) => query.append('type', it));
      if (eventTypes[0] !== 'allEvents' && eventTypes.includes('alarm')) {
        alarmTypes.forEach((it) => query.append('alarm', it));
      }
      setSelectedItem(null);
      setPosition(null);
      setLoading(true);
      try {
        const response = await fetchOrThrow(`api/reports/events?${query.toString()}`, {
          headers: { Accept: 'application/json' },
        });
        const events = await response.json();
        setItems(events);
        const positionIds = Array.from(
          new Set(events.map((event) => event.positionId).filter((id) => id)),
        );
        const positionsMap = {};
        if (positionIds.length > 0) {
          const positionsQuery = new URLSearchParams({ reportType: 'events' });
          positionIds.slice(0, 128).forEach((id) => positionsQuery.append('id', id));
          const positionsResponse = await fetchOrThrow(
            `api/positions?${positionsQuery.toString()}`,
          );
          const positionsArray = await positionsResponse.json();
          positionsArray.forEach((p) => (positionsMap[p.id] = p));
        }
        setPositions(positionsMap);
      } finally {
        setLoading(false);
      }
    },
    [eventTypes, alarmTypes],
  );

  const onExport = useCatch(async () => {
    const sheets = new Map();
    items.forEach((item) => {
      const deviceName = devices[item.deviceId]?.name || item.deviceId;
      if (!sheets.has(deviceName)) {
        sheets.set(deviceName, []);
      }
      const row = {};
      columns.forEach((key) => {
        const header = t(columnsMap.get(key));
        if (key === 'attributes' && item.type === 'media') {
          row[header] = item.attributes.file;
        } else if (key === 'address') {
          const position = positions[item.positionId];
          row[header] = position ? formatAddress(position, coordinateFormat) : '';
        } else {
          row[header] = formatValue(item, key);
        }
      });
      sheets.get(deviceName).push(row);
    });
    await exportExcel(t('reportEvents'), 'events.xlsx', sheets, theme);
  });

  const onSchedule = useCatch(async (deviceIds, groupIds, report) => {
    report.type = 'events';
    if (eventTypes[0] !== 'allEvents') {
      report.attributes.types = eventTypes.join(',');
    }
    await scheduleReport(deviceIds, groupIds, report);
    navigate('/reports/scheduled');
  });

  const formatValue = (item, key) => {
    const value = item[key];
    switch (key) {
      case 'deviceId':
        return devices[value]?.name || value;
      case 'eventTime':
        /*
         * رخدادهای مبتنی بر موقعیت (با positionId) از ساعت دستگاه و
         * رخدادهای سروری از ساعت سرور ساخته می‌شوند.
         */
        return formatEventTime(item, 'seconds');
      case 'type':
        return t(prefixString('event', value));
      case 'geofenceId':
        if (value > 0) {
          const geofence = geofences[value];
          return geofence && geofence.name;
        }
        return null;
      case 'maintenanceId':
        if (value > 0) {
          const maintenance = maintenances[value];
          return maintenance && maintenance.name;
        }
        return null;
      case 'address': {
        const position = positions[item.positionId];
        if (position) {
          return (
            <AddressValue
              latitude={position.latitude}
              longitude={position.longitude}
              originalAddress={position.address}
            />
          );
        }
        return '';
      }
      case 'attributes':
        return formatEventData(item, {
          deviceUniqueId: devices[item.deviceId]?.uniqueId,
          speedUnit,
          t,
        });
      default:
        return value;
    }
  };

  return (
    <PageLayout menu={<ReportsMenu />} breadcrumbs={['reportTitle', 'reportEvents']}>
      <div className={classes.container}>
        {selectedItem && (
          <>
            <div className={classes.containerMap}>
              <MapView>
                <MapGeofence />
                {position && selectedItem && (
                  <MapMarkers
                    markers={[
                      {
                        latitude: position.latitude,
                        longitude: position.longitude,
                        image: eventIconKey(selectedItem.type),
                        title: formatDeviceTime(position.fixTime, 'seconds'),
                      },
                    ]}
                    showTitles
                  />
                )}
              </MapView>
              <MapScale />
              {position && (
                <MapCamera latitude={position.latitude} longitude={position.longitude} />
              )}
            </div>
            <ResizeHandle />
          </>
        )}
        <div className={classes.containerMain}>
          <div className={classes.header}>
            <ReportFilter
              onShow={onShow}
              onSchedule={onSchedule}
              deviceType="multiple"
              loading={loading}
              trailingAction={
                <ReportExportButton onClick={onExport} disabled={!items.length || loading} />
              }
            >
              <div className={classes.filterItem}>
                <SelectField
                  multiple
                  singleLine
                  data={allEventTypes}
                  value={eventTypes}
                  allValue="allEvents"
                  titleGetter={(it) => t(it.label)}
                  onChange={(e) =>
                    updateReportParams(searchParams, setSearchParams, 'eventType', e.target.value)
                  }
                  label={t('reportEventTypes')}
                  fullWidth
                />
              </div>
              {eventTypes[0] !== 'allEvents' && eventTypes.includes('alarm') && (
                <div className={classes.filterItem}>
                  <SelectField
                    multiple
                    singleLine
                    value={alarmTypes}
                    onChange={(e) =>
                      updateReportParams(searchParams, setSearchParams, 'alarmType', e.target.value)
                    }
                    data={alarms}
                    keyGetter={(it) => it.key}
                    label={t('sharedAlarms')}
                    fullWidth
                  />
                </div>
              )}
            </ReportFilter>
          </div>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <RowNumberHeaderCell />
                  <TableCell className={classes.columnAction} />
                  <TableCell>{t('sharedDevice')}</TableCell>
                  {columns.map((key) => (
                    <TableCell key={key}>{t(columnsMap.get(key))}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {!loading ? (
                  pagination.pageItems.map((item, index) => (
                    <TableRow key={item.id}>
                      <RowNumberCell value={pagination.rowNumber(index)} />
                      <TableCell className={classes.columnAction} padding="none">
                        {(item.positionId &&
                          (selectedItem === item ? (
                            <IconButton size="small" onClick={() => setSelectedItem(null)}>
                              <GpsFixedIcon fontSize="small" />
                            </IconButton>
                          ) : (
                            <IconButton size="small" onClick={() => setSelectedItem(item)}>
                              <LocationSearchingIcon fontSize="small" />
                            </IconButton>
                          ))) ||
                          ''}
                      </TableCell>
                      <TableCell>{devices[item.deviceId]?.name || item.deviceId}</TableCell>
                      {columns.map((key) => (
                        <TableCell key={key}>{formatValue(item, key)}</TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : (
                  <TableShimmer columns={columns.length + 3} />
                )}
              </TableBody>
              <TablePaginationBar
                page={pagination.page}
                totalPages={pagination.totalPages}
                pageSize={pagination.pageSize}
                total={pagination.total}
                onPageChange={pagination.setPage}
                onPageSizeChange={pagination.setPageSize}
                colSpan={columns.length + 3}
                disabled={loading}
              />
            </Table>
          </TableContainer>
        </div>
      </div>
    </PageLayout>
  );
};

export default EventReportPage;

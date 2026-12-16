import { useMemo, useState } from 'react';
import { useTheme } from '@mui/material/styles';
import { useSelector } from 'react-redux';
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
import ReportFilter from './components/ReportFilter';
import ReportExportButton from './components/ReportExportButton';
import { useTranslation } from '../common/components/LocalizationProvider';
import PageLayout from '../common/components/PageLayout';
import ReportsMenu from './components/ReportsMenu';
import ResizeHandle from './components/ResizeHandle';
import { useCatch, useCatchCallback } from '../reactHelper';
import MapView from '../map/core/MapView';
import useReportStyles from './common/useReportStyles';
import TableShimmer from '../common/components/TableShimmer';
import MapCamera from '../map/MapCamera';
import MapGeofence from '../map/MapGeofence';
import { formatEventTime } from '../common/util/formatter';
import { prefixString } from '../common/util/stringUtils';
import { useAttributePreference } from '../common/util/preferences';
import MapMarkers from '../map/MapMarkers';
import MapRouteCoordinates from '../map/MapRouteCoordinates';
import MapScale from '../map/MapScale';
import AddressValue from '../common/components/AddressValue';
import formatEventData from './common/formatEventData';
import { eventIconKey } from '../map/core/preloadImages';
import fetchOrThrow from '../common/util/fetchOrThrow';
import exportExcel from '../common/util/exportExcel';
import { deviceEquality } from '../common/util/deviceEquality';
import {
  useTablePagination,
  RowNumberHeaderCell,
  RowNumberCell,
  TablePaginationBar,
} from '../common/components/TablePagination';

const columnsArray = [
  ['eventTime', 'positionFixTime'],
  ['type', 'sharedType'],
  ['address', 'positionAddress'],
  ['attributes', 'commandData'],
];
const columnsMap = new Map(columnsArray);

const eventPosition = (item, event) =>
  (item.positions || []).find((p) => p.id === event.positionId);

const CombinedReportPage = () => {
  const { classes } = useReportStyles();
  const t = useTranslation();
  const theme = useTheme();

  const devices = useSelector(
    (state) => state.devices.items,
    deviceEquality(['id', 'name', 'uniqueId']),
  );
  const speedUnit = useAttributePreference('speedUnit');

  /*
   * ستون‌ها همیشه شامل همه‌ی موارد و گزینه‌های موجود هستند؛ فیلد انتخاب ستون‌ها
   * مخفی می‌ماند و جدول همیشه با تمام ستون‌ها نمایش داده می‌شود.
   */
  const columns = columnsArray.map(([key]) => key);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null);

  const allEvents = useMemo(
    () => items.flatMap((item) => (item.events || []).map((event) => ({ item, event }))),
    [items],
  );
  const pagination = useTablePagination(allEvents);

  const itemsCoordinates = useMemo(() => items.flatMap((item) => item.route || []), [items]);

  const selectedPosition = selected && eventPosition(selected.item, selected.event);

  const markers = items.flatMap((item) =>
    (item.events || [])
      .map((event) => ({ event, position: eventPosition(item, event) }))
      .filter(({ position }) => position != null)
      .map(({ event, position }) => ({
        latitude: position.latitude,
        longitude: position.longitude,
        image: eventIconKey(event.type),
      })),
  );

  const onShow = useCatchCallback(async ({ deviceIds, groupIds, from, to }) => {
    const query = new URLSearchParams({ from, to });
    deviceIds.forEach((deviceId) => query.append('deviceId', deviceId));
    groupIds.forEach((groupId) => query.append('groupId', groupId));
    setSelected(null);
    setLoading(true);
    try {
      const response = await fetchOrThrow(`api/reports/combined?${query.toString()}`);
      setItems(await response.json());
    } finally {
      setLoading(false);
    }
  }, []);

  const onExport = useCatch(async () => {
    const rows = allEvents.map(({ item, event }, index) => {
      const position = eventPosition(item, event);
      return {
        [t('sharedRowNumber')]: index + 1,
        [t('sharedDevice')]: devices[item.deviceId]?.name || item.deviceId,
        [t('positionFixTime')]: formatEventTime(event, 'seconds'),
        [t('sharedType')]: t(prefixString('event', event.type)),
        [t('positionAddress')]: position?.address || '',
        [t('commandData')]: formatEventData(event, {
          deviceUniqueId: devices[item.deviceId]?.uniqueId,
          speedUnit,
          t,
        }),
      };
    });
    if (!rows.length) return;
    const title = t('reportCombined');
    await exportExcel(title, 'combined.xlsx', new Map([[title, rows]]), theme);
  });

  const formatValue = (item, event, key) => {
    const value = event[key];
    switch (key) {
      case 'eventTime':
        /*
         * رخدادهای مبتنی بر موقعیت (با positionId) از ساعت دستگاه و
         * رخدادهای سروری از ساعت سرور ساخته می‌شوند.
         */
        return formatEventTime(event, 'seconds');
      case 'type':
        return t(prefixString('event', value));
      case 'address': {
        const position = eventPosition(item, event);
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
        return formatEventData(event, {
          deviceUniqueId: devices[item.deviceId]?.uniqueId,
          speedUnit,
          t,
        });
      default:
        return value;
    }
  };

  return (
    <PageLayout menu={<ReportsMenu />} breadcrumbs={['reportTitle', 'reportCombined']}>
      <div className={classes.container}>
        {Boolean(items.length) && (
          <>
            <div className={classes.containerMap}>
              <MapView>
                <MapGeofence />
                {items.map((item) => (
                  <MapRouteCoordinates
                    key={item.deviceId}
                    name={devices[item.deviceId]?.name || item.deviceId}
                    coordinates={item.route}
                    deviceId={item.deviceId}
                  />
                ))}
                <MapMarkers markers={markers} />
              </MapView>
              <MapScale />
              {selectedPosition ? (
                <MapCamera
                  latitude={selectedPosition.latitude}
                  longitude={selectedPosition.longitude}
                />
              ) : (
                <MapCamera coordinates={itemsCoordinates} />
              )}
            </div>
            <ResizeHandle />
          </>
        )}
        <div className={classes.containerMain}>
          <div className={classes.header}>
            <ReportFilter
              onShow={onShow}
              deviceType="multiple"
              loading={loading}
              trailingAction={
                <ReportExportButton onClick={onExport} disabled={!allEvents.length || loading} />
              }
            />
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
                  pagination.pageItems.map(({ item, event }, index) => (
                    <TableRow key={`${item.deviceId}_${event.id}`}>
                      <RowNumberCell value={pagination.rowNumber(index)} />
                      <TableCell className={classes.columnAction} padding="none">
                        {(event.positionId &&
                          (selected?.event === event ? (
                            <IconButton size="small" onClick={() => setSelected(null)}>
                              <GpsFixedIcon fontSize="small" />
                            </IconButton>
                          ) : (
                            <IconButton size="small" onClick={() => setSelected({ item, event })}>
                              <LocationSearchingIcon fontSize="small" />
                            </IconButton>
                          ))) ||
                          ''}
                      </TableCell>
                      <TableCell>{devices[item.deviceId]?.name ?? item.deviceId}</TableCell>
                      {columns.map((key) => (
                        <TableCell key={key}>{formatValue(item, event, key)}</TableCell>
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

export default CombinedReportPage;

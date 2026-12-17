import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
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
import { useTheme } from '@mui/material/styles';
import GpsFixedIcon from '@mui/icons-material/GpsFixed';
import LocationSearchingIcon from '@mui/icons-material/LocationSearching';
import ReportFilter, { updateReportParams } from './components/ReportFilter';
import ReportExportButton from './components/ReportExportButton';
import { useTranslation } from '../common/components/LocalizationProvider';
import PageLayout from '../common/components/PageLayout';
import ReportsMenu from './components/ReportsMenu';
import PositionValue from '../common/components/PositionValue';
import ResizeHandle from './components/ResizeHandle';
import usePositionAttributes from '../common/attributes/usePositionAttributes';
import { useCatch, useCatchCallback } from '../reactHelper';
import MapView from '../map/core/MapView';
import MapRoutePath from '../map/MapRoutePath';
import MapRoutePoints from '../map/MapRoutePoints';
import MapPositionMarkers from '../map/MapPositionMarkers';
import useReportStyles from './common/useReportStyles';
import TableShimmer from '../common/components/TableShimmer';
import MapCamera from '../map/MapCamera';
import MapGeofence from '../map/MapGeofence';
import scheduleReport from './common/scheduleReport';
import MapScale from '../map/MapScale';
import { useRestriction } from '../common/util/permissions';
import CollectionActions from '../settings/components/CollectionActions';
import fetchOrThrow from '../common/util/fetchOrThrow';
import exportExcel from '../common/util/exportExcel';
import { formatDeviceTime, formatTime } from '../common/util/formatter';
import { useSelector } from 'react-redux';
import SelectField from '../common/components/SelectField';
import {
  useTablePagination,
  RowNumberHeaderCell,
  RowNumberCell,
  TablePaginationBar,
} from '../common/components/TablePagination';

const PositionsReportPage = () => {
  const navigate = useNavigate();
  const { classes } = useReportStyles();
  const t = useTranslation();
  const theme = useTheme();
  const devices = useSelector((state) => state.devices.items);

  const [searchParams, setSearchParams] = useSearchParams();

  const positionAttributes = usePositionAttributes(t);

  const readonly = useRestriction('readonly');

  const [available, setAvailable] = useState([]);
  /*
   * ستون‌ها همیشه شامل همه‌ی موارد و گزینه‌های موجود هستند؛ فیلد انتخاب ستون‌ها
   * مخفی می‌ماند و جدول همیشه با تمام ستون‌های قابل نمایش نمایش داده می‌شود.
   */
  const columns = available.map(([key]) => key);
  const [items, setItems] = useState([]);
  const geofenceId = searchParams.has('geofenceId')
    ? parseInt(searchParams.get('geofenceId'))
    : null;
  const [loading, setLoading] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);

  const pagination = useTablePagination(items);

  const selectedRef = useRef();

  useEffect(() => {
    if (selectedRef.current) {
      selectedRef.current.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }, [selectedItem]);

  const onMapPointClick = useCallback(
    (positionId) => {
      setSelectedItem(items.find((it) => it.id === positionId));
    },
    [items, setSelectedItem],
  );

  const onShow = useCatchCallback(
    async ({ deviceIds, from, to }) => {
      const query = new URLSearchParams({ from, to, reportType: 'route' });
      if (geofenceId) {
        query.append('geofenceId', geofenceId);
      }
      deviceIds.forEach((deviceId) => query.append('deviceId', deviceId));
      setLoading(true);
      try {
        const response = await fetchOrThrow(`api/positions?${query.toString()}`, {
          headers: { Accept: 'application/json' },
        });
        const data = await response.json();
        const keySet = new Set();
        const keyList = [];
        data.forEach((position) => {
          Object.keys(position).forEach((it) => keySet.add(it));
          Object.keys(position.attributes).forEach((it) => keySet.add(it));
        });
        ['id', 'deviceId', 'outdated', 'network', 'attributes'].forEach((key) =>
          keySet.delete(key),
        );
        Object.keys(positionAttributes).forEach((key) => {
          if (keySet.has(key)) {
            keyList.push(key);
            keySet.delete(key);
          }
        });
        setAvailable(
          [...keyList, ...keySet].map((key) => [key, positionAttributes[key]?.name || key]),
        );
        setItems(data);
        setSelectedItem(null);
      } finally {
        setLoading(false);
      }
    },
    [geofenceId, positionAttributes],
  );

  const onExport = useCatch(async () => {
    const rows = items.map((item, index) => {
      const row = {
        [t('sharedRowNumber')]: index + 1,
        [t('sharedDevice')]: devices[item.deviceId]?.name || item.deviceId,
      };
      columns.forEach((key) => {
        const value = item[key] ?? item.attributes?.[key];
        /*
         * زمان‌های دستگاه (fixTime / deviceTime) ساعت دیواری تهران ذخیره‌شده
         * هستند و بدون آفست اضافی نمایش داده می‌شوند؛ serverTime ساعت واقعی
         * سرور است و با تبدیل تهران نمایش داده می‌شود.
         */
        row[positionAttributes[key]?.name || key] =
          value == null
            ? ''
            : /time/i.test(key) && value
              ? key === 'serverTime'
                ? formatTime(value, 'seconds')
                : formatDeviceTime(value, 'seconds')
              : value;
      });
      return row;
    });
    if (rows.length) {
      const title = t('reportPositions');
      await exportExcel(title, 'route.xlsx', new Map([[title, rows]]), theme);
    }
  });

  const onSchedule = useCatch(async (deviceIds, groupIds, report) => {
    report.type = 'route';
    await scheduleReport(deviceIds, groupIds, report);
    navigate('/reports/scheduled');
  });

  return (
    <PageLayout menu={<ReportsMenu />} breadcrumbs={['reportTitle', 'reportPositions']}>
      <div className={classes.container}>
        {selectedItem && (
          <>
            <div className={classes.containerMap}>
              <MapView>
                <MapGeofence />
                {[...new Set(items.map((it) => it.deviceId))].map((deviceId) => {
                  const positions = items.filter((position) => position.deviceId === deviceId);
                  return (
                    <Fragment key={deviceId}>
                      <MapRoutePath positions={positions} />
                      <MapRoutePoints positions={positions} onClick={onMapPointClick} />
                    </Fragment>
                  );
                })}
                <MapPositionMarkers positions={[selectedItem]} titleField="fixTime" />
              </MapView>
              <MapScale />
              <MapCamera positions={items} />
            </div>
            <ResizeHandle />
          </>
        )}
        <div className={classes.containerMain}>
          <div className={classes.header}>
            <ReportFilter
              onShow={onShow}
              onSchedule={onSchedule}
              deviceType="single"
              loading={loading}
              trailingAction={
                <ReportExportButton onClick={onExport} disabled={!items.length || loading} />
              }
            >
              <div className={classes.filterItem}>
                <SelectField
                  value={geofenceId}
                  onChange={(e) => {
                    const values = e.target.value ? [e.target.value] : [];
                    updateReportParams(searchParams, setSearchParams, 'geofenceId', values);
                  }}
                  endpoint="api/geofences"
                  label={t('sharedGeofence')}
                  fullWidth
                />
              </div>
            </ReportFilter>
          </div>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <RowNumberHeaderCell />
                  <TableCell className={classes.columnAction} />
                  {columns.map((key) => (
                    <TableCell key={key}>{positionAttributes[key]?.name || key}</TableCell>
                  ))}
                  <TableCell className={classes.columnAction} />
                </TableRow>
              </TableHead>
              <TableBody>
                {!loading ? (
                  pagination.pageItems.map((item, index) => (
                    <TableRow key={item.id}>
                      <RowNumberCell value={pagination.rowNumber(index)} />
                      <TableCell className={classes.columnAction} padding="none">
                        {selectedItem === item ? (
                          <IconButton
                            size="small"
                            onClick={() => setSelectedItem(null)}
                            ref={selectedRef}
                          >
                            <GpsFixedIcon fontSize="small" />
                          </IconButton>
                        ) : (
                          <IconButton size="small" onClick={() => setSelectedItem(item)}>
                            <LocationSearchingIcon fontSize="small" />
                          </IconButton>
                        )}
                      </TableCell>
                      {columns.map((key) => (
                        <TableCell key={key}>
                          <PositionValue
                            position={item}
                            property={Object.prototype.hasOwnProperty.call(item, key) ? key : null}
                            attribute={Object.prototype.hasOwnProperty.call(item, key) ? null : key}
                          />
                        </TableCell>
                      ))}
                      <TableCell className={classes.actionCellPadding}>
                        <CollectionActions
                          itemId={item.id}
                          endpoint="positions"
                          readonly={readonly}
                          onReload={() => {
                            setItems(items.filter((position) => position.id !== item.id));
                          }}
                        />
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableShimmer columns={columns.length + 2} startAction />
                )}
              </TableBody>
              <TablePaginationBar
                page={pagination.page}
                totalPages={pagination.totalPages}
                pageSize={pagination.pageSize}
                total={pagination.total}
                onPageChange={pagination.setPage}
                onPageSizeChange={pagination.setPageSize}
                colSpan={columns.length + 2}
                disabled={loading}
              />
            </Table>
          </TableContainer>
        </div>
      </div>
    </PageLayout>
  );
};

export default PositionsReportPage;

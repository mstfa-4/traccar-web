import { useCallback, useReducer, useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { makeStyles } from 'tss-react/mui';
import {
  Button,
  FormControlLabel,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableFooter,
  TableHead,
  TableRow,
  Tooltip,
} from '@mui/material';
import LinkIcon from '@mui/icons-material/Link';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import { useTheme } from '@mui/material/styles';
import { useAsyncTask } from '../reactHelper';
import { useTranslation } from '../common/components/LocalizationProvider';
import PageLayout from '../common/components/PageLayout';
import SettingsMenu from './components/SettingsMenu';
import AddFab from './components/AddFab';
import DeviceImportDialog from './components/DeviceImportDialog';
import BaseFab from '../common/components/BaseFab';
import CollectionActions from './components/CollectionActions';
import TableShimmer from '../common/components/TableShimmer';
import SearchHeader from './components/SearchHeader';
import {
  useTablePagination,
  RowNumberHeaderCell,
  RowNumberCell,
  PaginationFooterRow,
} from '../common/components/TablePagination';
import { formatAddress, formatStatus, formatTime } from '../common/util/formatter';
import { useDeviceReadonly, useManager, useRestriction } from '../common/util/permissions';
import { usePreference } from '../common/util/preferences';
import useSettingsStyles from './common/useSettingsStyles';
import DeviceUsersValue from './components/DeviceUsersValue';
import usePersistedState from '../common/util/usePersistedState';
import fetchOrThrow from '../common/util/fetchOrThrow';
import AddressValue from '../common/components/AddressValue';
import exportExcel from '../common/util/exportExcel';

/*
 * دکمه شناور درون‌ریزی اکسل کمی بالاتر از دکمه شناور «افزودن دستگاه» قرار
 * می‌گیرد تا هر دو دکمه بدون هم‌پوشانی در همان گوشه دیده شوند.
 */
const useLocalStyles = makeStyles()((theme) => ({
  importFab: {
    bottom: `calc(${theme.spacing(2)} + 64px)`,
    [theme.breakpoints.down('md')]: {
      bottom: `calc(${theme.dimensions.bottomBarHeight}px + ${theme.spacing(2)} + 64px)`,
    },
  },
}));

const DevicesPage = () => {
  const { classes: settingsClasses } = useSettingsStyles();
  const { classes } = useLocalStyles();
  const theme = useTheme();
  const navigate = useNavigate();
  const t = useTranslation();

  const groups = useSelector((state) => state.groups.items);

  const manager = useManager();
  const deviceReadonly = useDeviceReadonly();
  const readonly = useRestriction('readonly');
  const coordinateFormat = usePreference('coordinateFormat');

  const positions = useSelector((state) => state.session.positions);

  const [reloadKey, reload] = useReducer((k) => k + 1, 0);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [showAll, setShowAll] = usePersistedState('showAllDevices', false);
  /*
   * دکمه شناور درون‌ریزی گروهی دستگاه‌ها از فایل اکسل (requirement #3):
   * علاوه بر افزودن تکی، مودال «درون‌ریزی از اکسل» با ترتیب ستون‌های
   * نام خودرو، کدینگ، IMEI، گروه، تلفن، مدل و تماس ارائه می‌شود.
   */
  const [importOpen, setImportOpen] = useState(false);

  // All matching records are loaded once and paginated on the client
  // (requirement #2: numbered pages + per-page selector, default 10).
  const pagination = useTablePagination(items);

  const loadItems = useCallback(
    async (signal) => {
      const query = new URLSearchParams({ all: showAll });
      if (searchKeyword) {
        query.append('keyword', searchKeyword);
      }
      const response = await fetchOrThrow(`api/devices?${query.toString()}`, { signal });
      setItems(await response.json());
    },
    [searchKeyword, showAll],
  );

  useAsyncTask(
    async ({ signal }) => {
      void reloadKey;
      setLoading(true);
      try {
        await loadItems(signal);
      } finally {
        setLoading(false);
      }
    },
    [reloadKey, loadItems],
  );

  const handleExport = async () => {
    const data = items.map((item) => ({
      [t('sharedName')]: item.name,
      [t('deviceIdentifier')]: item.uniqueId,
      [t('groupParent')]: item.groupId ? groups[item.groupId]?.name : null,
      [t('sharedPhone')]: item.phone,
      [t('deviceModel')]: item.model,
      [t('deviceContact')]: item.contact,
      [t('userExpirationTime')]: formatTime(item.expirationTime, 'date'),
      [t('deviceStatus')]: formatStatus(item.status, t),
      [t('deviceLastUpdate')]: formatTime(item.lastUpdate, 'minutes'),
      [t('positionAddress')]: positions[item.id]
        ? formatAddress(positions[item.id], coordinateFormat)
        : '',
    }));
    const sheets = new Map();
    sheets.set(t('deviceTitle'), data);
    await exportExcel(t('deviceTitle'), 'devices.xlsx', sheets, theme);
  };

  const actionConnections = {
    key: 'connections',
    title: t('sharedConnections'),
    icon: <LinkIcon fontSize="small" />,
    handler: (deviceId) => navigate(`/settings/device/${deviceId}/connections`),
  };

  const columnCount = manager ? 10 : 9;

  return (
    <PageLayout menu={<SettingsMenu />} breadcrumbs={['settingsTitle', 'deviceTitle']}>
      <SearchHeader keyword={searchKeyword} setKeyword={setSearchKeyword} />
      <TableContainer className={settingsClasses.table}>
        <Table>
          <TableHead>
            <TableRow>
              <RowNumberHeaderCell />
              <TableCell>{t('sharedName')}</TableCell>
              <TableCell>{t('deviceIdentifier')}</TableCell>
              <TableCell>{t('groupParent')}</TableCell>
              <TableCell>{t('sharedPhone')}</TableCell>
              <TableCell>{t('deviceModel')}</TableCell>
              <TableCell>{t('deviceContact')}</TableCell>
              <TableCell>{t('userExpirationTime')}</TableCell>
              <TableCell>{t('positionAddress')}</TableCell>
              {manager && <TableCell>{t('settingsUsers')}</TableCell>}
              <TableCell className={settingsClasses.columnAction} />
            </TableRow>
          </TableHead>
          <TableBody>
            {loading ? (
              <TableShimmer columns={columnCount} endAction />
            ) : (
              pagination.pageItems.map((item, index) => (
                <TableRow key={item.id}>
                  <RowNumberCell value={pagination.rowNumber(index)} />
                  <TableCell>{item.name}</TableCell>
                  <TableCell>{item.uniqueId}</TableCell>
                  <TableCell>{item.groupId ? groups[item.groupId]?.name : null}</TableCell>
                  <TableCell>{item.phone}</TableCell>
                  <TableCell>{item.model}</TableCell>
                  <TableCell>{item.contact}</TableCell>
                  <TableCell>{formatTime(item.expirationTime, 'date')}</TableCell>
                  <TableCell>
                    {positions[item.id] && (
                      <AddressValue
                        latitude={positions[item.id].latitude}
                        longitude={positions[item.id].longitude}
                        originalAddress={positions[item.id]?.address}
                      />
                    )}
                  </TableCell>
                  {manager && (
                    <TableCell>
                      <DeviceUsersValue deviceId={item.id} />
                    </TableCell>
                  )}
                  <TableCell className={settingsClasses.columnAction} padding="none">
                    <CollectionActions
                      itemId={item.id}
                      editPath="/settings/device"
                      endpoint="devices"
                      onReload={reload}
                      customActions={[actionConnections]}
                      readonly={deviceReadonly}
                    />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
          <TableFooter>
            <PaginationFooterRow
              page={pagination.page}
              totalPages={pagination.totalPages}
              pageSize={pagination.pageSize}
              total={pagination.total}
              onPageChange={pagination.setPage}
              onPageSizeChange={pagination.setPageSize}
              colSpan={columnCount}
              disabled={loading}
            />
            <TableRow>
              <TableCell>
                <Button onClick={handleExport} variant="text" disabled={!items.length}>
                  {t('reportExport')}
                </Button>
              </TableCell>
              <TableCell colSpan={columnCount - 1} align="right">
                <FormControlLabel
                  control={
                    <Switch
                      checked={showAll}
                      onChange={(e) => setShowAll(e.target.checked)}
                      size="small"
                    />
                  }
                  label={t('notificationAlways')}
                  labelPlacement="start"
                  disabled={!manager}
                />
              </TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </TableContainer>
      <AddFab permission="device.create" editPath="/settings/device" />
      {!readonly && (
        <BaseFab
          color="secondary"
          className={classes.importFab}
          onClick={() => setImportOpen(true)}
        >
          <Tooltip title={t('deviceImportTitle')}>
            <UploadFileIcon />
          </Tooltip>
        </BaseFab>
      )}
      <DeviceImportDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onReload={reload}
      />
    </PageLayout>
  );
};

export default DevicesPage;

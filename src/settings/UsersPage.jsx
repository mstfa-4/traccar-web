import { useCallback, useReducer, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FormControlLabel,
  IconButton,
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
import LoginIcon from '@mui/icons-material/Login';
import LinkIcon from '@mui/icons-material/Link';
import LockIcon from '@mui/icons-material/Lock';
import LockOpenIcon from '@mui/icons-material/LockOpen';
import { useCatch, useAsyncTask } from '../reactHelper';
import { formatBoolean, formatTime } from '../common/util/formatter';
import { useTranslation } from '../common/components/LocalizationProvider';
import PageLayout from '../common/components/PageLayout';
import SettingsMenu from './components/SettingsMenu';
import AddFab from './components/AddFab';
import CollectionActions from './components/CollectionActions';
import TableShimmer from '../common/components/TableShimmer';
import {
  useTablePagination,
  RowNumberHeaderCell,
  RowNumberCell,
  PaginationFooterRow,
} from '../common/components/TablePagination';
import { useAdministrator, useManager } from '../common/util/permissions';
import SearchHeader from './components/SearchHeader';
import useSettingsStyles from './common/useSettingsStyles';
import fetchOrThrow from '../common/util/fetchOrThrow';
import UserDevicesValue from './components/UserDevicesValue';

const UsersPage = () => {
  const { classes } = useSettingsStyles();
  const navigate = useNavigate();
  const t = useTranslation();

  const manager = useManager();
  const admin = useAdministrator();

  const [reloadKey, reload] = useReducer((k) => k + 1, 0);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [temporary, setTemporary] = useState(false);

  const handleLogin = useCatch(async (userId) => {
    await fetchOrThrow(`api/session/${userId}`);
    window.location.replace(document.baseURI);
  });

  const handleUnblock = useCatch(async (userId) => {
    await fetchOrThrow(`api/users/unblock/${userId}`, { method: 'POST' });
    reload();
  });

  const actionLogin = {
    key: 'login',
    title: t('loginLogin'),
    icon: <LoginIcon fontSize="small" />,
    handler: handleLogin,
  };

  const actionConnections = {
    key: 'connections',
    title: t('sharedConnections'),
    icon: <LinkIcon fontSize="small" />,
    handler: (userId) => navigate(`/settings/user/${userId}/connections`),
  };

  const loadItems = useCallback(async (signal) => {
    const query = new URLSearchParams({ excludeAttributes: true });
    const response = await fetchOrThrow(`api/users?${query.toString()}`, { signal });
    setItems(await response.json());
  }, []);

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

  const filteredItems = items.filter((u) => temporary || !u.temporary);
  const pagination = useTablePagination(filteredItems);

  return (
    <PageLayout menu={<SettingsMenu />} breadcrumbs={['settingsTitle', 'settingsUsers']}>
      <SearchHeader keyword={searchKeyword} setKeyword={setSearchKeyword} />
      <TableContainer className={classes.table}>
        <Table>
          <TableHead>
            <TableRow>
              <RowNumberHeaderCell />
              <TableCell>{t('sharedName')}</TableCell>
              <TableCell>{t('userEmail')}</TableCell>
              <TableCell>{t('userAdmin')}</TableCell>
              <TableCell>{t('sharedDisabled')}</TableCell>
              <TableCell>{t('userExpirationTime')}</TableCell>
              <TableCell>{t('deviceTitle')}</TableCell>
              <TableCell className={classes.columnAction} />
            </TableRow>
          </TableHead>
          <TableBody>
            {loading ? (
              <TableShimmer columns={8} endAction />
            ) : (
              pagination.pageItems.map((item, index) => (
                <TableRow key={item.id}>
                  <RowNumberCell value={pagination.rowNumber(index)} />
                  <TableCell>
                    {item.name}
                    {!!item.blocked && (
                      <Tooltip title={t('sharedBlocked')}>
                        <LockIcon
                          color="error"
                          fontSize="small"
                          sx={{ verticalAlign: 'middle', marginInlineStart: 1 }}
                        />
                      </Tooltip>
                    )}
                  </TableCell>
                  <TableCell>{item.email}</TableCell>
                  <TableCell>{formatBoolean(item.administrator, t)}</TableCell>
                  <TableCell>{formatBoolean(item.disabled, t)}</TableCell>
                  <TableCell>{formatTime(item.expirationTime, 'date')}</TableCell>
                  <TableCell>
                    <UserDevicesValue userId={item.id} />
                  </TableCell>
                  <TableCell className={classes.columnAction} padding="none">
                    {admin && !!item.blocked && (
                      <Tooltip title={t('userUnblock')}>
                        <IconButton size="small" onClick={() => handleUnblock(item.id)}>
                          <LockOpenIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    )}
                    <CollectionActions
                      itemId={item.id}
                      editPath="/settings/user"
                      endpoint="users"
                      onReload={reload}
                      customActions={
                        manager ? [actionLogin, actionConnections] : [actionConnections]
                      }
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
              colSpan={8}
              disabled={loading}
            />
            <TableRow>
              <TableCell colSpan={8} align="right">
                <FormControlLabel
                  control={
                    <Switch
                      checked={temporary}
                      onChange={(e) => setTemporary(e.target.checked)}
                      size="small"
                    />
                  }
                  label={t('userTemporary')}
                  labelPlacement="start"
                />
              </TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </TableContainer>
      <AddFab permission="users.create" editPath="/settings/user" />
    </PageLayout>
  );
};

export default UsersPage;

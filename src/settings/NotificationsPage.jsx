import { useCallback, useReducer, useState } from 'react';
import { Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from '@mui/material';
import { useAsyncTask } from '../reactHelper';
import { prefixString } from '../common/util/stringUtils';
import { formatBoolean } from '../common/util/formatter';
import { useTranslation } from '../common/components/LocalizationProvider';
import PageLayout from '../common/components/PageLayout';
import SettingsMenu from './components/SettingsMenu';
import AddFab from './components/AddFab';
import CollectionActions from './components/CollectionActions';
import TableShimmer from '../common/components/TableShimmer';
import SearchHeader from './components/SearchHeader';
import {
  useTablePagination,
  RowNumberHeaderCell,
  RowNumberCell,
  TablePaginationBar,
} from '../common/components/TablePagination';
import useSettingsStyles from './common/useSettingsStyles';
import fetchOrThrow from '../common/util/fetchOrThrow';

const NotificationsPage = () => {
  const { classes } = useSettingsStyles();
  const t = useTranslation();

  const [reloadKey, reload] = useReducer((k) => k + 1, 0);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchKeyword, setSearchKeyword] = useState('');

  const pagination = useTablePagination(items);

  const loadItems = useCallback(
    async (signal) => {
      const query = new URLSearchParams();
      if (searchKeyword) {
        query.append('keyword', searchKeyword);
      }
      const response = await fetchOrThrow(`api/notifications?${query.toString()}`, { signal });
      setItems(await response.json());
    },
    [searchKeyword],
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

  const formatList = (prefix, value) => {
    if (value) {
      return value
        .split(/[, ]+/)
        .filter(Boolean)
        .map((it) => t(prefixString(prefix, it)))
        .join(', ');
    }
    return '';
  };

  return (
    <PageLayout menu={<SettingsMenu />} breadcrumbs={['settingsTitle', 'sharedNotifications']}>
      <SearchHeader keyword={searchKeyword} setKeyword={setSearchKeyword} />
      <TableContainer className={classes.table}>
        <Table>
          <TableHead>
            <TableRow>
              <RowNumberHeaderCell />
              <TableCell>{t('sharedDescription')}</TableCell>
              <TableCell>{t('notificationType')}</TableCell>
              <TableCell>{t('notificationAlways')}</TableCell>
              <TableCell>{t('sharedAlarms')}</TableCell>
              <TableCell>{t('notificationNotificators')}</TableCell>
              <TableCell className={classes.columnAction} />
            </TableRow>
          </TableHead>
          <TableBody>
            {loading ? (
              <TableShimmer columns={7} endAction />
            ) : (
              pagination.pageItems.map((item, index) => (
                <TableRow key={item.id}>
                  <RowNumberCell value={pagination.rowNumber(index)} />
                  <TableCell>{item.description}</TableCell>
                  <TableCell>{t(prefixString('event', item.type))}</TableCell>
                  <TableCell>{formatBoolean(item.always, t)}</TableCell>
                  <TableCell>{formatList('alarm', item.attributes?.alarms)}</TableCell>
                  <TableCell>{formatList('notificator', item.notificators)}</TableCell>
                  <TableCell className={classes.columnAction} padding="none">
                    <CollectionActions
                      itemId={item.id}
                      editPath="/settings/notification"
                      endpoint="notifications"
                      onReload={reload}
                    />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
          <TablePaginationBar
            page={pagination.page}
            totalPages={pagination.totalPages}
            pageSize={pagination.pageSize}
            total={pagination.total}
            onPageChange={pagination.setPage}
            onPageSizeChange={pagination.setPageSize}
            colSpan={7}
            disabled={loading}
          />
        </Table>
      </TableContainer>
      <AddFab permission="notifications.create" editPath="/settings/notification" />
    </PageLayout>
  );
};

export default NotificationsPage;

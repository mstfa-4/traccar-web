import { useCallback, useReducer, useState } from 'react';
import { Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from '@mui/material';
import { useAsyncTask } from '../reactHelper';
import usePositionAttributes from '../common/attributes/usePositionAttributes';
import useAttributeUnits from '../common/util/useAttributeUnits';
import { formatAttributeNumber, attributeUnitString } from '../common/util/attributeUnits';
import { formatTime } from '../common/util/formatter';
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

const MaintenacesPage = () => {
  const { classes } = useSettingsStyles();
  const t = useTranslation();

  const positionAttributes = usePositionAttributes(t);

  const [reloadKey, reload] = useReducer((k) => k + 1, 0);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchKeyword, setSearchKeyword] = useState('');
  const units = useAttributeUnits();

  const pagination = useTablePagination(items);

  const loadItems = useCallback(
    async (signal) => {
      const query = new URLSearchParams();
      if (searchKeyword) {
        query.append('keyword', searchKeyword);
      }
      const response = await fetchOrThrow(`api/maintenance?${query.toString()}`, { signal });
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

  const convertAttribute = (key, start, value) => {
    const attribute = positionAttributes[key];
    if (key.endsWith('Time')) {
      if (start) {
        return formatTime(value, 'date');
      }
      return `${value / 86400000} ${t('sharedDays')}`;
    }
    const formatted = formatAttributeNumber(value, attribute?.dataType, units);
    const unit = attributeUnitString(attribute?.dataType, units, t);
    return unit ? `${formatted} ${unit}` : formatted;
  };

  return (
    <PageLayout menu={<SettingsMenu />} breadcrumbs={['settingsTitle', 'sharedMaintenance']}>
      <SearchHeader keyword={searchKeyword} setKeyword={setSearchKeyword} />
      <TableContainer className={classes.table}>
        <Table>
          <TableHead>
            <TableRow>
              <RowNumberHeaderCell />
              <TableCell>{t('sharedName')}</TableCell>
              <TableCell>{t('sharedType')}</TableCell>
              <TableCell>{t('maintenanceStart')}</TableCell>
              <TableCell>{t('maintenancePeriod')}</TableCell>
              <TableCell className={classes.columnAction} />
            </TableRow>
          </TableHead>
          <TableBody>
            {loading ? (
              <TableShimmer columns={6} endAction />
            ) : (
              pagination.pageItems.map((item, index) => (
                <TableRow key={item.id}>
                  <RowNumberCell value={pagination.rowNumber(index)} />
                  <TableCell>{item.name}</TableCell>
                  <TableCell>{item.type}</TableCell>
                  <TableCell>{convertAttribute(item.type, true, item.start)}</TableCell>
                  <TableCell>{convertAttribute(item.type, false, item.period)}</TableCell>
                  <TableCell className={classes.columnAction} padding="none">
                    <CollectionActions
                      itemId={item.id}
                      editPath="/settings/maintenance"
                      endpoint="maintenance"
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
            colSpan={6}
            disabled={loading}
          />
        </Table>
      </TableContainer>
      <AddFab permission="maintenance.create" editPath="/settings/maintenance" />
    </PageLayout>
  );
};

export default MaintenacesPage;

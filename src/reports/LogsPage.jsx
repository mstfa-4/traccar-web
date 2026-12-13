import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { makeStyles } from 'tss-react/mui';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import HelpOutlineIcon from '@mui/icons-material/HelpOutlined';
import VerticalAlignBottomIcon from '@mui/icons-material/VerticalAlignBottom';
import { useTranslation } from '../common/components/LocalizationProvider';
import PageLayout from '../common/components/PageLayout';
import BaseFab from '../common/components/BaseFab';
import ReportsMenu from './components/ReportsMenu';
import ReportFilter from './components/ReportFilter';
import ReportExportButton from './components/ReportExportButton';
import { useCatch, useCatchCallback } from '../reactHelper';
import { formatTime } from '../common/util/formatter';
import exportExcel from '../common/util/exportExcel';
import { sessionActions } from '../store';
import {
  useTablePagination,
  RowNumberHeaderCell,
  RowNumberCell,
  TablePaginationBar,
} from '../common/components/TablePagination';

const useStyles = makeStyles()((theme) => ({
  columnAction: {
    width: '1%',
    paddingLeft: theme.spacing(1),
  },
}));

const LogsPage = () => {
  const { classes } = useStyles();
  const navigate = useNavigate();
  const t = useTranslation();
  const theme = useTheme();
  const dispatch = useDispatch();
  const [autoScroll, setAutoScroll] = useState(false);
  const [filters, setFilters] = useState(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    dispatch(sessionActions.enableLogs(true));
    return () => dispatch(sessionActions.enableLogs(false));
  }, [dispatch]);

  const items = useSelector((state) => state.session.logs);
  const devices = useSelector((state) => state.devices.items);

  const filteredItems = useMemo(() => {
    if (!filters) return [];
    const from = new Date(filters.from).getTime();
    const to = new Date(filters.to).getTime();
    const selectedDeviceIds = new Set((filters.deviceIds || []).map(Number));
    return items.filter((item) => {
      if (selectedDeviceIds.size && !selectedDeviceIds.has(Number(item.deviceId))) return false;
      const timestamp = new Date(item.time || '').getTime();
      return Number.isFinite(timestamp) && timestamp >= from && timestamp <= to;
    });
  }, [items, filters]);

  const pagination = useTablePagination(filteredItems);

  useEffect(() => {
    if (autoScroll) {
      bottomRef.current?.scrollIntoView({ block: 'end', inline: 'nearest' });
    }
  }, [autoScroll, filteredItems.length]);

  const onShow = useCatchCallback(async ({ deviceIds, from, to }) => {
    setFilters({ deviceIds, from, to });
  }, []);

  const onExport = useCatch(async () => {
    const rows = filteredItems.map((item, index) => ({
      [t('sharedRowNumber')]: index + 1,
      [t('positionServerTime')]: formatTime(item.time, 'seconds'),
      [t('sharedName')]: devices[item.deviceId]?.name || '',
      [t('deviceIdentifier')]: item.uniqueId || '',
      [t('positionProtocol')]: item.protocol || '',
      [t('commandData')]: item.data || '',
    }));
    if (!rows.length) return;
    const title = t('sharedLogs');
    await exportExcel(title, 'logs.xlsx', new Map([[title, rows]]), theme);
  });

  const registerDevice = (uniqueId) => {
    const query = new URLSearchParams({ uniqueId });
    navigate(`/settings/device?${query.toString()}`);
  };

  return (
    <PageLayout menu={<ReportsMenu />} breadcrumbs={['reportTitle', 'sharedLogs']}>
      <div style={{ padding: 8 }}>
        <ReportFilter
          onShow={onShow}
          deviceType="single"
          loading={false}
          trailingAction={
            <ReportExportButton onClick={onExport} disabled={!filteredItems.length} />
          }
        />
      </div>
      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              <RowNumberHeaderCell />
              <TableCell className={classes.columnAction} />
              <TableCell>{t('positionServerTime')}</TableCell>
              <TableCell>{t('sharedName')}</TableCell>
              <TableCell>{t('deviceIdentifier')}</TableCell>
              <TableCell>{t('positionProtocol')}</TableCell>
              <TableCell>{t('commandData')}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {pagination.pageItems.map((item, index) => (
              <TableRow key={`${item.deviceId}-${item.time}-${item.uniqueId}-${index}`}>
                <RowNumberCell value={pagination.rowNumber(index)} />
                <TableCell className={classes.columnAction} padding="none">
                  {item.deviceId ? (
                    <IconButton color="success" size="small" disabled>
                      <CheckCircleOutlineIcon fontSize="small" />
                    </IconButton>
                  ) : (
                    <Tooltip title={t('loginRegister')}>
                      <IconButton
                        color="error"
                        size="small"
                        onClick={() => registerDevice(item.uniqueId)}
                      >
                        <HelpOutlineIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )}
                </TableCell>
                <TableCell>{item.time ? formatTime(item.time, 'seconds') : '—'}</TableCell>
                <TableCell>{devices[item.deviceId]?.name || '—'}</TableCell>
                <TableCell>{item.uniqueId}</TableCell>
                <TableCell>{item.protocol}</TableCell>
                <TableCell>{item.data}</TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TablePaginationBar
            page={pagination.page}
            totalPages={pagination.totalPages}
            pageSize={pagination.pageSize}
            total={pagination.total}
            onPageChange={pagination.setPage}
            onPageSizeChange={pagination.setPageSize}
            colSpan={7}
          />
        </Table>
      </TableContainer>
      <div ref={bottomRef} />
      <BaseFab
        color={autoScroll ? 'primary' : 'default'}
        onClick={() => setAutoScroll(!autoScroll)}
      >
        <VerticalAlignBottomIcon />
      </BaseFab>
    </PageLayout>
  );
};

export default LogsPage;

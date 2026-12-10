import { useCallback, useState } from 'react';
import { useTheme } from '@mui/material/styles';
import {
  Alert,
  Autocomplete,
  Button,
  Checkbox,
  Chip,
  FormControlLabel,
  ListItemText,
  Paper,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { useSelector } from 'react-redux';
import SectionCard from './components/SectionCard';
import CardsGrid from './components/CardsGrid';
import PageLayout from '../common/components/PageLayout';
import SettingsMenu from './components/SettingsMenu';
import useSettingsStyles from './common/useSettingsStyles';
import { useTranslation } from '../common/components/LocalizationProvider';
import { useAsyncTask, useCatch } from '../reactHelper';
import fetchOrThrow from '../common/util/fetchOrThrow';
import ReportFilter from '../reports/components/ReportFilter';
import exportExcel from '../common/util/exportExcel';
import { formatTime } from '../common/util/formatter';
import {
  useTablePagination,
  RowNumberHeaderCell,
  RowNumberCell,
  TablePaginationBar,
} from '../common/components/TablePagination';

const DataCollectionPage = () => {
  const { classes } = useSettingsStyles();
  const t = useTranslation();
  const theme = useTheme();
  const user = useSelector((state) => state.session.user);
  const primaryAdministrator = user?.id === 1 && user?.administrator;

  const [enabled, setEnabled] = useState(false);
  const [intervalMinutes, setIntervalMinutes] = useState('5');
  const [protocolOptions, setProtocolOptions] = useState([]);
  const [selectedProtocols, setSelectedProtocols] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  const [reportResult, setReportResult] = useState(null);
  const [reportCapability, setReportCapability] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState('');
  const reportItems = reportResult || [];
  const pagination = useTablePagination(reportItems);

  useAsyncTask(async ({ signal }) => {
    if (!primaryAdministrator) {
      setLoading(false);
      return;
    }
    try {
      const [settingsResponse, protocolsResponse] = await Promise.all([
        fetchOrThrow('api/server/data-collection', { signal }),
        fetchOrThrow('api/protocols', { signal }),
      ]);
      const [settings, availableProtocols] = await Promise.all([
        settingsResponse.json(),
        protocolsResponse.json(),
      ]);
      const protocolList = Array.isArray(availableProtocols) ? availableProtocols : [];
      const protocolNames = protocolList.map((item) => item.protocol).filter(Boolean);
      setProtocolOptions(protocolList);
      setEnabled(Boolean(settings.enabled));
      setIntervalMinutes(String(settings.intervalMinutes ?? 5));
      setSelectedProtocols(
        Array.isArray(settings.protocols)
          ? settings.protocols.filter((protocol) => protocolNames.includes(protocol))
          : protocolNames,
      );
    } finally {
      setLoading(false);
    }
  }, [primaryAdministrator]);

  const handleSave = useCatch(async () => {
    if (!primaryAdministrator) return;
    const interval = Number(intervalMinutes);
    if (!Number.isInteger(interval) || interval < 1 || interval > 1440) {
      setError(t('dataCollectionIntervalError'));
      setSaved(false);
      return;
    }
    setError('');
    setSaved(false);
    setSaving(true);
    try {
      const response = await fetchOrThrow('api/server/data-collection', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled, intervalMinutes: interval, protocols: selectedProtocols }),
      });
      const settings = await response.json();
      setEnabled(Boolean(settings.enabled));
      setIntervalMinutes(String(settings.intervalMinutes));
      setSelectedProtocols(Array.isArray(settings.protocols) ? settings.protocols : []);
      setSaved(true);
    } finally {
      setSaving(false);
    }
  });

  const onShowReport = useCallback(async ({ deviceIds, from, to }) => {
    const deviceId = deviceIds?.[0];
    if (!deviceId) return;
    setReportLoading(true);
    setReportError('');
    setReportResult(null);
    setReportCapability(null);
    try {
      const capabilityQuery = new URLSearchParams({ deviceId: String(deviceId) });
      const capabilityResponse = await fetchOrThrow(
        `api/server/data-collection/capability?${capabilityQuery.toString()}`,
      );
      setReportCapability(await capabilityResponse.json());
      const query = new URLSearchParams({ deviceId: String(deviceId), from, to });
      const response = await fetchOrThrow(`api/server/data-collection/report?${query.toString()}`);
      const records = await response.json();
      setReportResult(Array.isArray(records) ? records : []);
    } catch (requestError) {
      setReportError(requestError?.message || t('dataCollectionReportError'));
    } finally {
      setReportLoading(false);
    }
  }, [t]);

  const onExportReport = useCatch(async () => {
    if (!reportResult?.length) return;
    const rows = reportResult.map((request, index) => ({
      [t('reportRow')]: index + 1,
      [t('dataCollectionRequestedAt')]: request.requestedAt ? formatTime(request.requestedAt, 'seconds') : '-',
      [t('dataCollectionSentAt')]: request.sentAt ? formatTime(request.sentAt, 'seconds') : '-',
      [t('dataCollectionResponseStatus')]: request.responded
        ? t('dataCollectionResponseReceived')
        : request.sent ? t('dataCollectionNoResponse') : t('dataCollectionWaitingToSend'),
      [t('dataCollectionResponseAt')]: request.responseAt ? formatTime(request.responseAt, 'seconds') : '-',
      [t('dataCollectionDeviceTime')]: request.fixTime ? formatTime(request.fixTime, 'seconds') : '-',
      [t('dataCollectionLatitude')]: request.latitude ?? '-',
      [t('dataCollectionLongitude')]: request.longitude ?? '-',
    }));
    await exportExcel(
      t('dataCollectionReportTitle'),
      'data-collection-report.xlsx',
      new Map([[t('dataCollectionReportTitle'), rows]]),
      theme,
    );
  });

  return (
    <PageLayout menu={<SettingsMenu />} breadcrumbs={['settingsTitle', 'settingsDataCollection']}>
      <div className={classes.container}>
        <CardsGrid>
          {primaryAdministrator && (
            <SectionCard title={t('settingsDataCollection')}>
              <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.9 }}>
                {t('dataCollectionDescription')}
              </Typography>
              <FormControlLabel
                control={(
                  <Switch
                    checked={enabled}
                    onChange={(event) => {
                      setEnabled(event.target.checked);
                      setSaved(false);
                    }}
                    disabled={loading || saving}
                  />
                )}
                label={t('dataCollectionEnabled')}
                sx={{ mt: 1, mx: 0 }}
              />
              <TextField
                label={t('dataCollectionInterval')}
                type="number"
                value={intervalMinutes}
                onChange={(event) => {
                  setIntervalMinutes(event.target.value);
                  setSaved(false);
                }}
                disabled={loading || saving}
                inputProps={{ min: 1, max: 1440, step: 1 }}
                helperText={t('dataCollectionIntervalHint')}
                fullWidth
              />
              <div>
                <Typography variant="subtitle2" sx={{ mt: 2, mb: 1 }}>
                  {t('dataCollectionProtocols')}
                </Typography>
                <div className={classes.buttons}>
                  <Button
                    size="small"
                    onClick={() => {
                      setSelectedProtocols(protocolOptions.map((item) => item.protocol));
                      setSaved(false);
                    }}
                    disabled={loading || saving || !protocolOptions.length}
                  >
                    {t('dataCollectionSelectAllProtocols')}
                  </Button>
                  <Button
                    size="small"
                    onClick={() => {
                      setSelectedProtocols([]);
                      setSaved(false);
                    }}
                    disabled={loading || saving || !selectedProtocols.length}
                  >
                    {t('dataCollectionClearProtocols')}
                  </Button>
                </div>
                <Autocomplete
                  multiple
                  disableCloseOnSelect
                  limitTags={3}
                  options={protocolOptions}
                  value={protocolOptions.filter((item) => selectedProtocols.includes(item.protocol))}
                  getOptionLabel={(option) => option.protocol || ''}
                  isOptionEqualToValue={(option, value) => option.protocol === value.protocol}
                  onChange={(_, values) => {
                    setSelectedProtocols(values.map((item) => item.protocol));
                    setSaved(false);
                  }}
                  renderOption={(props, option, { selected }) => (
                    <li {...props} key={option.protocol}>
                      <Checkbox checked={selected} sx={{ mr: 1 }} />
                      <ListItemText
                        primary={option.protocol}
                        secondary={`${t('commandPort')}: ${option.port}`}
                      />
                    </li>
                  )}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      label={t('dataCollectionProtocols')}
                      helperText={t('dataCollectionProtocolsHint')}
                    />
                  )}
                  disabled={loading || saving || !protocolOptions.length}
                  fullWidth
                />
                <Typography variant="caption" color="text.secondary">
                  {t('dataCollectionSelectedProtocolsCount')
                    .replace('{selected}', selectedProtocols.length.toLocaleString())
                    .replace('{total}', protocolOptions.length.toLocaleString())}
                </Typography>
              </div>
              {error && <Alert severity="error">{error}</Alert>}
              {saved && <Alert severity="success">{t('dataCollectionSaved')}</Alert>}
              <div className={classes.buttons}>
                <Button
                  variant="contained"
                  onClick={handleSave}
                  disabled={loading || saving || !intervalMinutes}
                >
                  {saving ? t('sharedSaving') : t('sharedSave')}
                </Button>
              </div>
            </SectionCard>
          )}

          <SectionCard title={t('dataCollectionReportTitle')}>
            <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.9 }}>
              {t('dataCollectionReportDescription')}
            </Typography>
            <ReportFilter
              onShow={onShowReport}
              onExport={onExportReport}
              deviceType="single"
              loading={reportLoading}
              formats={['xlsx']}
            />
            {reportError && <Alert severity="error">{reportError}</Alert>}
            {reportCapability && reportCapability.supported === true && (
              <Alert severity="success">{t('dataCollectionCapabilitySupported')}</Alert>
            )}
            {reportCapability && reportCapability.supported === false && (
              <Alert severity="warning">
                {reportCapability.protocol
                  ? t('dataCollectionCapabilityUnsupported').replace('{protocol}', reportCapability.protocol)
                  : t('dataCollectionCapabilityUnsupportedGeneric')}
              </Alert>
            )}
            {reportCapability && reportCapability.supported == null && (
              <Alert severity="info">{t('dataCollectionCapabilityUnknown')}</Alert>
            )}
            {reportResult !== null && (
              <>
                <Typography variant="body2" color="text.secondary">
                  {`${t('dataCollectionRecordCount')}: ${reportItems.length.toLocaleString()}`}
                </Typography>
                <TableContainer component={Paper} variant="outlined">
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <RowNumberHeaderCell />
                        <TableCell>{t('dataCollectionRequestedAt')}</TableCell>
                        <TableCell>{t('dataCollectionSentAt')}</TableCell>
                        <TableCell>{t('dataCollectionResponseStatus')}</TableCell>
                        <TableCell>{t('dataCollectionResponseAt')}</TableCell>
                        <TableCell>{t('dataCollectionDeviceTime')}</TableCell>
                        <TableCell>{t('dataCollectionLatitude')}</TableCell>
                        <TableCell>{t('dataCollectionLongitude')}</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {pagination.pageItems.length ? pagination.pageItems.map((position, index) => (
                        <TableRow key={`data-collection-${position.id}`}>
                          <RowNumberCell value={pagination.rowNumber(index)} />
                          <TableCell>{position.requestedAt ? formatTime(position.requestedAt, 'seconds') : '—'}</TableCell>
                          <TableCell>{position.sentAt ? formatTime(position.sentAt, 'seconds') : '—'}</TableCell>
                          <TableCell>
                            <Chip
                              size="small"
                              color={position.responded ? 'success' : position.sent ? 'warning' : 'default'}
                              variant="outlined"
                              label={position.responded
                                ? t('dataCollectionResponseReceived')
                                : position.sent ? t('dataCollectionNoResponse') : t('dataCollectionWaitingToSend')}
                            />
                          </TableCell>
                          <TableCell>{position.responseAt ? formatTime(position.responseAt, 'seconds') : '—'}</TableCell>
                          <TableCell>{position.fixTime ? formatTime(position.fixTime, 'seconds') : '—'}</TableCell>
                          <TableCell>{position.latitude ?? '—'}</TableCell>
                          <TableCell>{position.longitude ?? '—'}</TableCell>
                        </TableRow>
                      )) : (
                        <TableRow>
                          <TableCell colSpan={8} align="center">
                            <Typography color="text.secondary" sx={{ py: 2 }}>
                              {t('dataCollectionNoRecords')}
                            </Typography>
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                    <TablePaginationBar
                      page={pagination.page}
                      totalPages={pagination.totalPages}
                      pageSize={pagination.pageSize}
                      total={pagination.total}
                      onPageChange={pagination.setPage}
                      onPageSizeChange={pagination.setPageSize}
                      colSpan={8}
                      disabled={reportLoading}
                    />
                  </Table>
                </TableContainer>
              </>
            )}
          </SectionCard>
        </CardsGrid>
      </div>
    </PageLayout>
  );
};

export default DataCollectionPage;

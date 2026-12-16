import { useCallback, useState } from 'react';
import { useTheme } from '@mui/material/styles';
import {
  Alert,
  Autocomplete,
  Button,
  Checkbox,
  Chip,
  FormControlLabel,
  IconButton,
  ListItemText,
  MenuItem,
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
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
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
import { formatDeviceTime, formatTime } from '../common/util/formatter';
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
  const [gt06Profiles, setGt06Profiles] = useState([]);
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

  useAsyncTask(
    async ({ signal }) => {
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
        setGt06Profiles(
          Array.isArray(settings.gt06Profiles)
            ? settings.gt06Profiles.map((profile) => ({
                model: String(profile.model || ''),
                command: String(profile.command || 'DWXX#'),
              }))
            : [],
        );
      } finally {
        setLoading(false);
      }
    },
    [primaryAdministrator],
  );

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
        body: JSON.stringify({
          enabled,
          intervalMinutes: interval,
          protocols: selectedProtocols,
          gt06Profiles,
        }),
      });
      const settings = await response.json();
      setEnabled(Boolean(settings.enabled));
      setIntervalMinutes(String(settings.intervalMinutes));
      setSelectedProtocols(Array.isArray(settings.protocols) ? settings.protocols : []);
      setGt06Profiles(Array.isArray(settings.gt06Profiles) ? settings.gt06Profiles : []);
      setSaved(true);
    } finally {
      setSaving(false);
    }
  });

  const onShowReport = useCallback(
    async ({ deviceIds, from, to }) => {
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
        const response = await fetchOrThrow(
          `api/server/data-collection/report?${query.toString()}`,
        );
        const records = await response.json();
        setReportResult(Array.isArray(records) ? records : []);
      } catch (requestError) {
        setReportError(requestError?.message || t('dataCollectionReportError'));
      } finally {
        setReportLoading(false);
      }
    },
    [t],
  );

  const formatGsmLevel = (value) => {
    if (value === null || value === undefined || value === '') return '-';
    const levels = ['بدون سیگنال', 'بسیار ضعیف', 'ضعیف', 'خوب', 'قوی'];
    const numeric = Number(value);
    return Number.isInteger(numeric) && numeric >= 0 && numeric <= 4
      ? `${levels[numeric]} (${numeric}/4)`
      : String(value);
  };

  const formatReportValue = (request, key) => {
    const value = request[key];
    if (value === null || value === undefined || value === '') return '-';
    switch (key) {
      case 'requestedAt':
      case 'sentAt':
      case 'responseAt':
      case 'serverTime':
        return formatTime(value, 'seconds');
      case 'fixTime':
        /*
         * ساعت دستگاه (ساعت دیواری تهران ذخیره‌شده) بدون آفست اضافی
         * نمایش داده می‌شود.
         */
        return formatDeviceTime(value, 'seconds');
      case 'latitude':
      case 'longitude':
        return Number(value).toFixed(6);
      case 'speed':
        return `${(Number(value) * 1.852).toFixed(1)} km/h`;
      case 'ignition':
        return value ? 'روشن' : 'خاموش';
      case 'distance':
      case 'totalDistance':
        return `${(Number(value) / 1000).toFixed(2)} km`;
      case 'course':
        return `${Number(value).toFixed(0)}°`;
      case 'altitude':
        return `${Number(value).toFixed(1)} m`;
      case 'gsm':
        return formatGsmLevel(value);
      case 'batteryLevel':
        return `${value}%`;
      case 'powerLevel':
        return `سطح ${value} از ۶ (سطح ولتاژ/توان؛ درصد باتری نیست)`;
      default:
        return String(value);
    }
  };

  const onExportReport = useCatch(async () => {
    if (!reportResult?.length) return;
    const exportColumns = [
      ['requestedAt', 'dataCollectionRequestedAt'],
      ['sentAt', 'dataCollectionSentAt'],
      ['responseAt', 'dataCollectionResponseAt'],
      ['fixTime', 'dataCollectionDeviceTime'],
      ['serverTime', 'deviceDataReceivedTime'],
      ['latitude', 'dataCollectionLatitude'],
      ['longitude', 'dataCollectionLongitude'],
      ['speed', 'deviceDataSpeed'],
      ['ignition', 'deviceDataIgnition'],
      ['distance', 'deviceDataDistance'],
      ['totalDistance', 'deviceDataTotalDistance'],
      ['course', 'deviceDataCourse'],
      ['altitude', 'deviceDataAltitude'],
      ['gsm', 'deviceDataGsmAntenna'],
      ['gprs', 'deviceDataGprsAntenna'],
      ['batteryLevel', 'deviceDataBatteryLevel'],
      ['powerLevel', 'dataCollectionPowerLevel'],
    ];
    const rows = reportResult.map((request, index) => {
      const row = { [t('reportRow')]: index + 1 };
      exportColumns.forEach(([key, label]) => {
        row[t(label)] = formatReportValue(request, key);
      });
      row[t('dataCollectionResponseStatus')] =
        request.locationReceived && request.statusReceived
          ? t('dataCollectionLocationAndStatusReceived')
          : request.locationReceived
            ? t('dataCollectionLocationReceived')
            : request.statusReceived
              ? t('dataCollectionStatusReceived')
              : request.sent
                ? t('dataCollectionNoResponse')
                : t('dataCollectionWaitingToSend');
      row[t('dataCollectionProtocol')] = request.protocol || '-';
      row[t('dataCollectionDeviceModel')] = request.deviceModel || '-';
      row[t('dataCollectionCommand')] = request.command || '-';
      return row;
    });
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
                control={
                  <Switch
                    checked={enabled}
                    onChange={(event) => {
                      setEnabled(event.target.checked);
                      setSaved(false);
                    }}
                    disabled={loading || saving}
                  />
                }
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
                  value={protocolOptions.filter((item) =>
                    selectedProtocols.includes(item.protocol),
                  )}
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
              <div>
                <Typography variant="subtitle2" sx={{ mt: 2, mb: 1 }}>
                  {t('dataCollectionGt06ProfilesTitle')}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1, lineHeight: 1.8 }}>
                  {t('dataCollectionGt06ProfilesHint')}
                </Typography>
                {!gt06Profiles.length && (
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                    {t('dataCollectionGt06NoProfiles')}
                  </Typography>
                )}
                {gt06Profiles.map((profile, index) => (
                  <div
                    key={`gt06-profile-${index}`}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'minmax(140px, 1fr) minmax(220px, 1.4fr) auto',
                      alignItems: 'center',
                      gap: 8,
                      marginBottom: 8,
                    }}
                  >
                    <TextField
                      size="small"
                      label={t('dataCollectionGt06Model')}
                      value={profile.model}
                      onChange={(event) => {
                        setGt06Profiles((previous) =>
                          previous.map((item, itemIndex) =>
                            itemIndex === index ? { ...item, model: event.target.value } : item,
                          ),
                        );
                        setSaved(false);
                      }}
                      disabled={loading || saving}
                      helperText={index === 0 ? t('dataCollectionGt06ModelHint') : undefined}
                    />
                    <TextField
                      select
                      size="small"
                      label={t('dataCollectionGt06Command')}
                      value={profile.command}
                      onChange={(event) => {
                        setGt06Profiles((previous) =>
                          previous.map((item, itemIndex) =>
                            itemIndex === index ? { ...item, command: event.target.value } : item,
                          ),
                        );
                        setSaved(false);
                      }}
                      disabled={loading || saving}
                    >
                      <MenuItem value="DWXX#">DWXX# (GPRS)</MenuItem>
                    </TextField>
                    <IconButton
                      aria-label={t('sharedRemove')}
                      onClick={() => {
                        setGt06Profiles((previous) =>
                          previous.filter((_, itemIndex) => itemIndex !== index),
                        );
                        setSaved(false);
                      }}
                      disabled={loading || saving}
                    >
                      <DeleteIcon />
                    </IconButton>
                  </div>
                ))}
                <Button
                  size="small"
                  startIcon={<AddIcon />}
                  onClick={() => {
                    setGt06Profiles((previous) => [...previous, { model: '', command: 'DWXX#' }]);
                    setSaved(false);
                  }}
                  disabled={loading || saving}
                >
                  {t('dataCollectionGt06AddProfile')}
                </Button>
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
              <Alert severity="success">
                {reportCapability.source === 'gt06Profile' ||
                reportCapability.source === 'gt06CommandSender'
                  ? t('dataCollectionGt06CapabilitySupported')
                  : t('dataCollectionCapabilitySupported')}
              </Alert>
            )}
            {reportCapability && reportCapability.supported === false && (
              <Alert severity="warning">
                {reportCapability.source === 'gt06Profile' ||
                reportCapability.source === 'gt06CommandSender'
                  ? t('dataCollectionGt06CapabilityUnsupported').replace(
                      '{model}',
                      reportCapability.deviceModel || 'نامشخص',
                    )
                  : reportCapability.protocol
                    ? t('dataCollectionCapabilityUnsupported').replace(
                        '{protocol}',
                        reportCapability.protocol,
                      )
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
                        <TableCell>{t('deviceDataReceivedTime')}</TableCell>
                        <TableCell>{t('dataCollectionLatitude')}</TableCell>
                        <TableCell>{t('dataCollectionLongitude')}</TableCell>
                        <TableCell>{t('deviceDataSpeed')}</TableCell>
                        <TableCell>{t('deviceDataIgnition')}</TableCell>
                        <TableCell>{t('deviceDataDistance')}</TableCell>
                        <TableCell>{t('deviceDataTotalDistance')}</TableCell>
                        <TableCell>{t('deviceDataCourse')}</TableCell>
                        <TableCell>{t('deviceDataAltitude')}</TableCell>
                        <TableCell>{t('deviceDataGsmAntenna')}</TableCell>
                        <TableCell>{t('deviceDataGprsAntenna')}</TableCell>
                        <TableCell>{t('deviceDataBatteryLevel')}</TableCell>
                        <TableCell>{t('dataCollectionPowerLevel')}</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {pagination.pageItems.length ? (
                        pagination.pageItems.map((position, index) => (
                          <TableRow key={`data-collection-${position.id}`}>
                            <RowNumberCell value={pagination.rowNumber(index)} />
                            <TableCell>
                              {position.requestedAt
                                ? formatTime(position.requestedAt, 'seconds')
                                : '—'}
                            </TableCell>
                            <TableCell>
                              {position.sentAt ? formatTime(position.sentAt, 'seconds') : '—'}
                            </TableCell>
                            <TableCell>
                              <Chip
                                size="small"
                                color={
                                  position.responded
                                    ? 'success'
                                    : position.sent
                                      ? 'warning'
                                      : 'default'
                                }
                                variant="outlined"
                                label={
                                  position.locationReceived && position.statusReceived
                                    ? t('dataCollectionLocationAndStatusReceived')
                                    : position.locationReceived
                                      ? t('dataCollectionLocationReceived')
                                      : position.statusReceived
                                        ? t('dataCollectionStatusReceived')
                                        : position.responded
                                          ? t('dataCollectionResponseReceived')
                                          : position.sent
                                            ? t('dataCollectionNoResponse')
                                            : t('dataCollectionWaitingToSend')
                                }
                              />
                            </TableCell>
                            <TableCell>{formatReportValue(position, 'responseAt')}</TableCell>
                            <TableCell>{formatReportValue(position, 'fixTime')}</TableCell>
                            <TableCell>{formatReportValue(position, 'serverTime')}</TableCell>
                            <TableCell>{formatReportValue(position, 'latitude')}</TableCell>
                            <TableCell>{formatReportValue(position, 'longitude')}</TableCell>
                            <TableCell>{formatReportValue(position, 'speed')}</TableCell>
                            <TableCell>{formatReportValue(position, 'ignition')}</TableCell>
                            <TableCell>{formatReportValue(position, 'distance')}</TableCell>
                            <TableCell>{formatReportValue(position, 'totalDistance')}</TableCell>
                            <TableCell>{formatReportValue(position, 'course')}</TableCell>
                            <TableCell>{formatReportValue(position, 'altitude')}</TableCell>
                            <TableCell>{formatReportValue(position, 'gsm')}</TableCell>
                            <TableCell>{formatReportValue(position, 'gprs')}</TableCell>
                            <TableCell>{formatReportValue(position, 'batteryLevel')}</TableCell>
                            <TableCell>{formatReportValue(position, 'powerLevel')}</TableCell>
                          </TableRow>
                        ))
                      ) : (
                        <TableRow>
                          <TableCell colSpan={19} align="center">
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
                      colSpan={19}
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

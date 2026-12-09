import { useState } from 'react';
import {
  Alert,
  Button,
  FormControlLabel,
  Switch,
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

const DataCollectionPage = () => {
  const { classes } = useSettingsStyles();
  const t = useTranslation();
  const user = useSelector((state) => state.session.user);
  const primaryAdministrator = user?.id === 1 && user?.administrator;

  const [enabled, setEnabled] = useState(false);
  const [intervalMinutes, setIntervalMinutes] = useState('5');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useAsyncTask(async ({ signal }) => {
    if (!primaryAdministrator) {
      setLoading(false);
      return;
    }
    try {
      const response = await fetchOrThrow('api/server/data-collection', { signal });
      const settings = await response.json();
      setEnabled(Boolean(settings.enabled));
      setIntervalMinutes(String(settings.intervalMinutes ?? 5));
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
        body: JSON.stringify({ enabled, intervalMinutes: interval }),
      });
      const settings = await response.json();
      setEnabled(Boolean(settings.enabled));
      setIntervalMinutes(String(settings.intervalMinutes));
      setSaved(true);
    } finally {
      setSaving(false);
    }
  });

  return (
    <PageLayout menu={<SettingsMenu />} breadcrumbs={['settingsTitle', 'settingsDataCollection']}>
      <div className={classes.container}>
        {!primaryAdministrator ? (
          <Alert severity="warning">{t('dataCollectionAdminOnly')}</Alert>
        ) : (
          <CardsGrid>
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
          </CardsGrid>
        )}
      </div>
    </PageLayout>
  );
};

export default DataCollectionPage;

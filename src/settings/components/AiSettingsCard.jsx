import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Divider,
  FormControl,
  FormControlLabel,
  InputLabel,
  MenuItem,
  Select,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import SectionCard from './SectionCard';
import { useTranslation } from '../../common/components/LocalizationProvider';
import fetchOrThrow from '../../common/util/fetchOrThrow';
import { useCatch } from '../../reactHelper';

/*
 * کارت «هوش مصنوعی گزارش عملکرد» در صفحه تنظیمات/سرور.
 *
 * همه‌ی مقادیر در ویژگی‌های سرور با پیشوند report.performance.ai ذخیره
 * می‌شوند و همراه دکمه‌ی «ذخیره»‌ی همان صفحه در پایگاه داده ثبت
 * می‌شوند. خواندن تنظیم‌ها در هر درخواست گزارش مستقیماً از پایگاه داده
 * انجام می‌شود؛ بنابراین تغییر مدل یا استراتژی بلافاصله و بدون ری‌استارت
 * سرویس اعمال می‌شود (پاسخ سوال «مدل را بعداً چگونه عوض کنم»).
 */

const AI_PREFIX = 'report.performance.ai';

const AI_KEYS = {
  enable: `${AI_PREFIX}.enable`,
  model: `${AI_PREFIX}.model`,
  url: `${AI_PREFIX}.url`,
  strategy: `${AI_PREFIX}.strategy`,
  temperature: `${AI_PREFIX}.temperature`,
  timeout: `${AI_PREFIX}.timeout`,
  historyDays: `${AI_PREFIX}.historyDays`,
};

const DEFAULTS = {
  model: 'qwen2.5:7b',
  url: 'http://127.0.0.1:11434',
  strategy: 'hybrid',
  temperature: '0.2',
  timeout: '30',
  historyDays: '14',
};

const STRATEGIES = ['hybrid', 'llm', 'statistical'];

const AiSettingsCard = ({ attributes, setAttributes }) => {
  const t = useTranslation();

  const [testResult, setTestResult] = useState(null);

  const enabled = attributes?.[AI_KEYS.enable] === true || attributes?.[AI_KEYS.enable] === 'true';

  const setAttribute = (key, value) => {
    setAttributes({ ...attributes, [key]: value });
  };

  const setNumericAttribute = (key, value, min, max) => {
    if (value === '' || Number.isNaN(Number(value))) {
      setAttribute(key, '');
      return;
    }
    const number = Math.min(max, Math.max(min, Number(value)));
    setAttribute(key, number);
  };

  const valueOf = (key) => attributes?.[key] ?? '';

  const configuredModel = (valueOf(AI_KEYS.model) || DEFAULTS.model).trim();

  /*
   * بررسی اتصال به سرویس مدل زبانی: درخواست از سمت «سرور» انجام می‌شود
   * (endpoint سرور: api/reports/performance/ai-test) و نه از مرورگر.
   * دلیل: آدرس ذخیره‌شده از دیدِ ماشینی است که سرویس تراکار روی آن اجراست؛
   * مثلاً «127.0.0.1» یعنی خود سرور. اگر این درخواست از مرورگر زده شود،
   * مرورگرِ رایانه‌ی بازدیدکننده به ۱۲۷.۰.۰.۱ خودش وصل می‌شود که معمولا
   * هیچ سرویسی روی آن نیست و نتیجه با آنچه مولد گزارش واقعاً تجربه
   * می‌کند فرق دارد (خطای ERR_CONNECTION_REFUSED).
   *
   * اگر در فیلد آدرس مقداری تایپ شده باشد، همان مقدار با پارامتر url به
   * سرور فرستاده می‌شود تا قبل از ذخیره هم بتوان آن را آزمود؛ در غیر این
   * صورت سرور مقدار ذخیره‌شده را آزمایش می‌کند.
   */
  const handleTestConnection = useCatch(async () => {
    setTestResult('loading');
    try {
      const typedUrl = valueOf(AI_KEYS.url).trim().replace(/\/+$/, '');
      const query = new URLSearchParams();
      if (typedUrl) {
        query.append('url', typedUrl);
      }
      const queryString = query.toString();
      const response = await fetchOrThrow(
        `api/reports/performance/ai-test${queryString ? `?${queryString}` : ''}`,
      );
      const payload = await response.json();
      if (!payload.ok) {
        throw new Error(payload.error || 'Request failed');
      }
      const models = Array.isArray(payload.models) ? payload.models : [];
      setTestResult({ ok: true, models });
    } catch (error) {
      setTestResult({ ok: false, error: String(error?.message || error) });
    }
  });

  return (
    <SectionCard
      title={
        <>
          <Typography variant="subtitle1" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <AutoAwesomeRoundedIcon fontSize="small" />
            {t('aiSettingsTitle')}
          </Typography>
        </>
      }
    >
      <Alert severity="info" variant="outlined">
        {t('aiSettingsHelp')}
      </Alert>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <FormControlLabel
          control={
            <Switch
              checked={enabled}
              onChange={(event) => setAttribute(AI_KEYS.enable, event.target.checked)}
            />
          }
          label={t('aiSettingsEnable')}
        />
        <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.9 }}>
          {t('aiSettingsEnableHelp')}
        </Typography>
      </Box>

      <Divider />

      <TextField
        label={t('aiSettingsModel')}
        value={valueOf(AI_KEYS.model)}
        onChange={(event) => setAttribute(AI_KEYS.model, event.target.value)}
        placeholder={DEFAULTS.model}
        helperText={t('aiSettingsModelHelp')}
        disabled={!enabled}
        fullWidth
      />

      <TextField
        label={t('aiSettingsUrl')}
        value={valueOf(AI_KEYS.url)}
        onChange={(event) => setAttribute(AI_KEYS.url, event.target.value)}
        placeholder={DEFAULTS.url}
        helperText={t('aiSettingsUrlHelp')}
        disabled={!enabled}
        fullWidth
      />

      <FormControl fullWidth disabled={!enabled}>
        <InputLabel>{t('aiSettingsStrategy')}</InputLabel>
        <Select
          label={t('aiSettingsStrategy')}
          value={valueOf(AI_KEYS.strategy) || DEFAULTS.strategy}
          onChange={(event) => setAttribute(AI_KEYS.strategy, event.target.value)}
        >
          {STRATEGIES.map((strategy) => (
            <MenuItem key={strategy} value={strategy}>
              {t(`aiSettingsStrategy_${strategy}`)}
            </MenuItem>
          ))}
        </Select>
      </FormControl>

      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
        <TextField
          type="number"
          sx={{ flex: '1 1 140px' }}
          label={t('aiSettingsTemperature')}
          value={valueOf(AI_KEYS.temperature)}
          onChange={(event) => setNumericAttribute(AI_KEYS.temperature, event.target.value, 0, 1)}
          disabled={!enabled}
        />
        <TextField
          type="number"
          sx={{ flex: '1 1 140px' }}
          label={t('aiSettingsTimeout')}
          value={valueOf(AI_KEYS.timeout)}
          onChange={(event) => setNumericAttribute(AI_KEYS.timeout, event.target.value, 1, 600)}
          disabled={!enabled}
        />
        <TextField
          type="number"
          sx={{ flex: '1 1 140px' }}
          label={t('aiSettingsHistoryDays')}
          value={valueOf(AI_KEYS.historyDays)}
          onChange={(event) => setNumericAttribute(AI_KEYS.historyDays, event.target.value, 1, 90)}
          disabled={!enabled}
        />
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <div>
          <Button
            variant="outlined"
            color="primary"
            onClick={handleTestConnection}
            disabled={!enabled || testResult === 'loading'}
          >
            {testResult === 'loading' ? '...' : t('aiSettingsTestConnection')}
          </Button>
        </div>
        {testResult && testResult !== 'loading' && testResult.ok && (
          <Alert severity="success" variant="outlined" onClose={() => setTestResult(null)}>
            {`${t('aiSettingsTestOk')}${testResult.models.length ? `: ${testResult.models.join('، ')}` : ''}`}
          </Alert>
        )}
        {testResult &&
          testResult !== 'loading' &&
          testResult.ok &&
          !testResult.models.includes(configuredModel) && (
            <Alert severity="warning" variant="outlined" onClose={() => setTestResult(null)}>
              {t('aiSettingsTestModelMissing')}
            </Alert>
          )}
        {testResult && testResult !== 'loading' && !testResult.ok && (
          <Alert severity="error" variant="outlined" onClose={() => setTestResult(null)}>
            {`${t('aiSettingsTestFail')}: ${testResult.error}`}
          </Alert>
        )}
        {testResult &&
          testResult !== 'loading' &&
          testResult.ok &&
          testResult.models.length > 0 && (
            <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
              {testResult.models.map((model) => (
                <Chip
                  key={model}
                  size="small"
                  label={model}
                  variant="outlined"
                  onClick={() => setAttribute(AI_KEYS.model, model)}
                />
              ))}
            </Box>
          )}
      </Box>
    </SectionCard>
  );
};

export default AiSettingsCard;

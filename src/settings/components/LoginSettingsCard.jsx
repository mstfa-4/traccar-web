import { useEffect, useState } from 'react';
import {
  Typography,
  Button,
  List,
  ListItem,
  ListItemText,
  IconButton,
  Box,
  Chip,
  Switch,
  FormControlLabel,
  Divider,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import WallpaperIcon from '@mui/icons-material/Wallpaper';
import { makeStyles } from 'tss-react/mui';
import SectionCard from './SectionCard';
import FileInput from '../../common/components/FileInput';
import RemoveDialog from '../../common/components/RemoveDialog';
import { useTranslation } from '../../common/components/LocalizationProvider';
import fetchOrThrow from '../../common/util/fetchOrThrow';
import { useCatch } from '../../reactHelper';

/*
 * کارت «تنظیمات صفحه ورود» در صفحه تنظیمات/سرور.
 *
 * - سوییچ «نمایش سایدبار صفحه ورود»: در ویژگی «login.sidebar» ذخیره می‌شود.
 * - پس‌زمینه بخش فرم ورود (Paper) و پس‌زمینه سایدبار صفحه ورود: برای هر پلتفرم
 *   (دسکتاپ / موبایل) به‌صورت مجزا و با انتخاب «نوع پس‌زمینه» تنظیم می‌شود:
 *
 *     login.<target>.<platform>.type      نوع پس‌زمینه: «file» یا «gradient»
 *     login.<target>.<platform>.file      نام فایل تصویر/ویدیو (حالت فایل)
 *     login.<target>.<platform>.gradient  رشته‌ی گرادیانت CSS (حالت گرادیانت)،
 *                                         مثال: linear-gradient(135deg, #1e3a8a 0%, #7c3aed 100%)
 *
 *   در حالت «گرادیانت رنگی» مدیر دو رنگ و زاویه‌ی شیب را انتخاب می‌کند و
 *   پیش‌نمایش زنده همان خروجی نهایی است. فایل‌ها با سرویس سرور
 *   (api/server/login) بارگذاری می‌شوند و ذخیره‌ی نهایی همه‌ی تنظیمات با
 *   دکمه‌ی «ذخیره»ی خود صفحه انجام می‌شود.
 */

const SIDEBAR_SWITCH_ATTRIBUTE = 'login.sidebar';

const TARGETS = [
  { key: 'paper', label: 'loginSettingsPaperBg' },
  { key: 'sidebar', label: 'loginSettingsSidebarBg' },
];

const PLATFORMS = [
  { key: 'windows', label: 'loginSettingsDesktop' },
  { key: 'mobile', label: 'loginSettingsMobile' },
];

const ALLOWED_EXTENSIONS = ['png', 'jpg', 'jpeg', 'gif', 'mp4'];
const IMAGE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'gif'];
const FILE_TARGETS = [...TARGETS, { key: 'header', label: 'loginSettingsHeaderImage' }];
const MAX_FILE_SIZE = 25 * 1024 * 1024;

const loginAttributeFile = (target, platform) => `login.${target}.${platform}.file`;
const loginAttributeType = (target, platform) => `login.${target}.${platform}.type`;
const loginAttributeGradient = (target, platform) => `login.${target}.${platform}.gradient`;

/*
 * قالب ذخیره‌ی گرادیانت دقیقاً با همان ساختاری که ویرایشگر می‌سازد اعتبارسنجی
 * می‌شود تا هیچ رشته‌ی CSS ناخواسته‌ای از ویژگی‌ها به صفحه ورود تزریق نشود.
 */
const GRADIENT_PATTERN =
  /^linear-gradient\((-?\d{1,3})deg,\s*(#[0-9a-f]{6})\s+0%,\s*(#[0-9a-f]{6})\s+100%\)$/i;

const GRADIENT_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

const DEFAULT_GRADIENT = { from: '#1e3a8a', to: '#7c3aed', angle: 135 };

const GRADIENT_PRESETS = [
  { key: 'loginSettingsPresetBluePurple', from: '#1e3a8a', to: '#7c3aed', angle: 135 },
  { key: 'loginSettingsPresetGreenBlue', from: '#065f46', to: '#0ea5e9', angle: 135 },
  { key: 'loginSettingsPresetSunset', from: '#f97316', to: '#db2777', angle: 135 },
  { key: 'loginSettingsPresetNight', from: '#0f172a', to: '#334155', angle: 180 },
  { key: 'loginSettingsPresetOcean', from: '#0c4a6e', to: '#0891b2', angle: 135 },
  { key: 'loginSettingsPresetGold', from: '#b45309', to: '#fbbf24', angle: 135 },
];

const buildGradient = ({ from, to, angle }) =>
  `linear-gradient(${angle}deg, ${from} 0%, ${to} 100%)`;

const parseGradient = (value) => {
  const match = GRADIENT_PATTERN.exec(String(value || '').trim());
  return match
    ? { from: match[2].toLowerCase(), to: match[3].toLowerCase(), angle: Number(match[1]) }
    : null;
};

const isVideoFile = (name) => /\.mp4$/i.test(String(name || ''));

const loginFileUrl = (name) => `api/server/login/${encodeURIComponent(name)}`;

const isSidebarEnabled = (attributes) =>
  attributes?.[SIDEBAR_SWITCH_ATTRIBUTE] === true ||
  attributes?.[SIDEBAR_SWITCH_ATTRIBUTE] === 'true';

const getFileExtension = (name) => {
  const match = /\.([a-z0-9]+)$/i.exec(String(name || ''));
  return match ? match[1].toLowerCase() : null;
};

const useStyles = makeStyles()((theme) => ({
  hint: {
    fontSize: '0.75rem',
    color: theme.palette.text.secondary,
  },
  switchRow: {
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(0.5),
    padding: theme.spacing(1.5),
    borderRadius: theme.shape.borderRadius,
    border: `1px solid ${theme.palette.glass.hairline}`,
  },
  targetBlock: {
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(1.5),
    padding: theme.spacing(1.5),
    borderRadius: theme.shape.borderRadius,
    border: `1px solid ${theme.palette.glass.hairline}`,
  },
  blockTitle: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing(1),
    flexWrap: 'wrap',
  },
  modeControls: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1),
  },
  platformTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1),
  },
  preview: {
    width: '100%',
    maxHeight: 160,
    objectFit: 'cover',
    borderRadius: theme.shape.borderRadius,
    display: 'block',
  },
  headerPreview: {
    width: '100%',
    maxHeight: 150,
    objectFit: 'contain',
    borderRadius: theme.shape.borderRadius,
    display: 'block',
    backgroundColor: 'rgba(127, 127, 127, 0.07)',
  },
  activeFile: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1),
    flexWrap: 'wrap',
  },
  fileName: {
    direction: 'ltr',
    fontSize: '0.75rem',
    wordBreak: 'break-all',
    flex: 1,
    minWidth: 0,
    color: theme.palette.text.secondary,
  },
  fileListName: {
    direction: 'ltr',
    fontSize: '0.75rem',
    wordBreak: 'break-all',
  },
  fileActions: {
    display: 'flex',
    gap: theme.spacing(0.5),
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
  },
  gradientBlock: {
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(1.5),
  },
  gradientPreview: {
    height: 96,
    borderRadius: theme.shape.borderRadius,
    border: `1px solid ${theme.palette.glass.hairline}`,
  },
  gradientControls: {
    display: 'flex',
    alignItems: 'flex-end',
    gap: theme.spacing(1.5),
    flexWrap: 'wrap',
  },
  colorField: {
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(0.5),
  },
  colorSwatch: {
    width: 52,
    height: 36,
    padding: 0,
    border: `1px solid ${theme.palette.glass.hairline}`,
    borderRadius: 8,
    cursor: 'pointer',
    background: 'none',
    '&::-webkit-color-swatch-wrapper': {
      padding: 3,
    },
    '&::-webkit-color-swatch': {
      border: 'none',
      borderRadius: 5,
    },
  },
  angleSelect: {
    minWidth: 240,
    flex: 1,
    maxWidth: 320,
  },
  presetRow: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: theme.spacing(1),
    marginTop: theme.spacing(0.5),
  },
  presetSwatch: {
    width: 72,
    height: 40,
    borderRadius: 8,
    border: `1px solid ${theme.palette.glass.hairline}`,
    cursor: 'pointer',
    padding: 0,
    '&:hover': {
      borderColor: theme.palette.primary.main,
    },
  },
}));

/*
 * ویرایشگر گرادیانت: دو رنگ (شروع/پایان) + زاویه‌ی شیب + پیش‌نمایش زنده +
 * چند گرادیانت آماده. مقدار نهایی فقط با دکمه‌ی «اعمال گرادیانت» (یا کلیک روی
 * یک گرادیانت آماده) در ویژگی‌های سرور ثبت می‌شود.
 */
const GradientEditor = ({ value, disabled, onChange }) => {
  const { classes } = useStyles();
  const t = useTranslation();

  const [draft, setDraft] = useState(() => parseGradient(value) || DEFAULT_GRADIENT);

  useEffect(() => {
    const parsed = parseGradient(value);
    if (parsed) {
      setDraft(parsed);
    }
  }, [value]);

  const preview = buildGradient(draft);

  return (
    <Box className={classes.gradientBlock}>
      <Typography variant="body2" className={classes.hint}>
        {t('loginSettingsGradientHelp')}
      </Typography>
      <Box className={classes.gradientPreview} style={{ background: preview }} />
      <Box className={classes.gradientControls}>
        <Box className={classes.colorField}>
          <Typography variant="caption">{t('loginSettingsGradientStart')}</Typography>
          <input
            type="color"
            className={classes.colorSwatch}
            value={draft.from}
            disabled={disabled}
            onChange={(event) => setDraft({ ...draft, from: event.target.value })}
          />
        </Box>
        <Box className={classes.colorField}>
          <Typography variant="caption">{t('loginSettingsGradientEnd')}</Typography>
          <input
            type="color"
            className={classes.colorSwatch}
            value={draft.to}
            disabled={disabled}
            onChange={(event) => setDraft({ ...draft, to: event.target.value })}
          />
        </Box>
        <FormControl size="small" className={classes.angleSelect} disabled={disabled}>
          <InputLabel>{t('loginSettingsGradientAngle')}</InputLabel>
          <Select
            label={t('loginSettingsGradientAngle')}
            value={draft.angle}
            onChange={(event) => setDraft({ ...draft, angle: Number(event.target.value) })}
          >
            {GRADIENT_ANGLES.map((angle) => (
              <MenuItem key={angle} value={angle}>
                {t(`loginSettingsGradientAngle${angle}`)}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      </Box>
      <Box>
        <Typography variant="body2" className={classes.hint}>
          {t('loginSettingsGradientPresets')}:
        </Typography>
        <Box className={classes.presetRow}>
          {GRADIENT_PRESETS.map((preset) => (
            <Tooltip key={preset.key} title={t(preset.key)} arrow>
              <button
                type="button"
                className={classes.presetSwatch}
                style={{ background: buildGradient(preset) }}
                disabled={disabled}
                onClick={() => {
                  setDraft(preset);
                  onChange(buildGradient(preset));
                }}
              />
            </Tooltip>
          ))}
        </Box>
      </Box>
      <Box className={classes.fileActions}>
        <Button
          variant="contained"
          size="small"
          color="primary"
          disabled={disabled}
          onClick={() => onChange(buildGradient(draft))}
        >
          {t('loginSettingsGradientApply')}
        </Button>
        {value && (
          <Button
            variant="outlined"
            size="small"
            color="error"
            disabled={disabled}
            onClick={() => onChange(null)}
          >
            {t('loginSettingsGradientRemove')}
          </Button>
        )}
      </Box>
      {!value && (
        <Typography variant="body2" className={classes.hint}>
          {t('loginSettingsGradientNone')}
        </Typography>
      )}
    </Box>
  );
};

const LoginSettingsCard = ({ attributes, setAttributes }) => {
  const { classes } = useStyles();
  const t = useTranslation();

  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [removedFile, setRemovedFile] = useState(null);

  const sidebarEnabled = isSidebarEnabled(attributes);

  useEffect(() => {
    /* فهرست نباید از کش مرورگر/CDN پاسخ بگیرد؛ ?_ همان نقش cache-buster را دارد */
    fetchOrThrow(`api/server/login?_=${Date.now()}`)
      .then((response) => response.json())
      .then(setFiles)
      .catch(() => setFiles([]));
  }, [uploading, removedFile]);

  const setAttribute = (key, value) => {
    const next = { ...attributes };
    if (value == null) {
      delete next[key];
    } else {
      next[key] = value;
    }
    setAttributes(next);
  };

  const handleSidebarSwitch = (event) => {
    setAttribute(SIDEBAR_SWITCH_ATTRIBUTE, event.target.checked);
  };

  const handleFileSelect = useCatch(async (target, platform, file) => {
    if (!file) {
      return;
    }
    const extension = getFileExtension(file.name);
    const allowedExtensions = target === 'header' ? IMAGE_EXTENSIONS : ALLOWED_EXTENSIONS;
    if (!extension || !allowedExtensions.includes(extension)) {
      throw Error(
        target === 'header' ? t('loginSettingsHeaderImageTypeHint') : t('loginSettingsTypeHint'),
      );
    }
    if (file.size > MAX_FILE_SIZE) {
      throw Error(t('loginSettingsTypeHint'));
    }
    const name = `login-${target}-${platform}-${Date.now()}.${extension}`;
    setUploading(true);
    try {
      await fetchOrThrow(`api/server/login/${encodeURIComponent(name)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: file,
      });
      const nextAttributes = {
        ...attributes,
        [loginAttributeFile(target, platform)]: name,
      };
      if (target !== 'header') {
        nextAttributes[loginAttributeType(target, platform)] = 'file';
      }
      setAttributes(nextAttributes);
      setFiles((previousFiles) => [
        { name, size: file.size, date: new Date() },
        ...previousFiles.filter((existing) => existing.name !== name),
      ]);
    } finally {
      setUploading(false);
    }
  });

  const handleRemoveActive = (target, platform) => {
    setAttribute(loginAttributeFile(target, platform), null);
  };

  /* انتخاب فایل از فهرست، نوع پس‌زمینه را هم به «تصویر/ویدیو» برمی‌گرداند تا
     اثر انتخاب بلافاصله در صفحه ورود دیده شود. */
  const handleUseFile = (target, platform, name) => {
    const nextAttributes = {
      ...attributes,
      [loginAttributeFile(target, platform)]: name,
    };
    if (target !== 'header') {
      nextAttributes[loginAttributeType(target, platform)] = 'file';
    }
    setAttributes(nextAttributes);
  };

  const handleFileRemoved = (removed) => {
    if (removed) {
      const nextAttributes = { ...attributes };
      FILE_TARGETS.forEach(({ key: target }) => {
        PLATFORMS.forEach(({ key: platform }) => {
          const attribute = loginAttributeFile(target, platform);
          if (nextAttributes[attribute] === removedFile) {
            delete nextAttributes[attribute];
          }
        });
      });
      setAttributes(nextAttributes);
      setFiles((previousFiles) => previousFiles.filter((file) => file.name !== removedFile));
    }
    setRemovedFile(null);
  };

  const renderHeaderPlatform = (platform) => {
    const activeFile = attributes?.[loginAttributeFile('header', platform)] || null;
    return (
      <Box key={platform} className={classes.targetBlock}>
        <Box className={classes.blockTitle}>
          <Typography variant="subtitle2">
            {t(PLATFORMS.find(({ key }) => key === platform).label)}
          </Typography>
          {activeFile && <Chip size="small" color="success" label={t('loginLoadingActive')} />}
        </Box>
        {activeFile && (
          <>
            <img className={classes.headerPreview} src={loginFileUrl(activeFile)} alt="" />
            <Box className={classes.activeFile}>
              <Typography variant="body2">{t('loginLoadingSelected')}:</Typography>
              <Typography variant="body2" className={classes.fileName}>
                {activeFile}
              </Typography>
              <IconButton
                size="small"
                color="error"
                aria-label={t('loginSettingsRemoveHeaderImage')}
                onClick={() => handleRemoveActive('header', platform)}
              >
                <DeleteIcon fontSize="small" />
              </IconButton>
            </Box>
          </>
        )}
        <FileInput
          placeholder={t('loginSettingsSelectHeaderImage')}
          value={null}
          disabled={uploading}
          onChange={(file) => handleFileSelect('header', platform, file)}
          slotProps={{
            htmlInput: {
              accept: '.png,.jpg,.jpeg,.gif,image/png,image/jpeg,image/gif',
            },
          }}
        />
        {!activeFile && (
          <Typography variant="body2" className={classes.hint}>
            {t('loginSettingsHeaderImageNone')}
          </Typography>
        )}
      </Box>
    );
  };

  const renderPlatformRow = (target, platform) => {
    const activeFile = attributes?.[loginAttributeFile(target, platform)] || null;
    const activeGradient = attributes?.[loginAttributeGradient(target, platform)] || null;
    const gradientMode = attributes?.[loginAttributeType(target, platform)] === 'gradient';
    const hasActive = gradientMode ? Boolean(activeGradient) : Boolean(activeFile);
    return (
      <Box key={platform} className={classes.targetBlock}>
        <Box className={classes.blockTitle}>
          <Typography variant="subtitle2">
            {t(PLATFORMS.find(({ key }) => key === platform).label)}
          </Typography>
          <Box className={classes.modeControls}>
            {hasActive && <Chip size="small" color="success" label={t('loginLoadingActive')} />}
            <ToggleButtonGroup
              exclusive
              size="small"
              value={gradientMode ? 'gradient' : 'file'}
              onChange={(event, next) => {
                if (next) {
                  setAttribute(loginAttributeType(target, platform), next);
                }
              }}
            >
              <ToggleButton value="file">{t('loginSettingsModeFile')}</ToggleButton>
              <ToggleButton value="gradient">{t('loginSettingsModeGradient')}</ToggleButton>
            </ToggleButtonGroup>
          </Box>
        </Box>
        {gradientMode ? (
          <GradientEditor
            value={activeGradient}
            disabled={uploading}
            onChange={(next) => setAttribute(loginAttributeGradient(target, platform), next)}
          />
        ) : (
          <>
            {activeFile && (
              <>
                {isVideoFile(activeFile) ? (
                  <video
                    className={classes.preview}
                    src={loginFileUrl(activeFile)}
                    muted
                    loop
                    autoPlay
                    playsInline
                  />
                ) : (
                  <img className={classes.preview} src={loginFileUrl(activeFile)} alt="" />
                )}
                <Box className={classes.activeFile}>
                  <Typography variant="body2">{t('loginLoadingSelected')}:</Typography>
                  <Typography variant="body2" className={classes.fileName}>
                    {activeFile}
                  </Typography>
                  <IconButton
                    size="small"
                    color="error"
                    onClick={() => handleRemoveActive(target, platform)}
                  >
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </Box>
              </>
            )}
            <FileInput
              placeholder={t('loginSettingsSelect')}
              value={null}
              disabled={uploading}
              onChange={(file) => handleFileSelect(target, platform, file)}
              slotProps={{
                htmlInput: {
                  accept: '.png,.jpg,.jpeg,.gif,.mp4,image/png,image/jpeg,image/gif,video/mp4',
                },
              }}
            />
            {files.length === 0 && !activeFile && (
              <Typography variant="body2" className={classes.hint}>
                {t('loginSettingsNone')}
              </Typography>
            )}
          </>
        )}
      </Box>
    );
  };

  return (
    <SectionCard
      title={
        <>
          <Typography variant="subtitle1">{t('loginSettingsTitle')}</Typography>
        </>
      }
    >
      <Typography variant="body2" className={classes.hint}>
        {t('loginSettingsHelp')}
      </Typography>
      <Typography variant="body2" className={classes.hint}>
        {t('loginSettingsTypeHint')}
      </Typography>

      <Box className={classes.targetBlock}>
        <Box className={classes.blockTitle}>
          <Box className={classes.platformTitle}>
            <WallpaperIcon fontSize="small" />
            <Typography variant="subtitle2">{t('loginSettingsHeaderImage')}</Typography>
          </Box>
        </Box>
        <Typography variant="body2" className={classes.hint}>
          {t('loginSettingsHeaderImageHelp')}
        </Typography>
        {PLATFORMS.map(({ key: platform }) => renderHeaderPlatform(platform))}
      </Box>

      <Box className={classes.switchRow}>
        <FormControlLabel
          control={<Switch checked={sidebarEnabled} onChange={handleSidebarSwitch} />}
          label={t('loginSettingsSidebarSwitch')}
        />
        <Typography variant="body2" className={classes.hint}>
          {t('loginSettingsSidebarSwitchHelp')}
        </Typography>
      </Box>

      <Divider />

      {TARGETS.map(({ key: target, label }) => (
        <Box key={target} className={classes.targetBlock}>
          <Box className={classes.blockTitle}>
            <Box className={classes.platformTitle}>
              <WallpaperIcon fontSize="small" />
              <Typography variant="subtitle2">{t(label)}</Typography>
            </Box>
          </Box>
          {PLATFORMS.map(({ key: platform }) => renderPlatformRow(target, platform))}
        </Box>
      ))}

      <Divider />

      <Box>
        <Box className={classes.blockTitle}>
          <Typography variant="subtitle2">{t('loginLoadingFiles')}</Typography>
        </Box>
        <List disablePadding>
          {files.map((file) => (
            <ListItem
              key={file.name}
              disableGutters
              secondaryAction={
                <Box className={classes.fileActions}>
                  {FILE_TARGETS.flatMap(({ key: target }) =>
                    PLATFORMS.map(({ key: platform }) => (
                      <Button
                        key={`${target}-${platform}`}
                        size="small"
                        disabled={target === 'header' && !IMAGE_EXTENSIONS.includes(getFileExtension(file.name))}
                        onClick={() => handleUseFile(target, platform, file.name)}
                      >
                        {`${t(target === 'paper' ? 'loginSettingsPaperShort' : target === 'sidebar' ? 'loginSettingsSidebarShort' : 'loginSettingsHeaderShort')} - ${t(platform === 'windows' ? 'loginSettingsDesktop' : 'loginSettingsMobile')}`}
                      </Button>
                    )),
                  )}
                  <IconButton size="small" onClick={() => setRemovedFile(file.name)}>
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </Box>
              }
            >
              <ListItemText
                primary={<span className={classes.fileListName}>{file.name}</span>}
                secondary={`${(file.size / (1024 * 1024)).toFixed(2)} MB`}
              />
            </ListItem>
          ))}
          {files.length === 0 && (
            <ListItem disableGutters>
              <ListItemText primary={t('loginSettingsNone')} />
            </ListItem>
          )}
        </List>
      </Box>

      <RemoveDialog
        open={Boolean(removedFile)}
        endpoint="server/login"
        itemId={encodeURIComponent(removedFile || '')}
        onResult={handleFileRemoved}
      />
    </SectionCard>
  );
};

export default LoginSettingsCard;

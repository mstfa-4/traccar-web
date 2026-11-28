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
 * کارت «تنظیمات login» در صفحه تنظیمات/سرور (requirement #3، #4 و #5).
 *
 * - سوییچ «نمایش سایدبار صفحه ورود»: به‌صورت پیش‌فرض خاموش است و در ویژگی
 *   «login.sidebar» ذخیره می‌شود. با فعال کردن آن، بخش سایدبار صفحه ورود
 *   نمایش داده می‌شود و با غیرفعال کردن، حذف می‌شود.
 * - پیش‌زمینه بخش فرم ورود (Paper) و پیش‌زمینه سایدبار صفحه ورود: برای هر
 *   پلتفرم (دسکتاپ / موبایل) می‌توان به‌صورت مجزا فایل PNG، JPG، GIF یا MP4
 *   انتخاب کرد. نام فایل در ویژگی‌های «login.<target>.<platform>.file» ذخیره
 *   می‌شود و خود فایل با سرویس سرور (api/server/login) بارگذاری می‌شود.
 *   ذخیره‌ی نهایی تنظیمات با دکمه «ذخیره»ی خود صفحه انجام می‌شود.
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
const MAX_FILE_SIZE = 25 * 1024 * 1024;

const loginAttributeFile = (target, platform) => `login.${target}.${platform}.file`;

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
}));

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
    if (!extension || !ALLOWED_EXTENSIONS.includes(extension)) {
      throw Error(t('loginSettingsTypeHint'));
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
      setAttribute(loginAttributeFile(target, platform), name);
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

  const handleUseFile = (target, platform, name) => {
    setAttribute(loginAttributeFile(target, platform), name);
  };

  const handleFileRemoved = (removed) => {
    if (removed) {
      TARGETS.forEach(({ key: target }) => {
        PLATFORMS.forEach(({ key: platform }) => {
          const attribute = loginAttributeFile(target, platform);
          if (attributes?.[attribute] === removedFile) {
            setAttribute(attribute, null);
          }
        });
      });
      setFiles((previousFiles) => previousFiles.filter((file) => file.name !== removedFile));
    }
    setRemovedFile(null);
  };

  const renderPlatformRow = (target, platform) => {
    const activeFile = attributes?.[loginAttributeFile(target, platform)];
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
                  {TARGETS.flatMap(({ key: target }) =>
                    PLATFORMS.map(({ key: platform }) => (
                      <Button
                        key={`${target}-${platform}`}
                        size="small"
                        onClick={() => handleUseFile(target, platform, file.name)}
                      >
                        {`${t(target === 'paper' ? 'loginSettingsPaperShort' : 'loginSettingsSidebarShort')} - ${t(platform === 'windows' ? 'loginSettingsDesktop' : 'loginSettingsMobile')}`}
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

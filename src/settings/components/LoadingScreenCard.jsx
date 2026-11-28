import { useEffect, useState } from 'react';
import {
  Typography,
  Button,
  TextField,
  List,
  ListItem,
  ListItemText,
  IconButton,
  Box,
  Chip,
  Alert,
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import PlayCircleIcon from '@mui/icons-material/PlayCircle';
import { makeStyles } from 'tss-react/mui';
import SectionCard from './SectionCard';
import FileInput from '../../common/components/FileInput';
import RemoveDialog from '../../common/components/RemoveDialog';
import { useTranslation } from '../../common/components/LocalizationProvider';
import fetchOrThrow from '../../common/util/fetchOrThrow';
import { useCatch } from '../../reactHelper';
import {
  loadingAttributeFile,
  loadingAttributeDuration,
  isVideoFile,
} from '../../login/loadingScreen';
import { purgeLoadingCache } from '../../common/util/loadingMedia';

const DEFAULT_DURATION_SECONDS = 4.5;
const MIN_DURATION_SECONDS = 0.5;
const MAX_DURATION_SECONDS = 60;

const PLATFORMS = [
  { key: 'windows', label: 'loginLoadingWindows' },
  { key: 'mobile', label: 'loginLoadingMobile' },
];

const useStyles = makeStyles()((theme) => ({
  platformBlock: {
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
  preview: {
    width: '100%',
    maxHeight: 140,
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
  hint: {
    fontSize: '0.75rem',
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
  },
  missingPreview: {
    width: '100%',
    maxHeight: 140,
    minHeight: 72,
    borderRadius: theme.shape.borderRadius,
    border: `1px dashed ${theme.palette.error.main}`,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: theme.palette.error.main,
    fontSize: '0.8rem',
  },
}));

/*
 * کارت «صفحه بارگذاری ورود» در تنظیمات/سرور (requirement #4 و #5).
 *
 * مدیر برای هر پلتفرم (ویندوز / موبایل) یک فایل GIF یا MP4 انتخاب می‌کند؛ فایل
 * با سرویس اختصاصی سرور (api/server/loading) بارگذاری می‌شود و نام آن به همراه
 * مدت پخش (میلی‌ثانیه) در ویژگی‌های سرور ذخیره می‌شود. ذخیره‌ی نهایی با دکمه
 * «ذخیره»ی خود صفحه انجام می‌شود. فایل‌های انتخابی در Cache API مرورگر نگه
 * داشته می‌شوند و پس از تغییر/حذف، نسخه‌ی کش‌شده‌ی قبلی پاک می‌شود.
 *
 * عیب‌یابی 404 (رفع خطای «Failed to load resource: 404»):
 *  - اگر فهرست api/server/loading روی سرور در دسترس نباشد (مثلاً jar سرور بدون
 *    LoadingResource مستقر شده باشد)، به‌جای فهرست خالیِ بی‌صدا، هشدار شفاف
 *    نمایش داده می‌شود.
 *  - اگر ویژگی سرور (loading.*.file) به فایلی اشاره کند که دیگر روی دیسک سرور
 *    نیست (مثلاً پس از استقرار مجدد، مهاجرت یا پاک‌شدن پوشه‌ی data/loading)،
 *    پیش‌نمایش جایگزین با پیام «فایل یافت نشد» می‌شود و دکمه‌ی پاک‌کردن تنظیم
 *    در دسترس است؛ تا دیگر تصویر خراب و خطای کنسول 404 رخ ندهد.
 */
const LoadingScreenCard = ({ attributes, setAttributes }) => {
  const { classes } = useStyles();
  const t = useTranslation();

  const [files, setFiles] = useState([]);
  // وضعیت دسترس‌پذیری سرویس سمت سرور: loading | ok | unavailable
  const [listState, setListState] = useState('loading');
  // وضعیت پوشه ذخیره‌سازی سمت سرور (مسیر دقیق و تعداد فایل‌ها) برای عیب‌یابی 404
  const [storageStatus, setStorageStatus] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [removedFile, setRemovedFile] = useState(null);
  // پلتفرم‌هایی که بارگیری پیش‌نمایش آن‌ها خطا خورده است (فایل روی سرور موجود نیست)
  const [missingPreviews, setMissingPreviews] = useState({});
  const [durations, setDurations] = useState({
    windows: String(DEFAULT_DURATION_SECONDS),
    mobile: String(DEFAULT_DURATION_SECONDS),
  });

  useEffect(() => {
    /*
     * عیب‌یابی 404 (بخش دوم): فهرست فایل‌ها هرگز نباید از کش مرورگر یا CDN (سیاست
     * «SMART» لبه‌های WCDN) پاسخ گرفته شود؛ وگرنه فایل‌هایی که دیگر روی دیسک
     * سرور نیستند به‌صورت «شبح» در این لیست باقی می‌مانند و پیش‌نمایش همان فایل
     * خطای 404 می‌گیرد. پسوند ?_ = timestamp باعث می‌شود هر بار درخواست تازه
     * (cache-miss) به سرور برسد. سرور هم اکنون پاسخ این لیست را با
     * Cache-Control: no-store می‌فرستد.
     */
    const stamp = Date.now();
    fetchOrThrow(`api/server/loading?_=${stamp}`)
      .then((response) => response.json())
      .then((data) => {
        setFiles(data);
        setListState('ok');
      })
      .catch(() => {
        setFiles([]);
        setListState('unavailable');
      });
    // وضعیت پوشه ذخیره‌سازی سرور (مسیر و تعداد فایل) برای تشخیص سریع
    fetchOrThrow(`api/server/loading/status?_=${stamp}`)
      .then((response) => response.json())
      .then(setStorageStatus)
      .catch(() => setStorageStatus(null));
  }, [uploading, removedFile]);

  const windowsDurationAttr = attributes?.[loadingAttributeDuration('windows')];
  const mobileDurationAttr = attributes?.[loadingAttributeDuration('mobile')];

  useEffect(() => {
    setDurations({
      windows: String(
        Number.isFinite(Number(windowsDurationAttr))
          ? Number(windowsDurationAttr) / 1000
          : DEFAULT_DURATION_SECONDS,
      ),
      mobile: String(
        Number.isFinite(Number(mobileDurationAttr))
          ? Number(mobileDurationAttr) / 1000
          : DEFAULT_DURATION_SECONDS,
      ),
    });
    // همگام‌سازی فقط هنگام تغییر مقادیر ذخیره‌شده در تنظیمات سرور
  }, [windowsDurationAttr, mobileDurationAttr]);

  const setAttribute = (key, value) => {
    const next = { ...attributes };
    if (value == null) {
      delete next[key];
    } else {
      next[key] = value;
    }
    setAttributes(next);
  };

  /* فایل تنظیم‌شده در سرور وجود ندارد؟ (فهرست سرور یا خطای پیش‌نمایش) */
  const isFileMissing = (key, activeFile) => {
    if (!activeFile) {
      return false;
    }
    if (missingPreviews[key]) {
      return true;
    }
    if (listState === 'ok') {
      return !files.some((file) => file.name === activeFile);
    }
    return false;
  };

  const handlePreviewError = (key) => {
    setMissingPreviews((previous) => ({ ...previous, [key]: true }));
  };

  const handlePreviewLoad = (key) => {
    setMissingPreviews((previous) => {
      if (!previous[key]) {
        return previous;
      }
      const next = { ...previous };
      delete next[key];
      return next;
    });
  };

  const handleDurationChange = (platform, value) => {
    setDurations((previous) => ({ ...previous, [platform]: value }));
    const seconds = Number(value);
    if (
      Number.isFinite(seconds) &&
      seconds >= MIN_DURATION_SECONDS &&
      seconds <= MAX_DURATION_SECONDS
    ) {
      setAttribute(loadingAttributeDuration(platform), Math.round(seconds * 1000));
    }
  };

  const handleFileSelect = useCatch(async (platform, file) => {
    if (!file) {
      return;
    }
    const extension = file.name.toLowerCase().endsWith('.mp4') ? 'mp4' : 'gif';
    if (file.size > 25 * 1024 * 1024) {
      throw Error(t('loginLoadingTypeHint'));
    }
    const name = `loading-${platform}-${Date.now()}.${extension}`;
    setUploading(true);
    try {
      await fetchOrThrow(`api/server/loading/${encodeURIComponent(name)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: file,
      });
      // پاک‌کردن نسخه‌ی کش‌شده‌ی فایل قبلی پس از تغییر
      const previous = attributes?.[loadingAttributeFile(platform)];
      if (previous && previous !== name) {
        await purgeLoadingCache(previous);
      }
      setAttribute(loadingAttributeFile(platform), name);
      handlePreviewLoad(platform);
      setFiles((previousFiles) => [
        { name, size: file.size, date: new Date() },
        ...previousFiles.filter((existing) => existing.name !== name),
      ]);
    } finally {
      setUploading(false);
    }
  });

  const handleRemoveActive = async (platform) => {
    const previous = attributes?.[loadingAttributeFile(platform)];
    if (previous) {
      await purgeLoadingCache(previous);
    }
    setAttribute(loadingAttributeFile(platform), null);
    handlePreviewLoad(platform);
  };

  const handleUseFile = (platform, name) => {
    setAttribute(loadingAttributeFile(platform), name);
  };

  const handleFileRemoved = (removed) => {
    if (removed) {
      PLATFORMS.forEach(({ key }) => {
        if (attributes?.[loadingAttributeFile(key)] === removedFile) {
          purgeLoadingCache(removedFile);
          setAttribute(loadingAttributeFile(key), null);
        }
      });
      setFiles((previousFiles) => previousFiles.filter((file) => file.name !== removedFile));
    }
    setRemovedFile(null);
  };

  return (
    <SectionCard
      title={
        <>
          <Typography variant="subtitle1">{t('loginLoadingTitle')}</Typography>
        </>
      }
    >
      <Typography variant="body2" className={classes.hint}>
        {t('loginLoadingHelp')}
      </Typography>
      <Typography variant="body2" className={classes.hint}>
        {t('loginLoadingTypeHint')}
      </Typography>
      {listState === 'unavailable' && (
        <Alert severity="error">{t('loginLoadingServiceUnavailable')}</Alert>
      )}
      {PLATFORMS.map(({ key, label }) => {
        const activeFile = attributes?.[loadingAttributeFile(key)];
        const fileMissing = isFileMissing(key, activeFile);
        return (
          <Box key={key} className={classes.platformBlock}>
            <Box className={classes.blockTitle}>
              <Typography variant="subtitle2">{t(label)}</Typography>
              {activeFile && <Chip size="small" color="success" label={t('loginLoadingActive')} />}
            </Box>
            {activeFile && (
              <Box className={classes.activeFile}>
                {fileMissing ? (
                  <Box className={classes.missingPreview}>{t('loginLoadingFileMissing')}</Box>
                ) : isVideoFile(activeFile) ? (
                  <video
                    className={classes.preview}
                    src={`api/server/loading/${encodeURIComponent(activeFile)}`}
                    muted
                    loop
                    autoPlay
                    playsInline
                    onError={() => handlePreviewError(key)}
                  />
                ) : (
                  <img
                    className={classes.preview}
                    src={`api/server/loading/${encodeURIComponent(activeFile)}`}
                    alt=""
                    onError={() => handlePreviewError(key)}
                    onLoad={() => handlePreviewLoad(key)}
                  />
                )}
              </Box>
            )}
            {fileMissing && (
              <Alert
                severity="warning"
                action={
                  <Button color="inherit" size="small" onClick={() => handleRemoveActive(key)}>
                    {t('loginLoadingClearSetting')}
                  </Button>
                }
              >
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {t('loginLoadingFileMissing')}
                </Typography>
                <Typography variant="body2" sx={{ direction: 'ltr', wordBreak: 'break-all' }}>
                  {activeFile}
                </Typography>
                <Typography variant="body2">{t('loginLoadingFileMissingHint')}</Typography>
              </Alert>
            )}
            {activeFile && !fileMissing && (
              <Box className={classes.activeFile}>
                <Typography variant="body2">{t('loginLoadingSelected')}:</Typography>
                <Typography variant="body2" className={classes.fileName}>
                  {activeFile}
                </Typography>
                <IconButton size="small" color="error" onClick={() => handleRemoveActive(key)}>
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Box>
            )}
            <FileInput
              placeholder={t('loginLoadingSelect')}
              value={null}
              disabled={uploading}
              onChange={(file) => handleFileSelect(key, file)}
              slotProps={{
                htmlInput: {
                  accept: '.gif,.mp4,image/gif,video/mp4',
                },
              }}
            />
            <TextField
              type="number"
              label={t('loginLoadingDuration')}
              helperText={t('loginLoadingDurationHelp')}
              value={durations[key]}
              onChange={(event) => handleDurationChange(key, event.target.value)}
              inputProps={{ min: MIN_DURATION_SECONDS, max: MAX_DURATION_SECONDS, step: 0.5 }}
            />
          </Box>
        );
      })}
      <Box>
        <Box className={classes.blockTitle}>
          <Typography variant="subtitle2">{t('loginLoadingFiles')}</Typography>
          <PlayCircleIcon fontSize="small" />
        </Box>
        {storageStatus && (
          <Typography variant="body2" className={classes.hint}>
            {t('loginLoadingServerPath')}{' '}
            <span style={{ direction: 'ltr', unicodeBidi: 'embed', wordBreak: 'break-all' }}>
              {storageStatus.path}
            </span>
            {` (${storageStatus.fileCount})`}
          </Typography>
        )}
        {storageStatus && storageStatus.fileCount === 0 && (
          <Alert severity="info">{t('loginLoadingFolderEmpty')}</Alert>
        )}
        <List disablePadding>
          {files.map((file) => (
            <ListItem
              key={file.name}
              disableGutters
              secondaryAction={
                <Box className={classes.fileActions}>
                  <Button size="small" onClick={() => handleUseFile('windows', file.name)}>
                    {t('loginLoadingWindows')}
                  </Button>
                  <Button size="small" onClick={() => handleUseFile('mobile', file.name)}>
                    {t('loginLoadingMobile')}
                  </Button>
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
              <ListItemText primary={t('loginLoadingNone')} />
            </ListItem>
          )}
        </List>
      </Box>
      <RemoveDialog
        open={Boolean(removedFile)}
        endpoint="server/loading"
        itemId={encodeURIComponent(removedFile || '')}
        onResult={handleFileRemoved}
      />
    </SectionCard>
  );
};

export default LoadingScreenCard;

import { useEffect, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Collapse,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormControlLabel,
  IconButton,
  InputAdornment,
  LinearProgress,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import RocketLaunchIcon from '@mui/icons-material/RocketLaunch';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import TerminalIcon from '@mui/icons-material/Terminal';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutlineOutlined';
import SectionCard from './SectionCard';
import { messagesActions } from '../../store';
import fetchOrThrow from '../../common/util/fetchOrThrow';
import { formatTime } from '../../common/util/formatter';

/*
 * کارت «به‌روزرسانی سرور (استقرار مجدد)» در صفحه /settings/server
 * (requirement #1):
 *
 * فقط کاربر مدیر اصلی (user id 1) این کارت را می‌بیند (ServerPage شرط رندر و
 * همه endpointهای سرور DeployResource هر دو سمت محدودسازی را اعمال می‌کنند).
 * دکمه شروع، دقیقاً همان اجرای «bash ~/traccar*deploy.sh» در ترمینال را روی
 * سرور انجام می‌دهد؛ چون سرویس traccar با کاربر غیر ریشه اجرا می‌شود، کاربر
 * رمز root را در همین دیالوگ وارد می‌کند. رمز فقط در همین یک درخواست POST به
 * سرور می‌رود و آنجا مستقیم به stdin فرآیند sudo تزریق می‌شود؛ روی دیسک، در
 * لاگ و در پاسخ API هرگز ذخیره نمی‌شود و پس از هر اجرا دوباره پرسیده می‌شود.
 *
 * پیشرفت زنده: هر ۲.۵ ثانیه وضعیت از api/server/deploy/status خوانده می‌شود
 * (نوار درصد + فاز + تکه‌ای از لاگ اسکریپت). در گام «توقف سرویس» API برای
 * چند دقیقه در دسترس نیست؛ حلقه وضعیت خطاهای شبکه را می‌پذیرد، پیام «در انتظار
 * بازگشت سرویس» نشان می‌دهد و پس از بالا آمدن دوباره سرور، ادامه پیشرفت را
 * از فایل وضعیت پایدارشده روی دیسک برمی‌گرداند.
 */

const POLL_INTERVAL_MS = 2500;
const WAIT_AFTER_ERROR_MS = 3000;
const MAX_DOWNTIME_MS = 20 * 60 * 1000;

const ServerDeployCard = () => {
  const dispatch = useDispatch();

  const [preflight, setPreflight] = useState(null);
  const [live, setLive] = useState(null);
  const [starting, setStarting] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [actionError, setActionError] = useState('');
  const [waitingForServer, setWaitingForServer] = useState(false);
  const [logExpanded, setLogExpanded] = useState(false);
  const downtimeStartRef = useRef(0);
  const logBoxRef = useRef(null);

  const loadPreflight = async () => {
    const response = await fetchOrThrow('api/server/deploy/preflight');
    setPreflight(await response.json());
  };

  useEffect(() => {
    loadPreflight().catch((error) => setActionError(error.message));
  }, []);

  const deployStatus = live?.status;
  const deployRunning = starting || deployStatus === 'running';

  useEffect(() => {
    if (!deployRunning) {
      return undefined;
    }
    let active = true;
    let timer = 0;
    const poll = async () => {
      if (!active) return;
      try {
        const response = await fetchOrThrow('api/server/deploy/status');
        const data = await response.json();
        if (!active) return;
        setLive(data);
        setWaitingForServer(false);
        downtimeStartRef.current = 0;
        if (data.status === 'running') {
          timer = window.setTimeout(poll, POLL_INTERVAL_MS);
        } else {
          // پایان فرآیند: پیش‌شرط‌ها و وضعیت کارت تازه شود
          loadPreflight().catch(() => {});
        }
      } catch {
        if (!active) return;
        // سرور در میانه deploy (توقف/اجرای مجدد سرویس) در دسترس نیست؛
        // صبورانه تلاش می‌کنیم تا سرویس دوباره بالا بیاید.
        if (!downtimeStartRef.current) {
          downtimeStartRef.current = Date.now();
        }
        setWaitingForServer(true);
        if (Date.now() - downtimeStartRef.current > MAX_DOWNTIME_MS) {
          setLive((previous) => ({
            ...(previous || {}),
            status: 'unknown',
            message:
              'پاسخی از سرور دریافت نشد؛ وضعیت به‌روزرسانی را پس از چند دقیقه با بازکردن دوباره صفحه بررسی کنید.',
          }));
          setWaitingForServer(false);
          downtimeStartRef.current = 0;
          return;
        }
        timer = window.setTimeout(poll, WAIT_AFTER_ERROR_MS);
      }
    };
    poll();
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [deployRunning]);

  useEffect(() => {
    if (logExpanded && logBoxRef.current) {
      logBoxRef.current.scrollTop = logBoxRef.current.scrollHeight;
    }
  }, [logExpanded, live?.log]);

  const openDialog = async () => {
    setActionError('');
    setPassword('');
    setShowPassword(false);
    setAcknowledged(false);
    setDialogOpen(true);
    try {
      await loadPreflight();
    } catch (error) {
      setActionError(error.message);
    }
  };

  const closeDialog = () => {
    if (!starting) {
      setDialogOpen(false);
    }
  };

  const handleStart = async () => {
    setStarting(true);
    setActionError('');
    try {
      const response = await fetchOrThrow('api/server/deploy/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rootPassword: password }),
      });
      const data = await response.json();
      setLive(data);
      setDialogOpen(false);
      setPassword('');
      setLogExpanded(true);
      dispatch(
        messagesActions.push({
          message: 'به‌روزرسانی سرور آغاز شد؛ پیشرفت در همین کارت نمایش داده می‌شود',
          severity: 'success',
        }),
      );
    } catch (error) {
      setActionError(error.message || 'شروع به‌روزرسانی ناموفق بود');
    } finally {
      setStarting(false);
    }
  };

  const statusLabel = () => {
    switch (deployStatus) {
      case 'running':
        return waitingForServer
          ? 'سرویس در حال راه‌اندازی مجدد است؛ در انتظار بازگشت سرور…'
          : live?.message || 'در حال به‌روزرسانی سرور…';
      case 'success':
        return 'به‌روزرسانی با موفقیت کامل شد';
      case 'failed':
        return live?.message || 'به‌روزرسانی ناموفق بود';
      case 'unknown':
        return live?.message || 'وضعیت به‌روزرسانی نامشخص است';
      default:
        return null;
    }
  };

  const lastFinished = preflight?.lastFinishedAt;
  const lastStatus = preflight?.lastStatus;
  const lastMessage = preflight?.lastMessage;
  const scriptModified = preflight?.scriptModified;

  return (
    <SectionCard
      title={
        <Stack direction="row" alignItems="center" spacing={1}>
          <RocketLaunchIcon fontSize="small" color="primary" />
          <Typography variant="subtitle1">به‌روزرسانی سرور (استقرار مجدد)</Typography>
        </Stack>
      }
    >
      <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.9 }}>
        اجرای دقیق همان دستور «bash ~/traccar*deploy.sh» سرور، از طریق رابط کاربری: دریافت آخرین
        نسخه سرور و رابط وب از مخزن، بیلد کامل، توقف موقت سرویس، جایگزینی فایل‌ها و اجرای مجدد. فقط
        مدیر اصلی (کاربر شماره ۱) به این عملیات دسترسی دارد و برای اجرا، رمز root در هر بار از شما
        پرسیده می‌شود.
      </Typography>

      <Stack spacing={1}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
          <Typography variant="body2">
            {'اسکریپت: '}
            <b dir="ltr" style={{ unicodeBidi: 'embed' }}>
              {preflight?.scriptPath || 'یافت نشد'}
            </b>
          </Typography>
          {scriptModified ? (
            <Typography variant="caption" color="text.secondary">
              {`آخرین تغییر اسکریپت: ${formatTime(scriptModified, 'seconds')}`}
            </Typography>
          ) : null}
        </Box>
        {lastFinished && (
          <Typography variant="body2" color="text.secondary">
            {'آخرین به‌روزرسانی از رابط کاربری: '}
            {lastStatus === 'success' ? (
              <b style={{ color: 'success.main' }}>موفق</b>
            ) : (
              <b style={{ color: 'error.main' }}>ناموفق</b>
            )}
            {` — ${formatTime(lastFinished, 'seconds')}`}
            {lastMessage ? ` (${lastMessage})` : ''}
          </Typography>
        )}
        {preflight && !preflight.scriptFound && (
          <Alert severity="error" icon={<ErrorOutlineIcon fontSize="inherit" />}>
            اسکریپت استقرار (traccar*deploy.sh) در مسیر خانگی کاربر سرویس، ‎/root‎ یا ‎/home/*‎ پیدا
            نشد؛ امکان به‌روزرسانی وجود ندارد.
          </Alert>
        )}
        {preflight && preflight.scriptFound && !preflight.canElevate && (
          <Alert severity="error" icon={<ErrorOutlineIcon fontSize="inherit" />}>
            ابزار sudo یا systemd-run روی سرور یافت نشد؛ اجرای به‌روزرسانی از رابط کاربری ممکن نیست.
          </Alert>
        )}
        {preflight && preflight.scriptFound && preflight.canElevate && !preflight.javaHomeFound && (
          <Alert severity="warning" icon={<ErrorOutlineIcon fontSize="inherit" />}>
            هیچ JDK (javac) روی سرور پیدا نشد؛ مرحله بیلد سرور (gradle) ممکن است شکست بخورد.
          </Alert>
        )}
        {preflight && preflight.scriptFound && preflight.canElevate && !preflight.npmFound && (
          <Alert severity="warning" icon={<ErrorOutlineIcon fontSize="inherit" />}>
            npm یافت نشد؛ مرحله بیلد رابط وب ممکن است شکست بخورد.
          </Alert>
        )}
        {preflight?.backupRunning && (
          <Alert severity="warning" icon={<ErrorOutlineIcon fontSize="inherit" />}>
            در حال حاضر بکاپ دستی در حال اجراست؛ تا پایان آن امکان شروع به‌روزرسانی وجود ندارد.
          </Alert>
        )}
      </Stack>

      {deployRunning && (
        <Box
          sx={{
            p: 1.5,
            borderRadius: 2,
            border: '1px solid',
            borderColor: 'primary.main',
            bgcolor: (theme) => alpha(theme.palette.primary.main, 0.06),
          }}
        >
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            spacing={1}
            sx={{ mb: 1 }}
          >
            <Typography variant="body2" fontWeight={700}>
              {statusLabel()}
            </Typography>
            <Typography variant="body2" fontWeight={800}>
              {`${(live?.progress ?? 0).toLocaleString('fa-IR')}٪`}
            </Typography>
          </Stack>
          <LinearProgress
            variant={waitingForServer ? 'indeterminate' : 'determinate'}
            value={waitingForServer ? undefined : (live?.progress ?? 0)}
          />
          <Button
            size="small"
            startIcon={<TerminalIcon />}
            onClick={() => setLogExpanded((value) => !value)}
            sx={{ mt: 1 }}
          >
            {logExpanded ? 'بستن گزارش زنده' : 'نمایش گزارش زنده'}
          </Button>
          <Collapse in={logExpanded}>
            <Box
              ref={logBoxRef}
              dir="ltr"
              sx={{
                mt: 1,
                p: 1,
                maxHeight: 220,
                overflow: 'auto',
                borderRadius: 1.5,
                bgcolor: 'background.default',
                border: '1px solid',
                borderColor: 'divider',
                fontFamily: 'monospace',
                fontSize: 12,
                lineHeight: 1.7,
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                /* dir="ltr" است؛ افزونهٔ RTL ایموشن مقادیر فیزیکی مثل
                 * textAlign را وارونه می‌کند، پس صریحاً تنظیمش نمی‌کنیم. */
              }}
            >
              {live?.log || 'گزارشی هنوز ثبت نشده است…'}
            </Box>
          </Collapse>
        </Box>
      )}

      {deployStatus === 'success' && (
        <Alert
          severity="success"
          icon={<CheckCircleIcon fontSize="inherit" />}
          action={
            <Button color="inherit" size="small" onClick={() => window.location.reload()}>
              بارگذاری مجدد صفحه
            </Button>
          }
        >
          به‌روزرسانی کامل شد. اگر نسخه جدیدی از رابط وب منتشر شده باشد، مرورگر پس از بارگذاری مجدد
          آن را دریافت می‌کند.
        </Alert>
      )}
      {deployStatus === 'failed' && <Alert severity="error">{statusLabel()}</Alert>}
      {deployStatus === 'unknown' && <Alert severity="warning">{statusLabel()}</Alert>}
      {actionError && (
        <Alert severity="error" onClose={() => setActionError('')}>
          {actionError}
        </Alert>
      )}

      {!deployRunning && (
        <Box>
          <Button
            variant="contained"
            color="primary"
            startIcon={<RocketLaunchIcon />}
            onClick={openDialog}
            disabled={Boolean(preflight && (!preflight.scriptFound || !preflight.canElevate))}
          >
            شروع به‌روزرسانی سرور
          </Button>
        </Box>
      )}

      <Dialog open={dialogOpen} onClose={closeDialog} maxWidth="sm" fullWidth>
        <DialogTitle>به‌روزرسانی سرور از رابط کاربری</DialogTitle>
        <DialogContent>
          <DialogContentText component="div" sx={{ mb: 2 }}>
            <Typography variant="body2" paragraph>
              این عملیات معادل اجرای «bash ~/traccar*deploy.sh» است و طی آن:
            </Typography>
            <Typography variant="body2" component="div" sx={{ pr: 2, lineHeight: 2 }}>
              {'۱. آخرین نسخه سرور و رابط وب از مخزن دریافت و بیلد می‌شود (چند دقیقه).'}
              <br />
              {'۲. سرویس traccar برای جایگزینی فایل‌ها موقتاً متوقف می‌شود (قطعی کوتاه).'}
              <br />
              {'۳. سرویس دوباره اجرا و سلامت آن بررسی می‌شود.'}
            </Typography>
          </DialogContentText>
          <Alert severity="warning" sx={{ mb: 2 }}>
            تا پایان عملیات این صفحه را نبندید؛ حتی اگر صفحه بسته شود، فرآیند روی سرور ادامه می‌یابد
            و با بازکردن دوباره صفحه، وضعیت آن در همین کارت نمایش داده می‌شود.
          </Alert>
          <TextField
            autoFocus
            fullWidth
            type={showPassword ? 'text' : 'password'}
            label="رمز root سرور"
            helperText="رمز فقط برای همین اجرا استفاده می‌شود؛ ذخیره یا لاگ نمی‌شود."
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={starting}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <Tooltip title={showPassword ? 'پنهان‌کردن رمز' : 'نمایش رمز'}>
                      <IconButton
                        onClick={() => setShowPassword((value) => !value)}
                        edge="start"
                        size="small"
                      >
                        {showPassword ? (
                          <VisibilityOff fontSize="small" />
                        ) : (
                          <Visibility fontSize="small" />
                        )}
                      </IconButton>
                    </Tooltip>
                  </InputAdornment>
                ),
              },
            }}
          />
          <FormControlLabel
            sx={{ mt: 1.5, alignItems: 'flex-start' }}
            control={
              <Switch
                checked={acknowledged}
                onChange={(event) => setAcknowledged(event.target.checked)}
                disabled={starting}
              />
            }
            label="متوجه‌ام؛ سرویس به‌صورت موقت متوقف می‌شود و به‌روزرسانی بلافاصله شروع می‌شود."
          />
          {actionError && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {actionError}
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={closeDialog} disabled={starting}>
            انصراف
          </Button>
          <Button
            onClick={handleStart}
            color="primary"
            variant="contained"
            disabled={starting || !password || !acknowledged}
            startIcon={
              starting ? <CircularProgress size={16} color="inherit" /> : <RocketLaunchIcon />
            }
          >
            {starting ? 'در حال شروع…' : 'شروع به‌روزرسانی'}
          </Button>
        </DialogActions>
      </Dialog>
    </SectionCard>
  );
};

export default ServerDeployCard;

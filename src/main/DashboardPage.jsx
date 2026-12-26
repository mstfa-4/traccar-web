import { useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Badge,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  InputAdornment,
  LinearProgress,
  MenuItem,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import { makeStyles } from 'tss-react/mui';
import SearchIcon from '@mui/icons-material/Search';
import FileDownloadIcon from '@mui/icons-material/FileDownload';
import CloseIcon from '@mui/icons-material/Close';
import VisibilityIcon from '@mui/icons-material/Visibility';
import AssessmentIcon from '@mui/icons-material/Assessment';
import NoteAltIcon from '@mui/icons-material/NoteAlt';
import SaveIcon from '@mui/icons-material/Save';
import PersonIcon from '@mui/icons-material/Person';
import ScheduleIcon from '@mui/icons-material/Schedule';
import DirectionsCarIcon from '@mui/icons-material/DirectionsCar';
import WorkspacesIcon from '@mui/icons-material/Workspaces';
import SimCardIcon from '@mui/icons-material/SimCard';
import PinIcon from '@mui/icons-material/Pin';
import MemoryIcon from '@mui/icons-material/Memory';
import FiberManualRecordIcon from '@mui/icons-material/FiberManualRecord';
import SpeedIcon from '@mui/icons-material/Speed';
import UpdateIcon from '@mui/icons-material/Update';
import LocationOnIcon from '@mui/icons-material/LocationOn';
import EventIcon from '@mui/icons-material/Event';
import PowerIcon from '@mui/icons-material/Power';
import CellTowerIcon from '@mui/icons-material/CellTower';
import SignalCellularAltIcon from '@mui/icons-material/SignalCellularAlt';
import RouteIcon from '@mui/icons-material/Route';
import MovingIcon from '@mui/icons-material/Moving';
import PauseCircleIcon from '@mui/icons-material/PauseCircle';
import TimerIcon from '@mui/icons-material/Timer';
import LocalParkingIcon from '@mui/icons-material/LocalParking';
import CloudOffIcon from '@mui/icons-material/CloudOff';
import BatteryFullIcon from '@mui/icons-material/BatteryFull';
import Battery60Icon from '@mui/icons-material/Battery60';
import Battery20Icon from '@mui/icons-material/Battery20';
import BatteryChargingFullIcon from '@mui/icons-material/BatteryChargingFull';
import BatteryCharging60Icon from '@mui/icons-material/BatteryCharging60';
import BatteryCharging20Icon from '@mui/icons-material/BatteryCharging20';
import { devicesActions, groupsActions, sessionActions } from '../store';
import { useAsyncTask } from '../reactHelper';
import { useTranslation } from '../common/components/LocalizationProvider';
import {
  formatDeviceStatus,
  formatDeviceTime,
  formatDistance,
  formatDuration,
  formatSpeed,
  formatTime,
  formatVoltage,
  getDeviceStatusColor,
} from '../common/util/formatter';
import { useAdministrator, useRestriction } from '../common/util/permissions';
import { useFirstEnabledReport } from '../common/util/reportPermissions';
import { useUiPermission } from '../common/util/uiPermissions';
import { useAttributePreference } from '../common/util/preferences';
import { tehranDayStartAsUtc, tehranNowAsUtc } from '../common/util/tehranTime';
import { PaginationFooterRow, useTablePagination } from '../common/components/TablePagination';
import BottomMenu from '../common/components/BottomMenu';
import useFeatures from '../common/util/useFeatures';
import fetchOrThrow from '../common/util/fetchOrThrow';
import exportExcel from '../common/util/exportExcel';
import {
  deviceCategoryKeys,
  deviceCategoryColorKeys,
  deviceCategoryCounts,
  categoryMatches,
  deviceStatusKeys,
  resolveDeviceStatus,
} from './deviceCategories';

const CATEGORY_TRANSLATIONS = {
  all: 'deviceCategoryAll',
  online: 'deviceCategoryOnline',
  moving: 'deviceCategoryMoving',
  engineOff: 'deviceCategoryEngineOff',
  idle: 'deviceCategoryIdle',
  disconnected: 'deviceCategoryDisconnected',
  noPosition: 'deviceCategoryNoPosition',
  neverPositioned: 'deviceCategoryNeverPositioned',
};

const useStyles = makeStyles()((theme) => ({
  root: {
    height: '100dvh',
    maxHeight: '100dvh',
    minHeight: 0,
    minWidth: 0,
    boxSizing: 'border-box',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    // The bottom navigation is fixed-position; reserve its height so it never
    // overlays the table or device detail panel.
    paddingBottom: 'calc(78px + env(safe-area-inset-bottom, 0px))',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1),
    margin: theme.spacing(0.75, 0.85, 0),
    padding: theme.spacing(0.75, 1.1),
    flexWrap: 'wrap',
    flex: '0 0 auto',
    borderRadius: 18,
    border: `1px solid ${alpha(theme.palette.primary.main, 0.18)}`,
    background: `linear-gradient(125deg, ${alpha(theme.palette.primary.main, 0.13)}, ${alpha(theme.palette.background.paper, 0.96)} 56%, ${alpha(theme.palette.secondary.main, 0.07)})`,
    boxShadow: `0 8px 26px ${alpha(theme.palette.primary.main, 0.08)}, 0 2px 8px rgba(15, 23, 42, 0.04)`,
    '& .MuiInputBase-root': {
      minHeight: 36,
      borderRadius: 10,
      backgroundColor: alpha(theme.palette.background.paper, 0.76),
    },
    '& .MuiInputBase-input': {
      fontSize: '0.76rem',
      /* خوانایی بهتر متن و برچسب شناور فیلدها روی موبایل (requirement #1) */
      [theme.breakpoints.down('sm')]: {
        fontSize: '0.84rem',
      },
    },
    [theme.breakpoints.down('sm')]: {
      gap: theme.spacing(0.5),
      margin: theme.spacing(0.65, 0.65, 0),
      padding: theme.spacing(0.8, 0.9),
      borderRadius: 15,
    },
  },
  title: {
    fontWeight: 900,
    fontSize: '0.92rem',
    letterSpacing: '-0.02em',
    color: theme.palette.text.primary,
    marginInlineEnd: theme.spacing(0.5),
    whiteSpace: 'nowrap',
  },
  searchField: {
    minWidth: 130,
    flex: '1 1 190px',
    maxWidth: 420,
    '& .MuiInputBase-input': {
      fontSize: '0.76rem',
      [theme.breakpoints.down('sm')]: {
        fontSize: '0.84rem',
      },
    },
    [theme.breakpoints.down('sm')]: {
      minWidth: 110,
      flexBasis: '100%',
      order: 3,
    },
  },
  filterField: {
    minWidth: 105,
    maxWidth: 180,
    flex: '0 1 145px',
    '& .MuiInputBase-input': {
      fontSize: '0.75rem',
      [theme.breakpoints.down('sm')]: {
        fontSize: '0.84rem',
      },
    },
    [theme.breakpoints.down('sm')]: {
      minWidth: 0,
      flex: '1 1 0',
      maxWidth: 'none',
      order: 4,
    },
  },
  chipsRow: {
    display: 'flex',
    flexWrap: 'nowrap',
    alignItems: 'center',
    gap: theme.spacing(0.5),
    minHeight: 31,
    flex: '0 0 auto',
    padding: theme.spacing(0.35, 1.25),
    overflowX: 'auto',
    overflowY: 'hidden',
    scrollbarWidth: 'none',
    '&::-webkit-scrollbar': {
      display: 'none',
    },
    /*
     * لبه‌های ردیف فیلترها به‌صورت محو نمایش داده می‌شوند تا معلوم شود
     * آیتم‌های بیشتری در ادامه (اسکرول افقی) وجود دارد (requirement #1).
     */
    maskImage:
      'linear-gradient(to left, transparent 0, black 22px, black calc(100% - 22px), transparent 100%)',
    WebkitMaskImage:
      'linear-gradient(to left, transparent 0, black 22px, black calc(100% - 22px), transparent 100%)',
    '& .MuiChip-root': {
      height: 24,
      flexShrink: 0,
      fontSize: '0.68rem',
      fontWeight: 700,
      borderRadius: 999,
      border: `1px solid ${theme.palette.glass.hairline}`,
      backgroundColor: alpha(theme.palette.background.paper, 0.58),
      /*
       * فیلترهای دسته‌بندی روی موبایل بلندتر و راحت‌تر برای لمس هستند
       * (requirement #1 - ریسپانسیو).
       */
      [theme.breakpoints.down('sm')]: {
        height: 30,
        fontSize: '0.7rem',
      },
    },
    '& .MuiChip-label': {
      px: 1,
    },
    '& .MuiChip-icon': {
      width: 7,
      height: 7,
      marginInlineStart: 7,
      marginInlineEnd: -2,
    },
  },
  /*
   * تقسیم فضای پیشخوان با نسبت دقیق ۶۰/۴۰: جدول دستگاه‌ها ۶۰ درصد و پنل
   * کارت‌های مشخصات ۴۰ درصد از فضای محتوای قابل‌استفاده را می‌گیرند.
   * در نمایشگرهای کوچک، دو بخش به‌صورت عمودی و تمام‌عرض چیده می‌شوند.
   */
  contentRow: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 3fr) minmax(0, 2fr)',
    alignItems: 'stretch',
    gap: theme.spacing(0.85),
    flex: '1 1 0',
    minHeight: 0,
    minWidth: 0,
    overflow: 'hidden',
    padding: theme.spacing(0.25, 1, 0.75),
    [theme.breakpoints.down('lg')]: {
      padding: theme.spacing(0.25, 0.75, 0.5),
    },
    // On compact screens the table and details share the available height;
    // each panel scrolls internally instead of scrolling the whole page.
    [theme.breakpoints.down('md')]: {
      gridTemplateColumns: 'minmax(0, 1fr)',
      gridTemplateRows: 'minmax(0, 1.05fr) minmax(0, 0.95fr)',
      overflow: 'hidden',
      gap: theme.spacing(0.75),
    },
  },
  tableSide: {
    width: '100%',
    minWidth: 0,
    minHeight: 0,
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  },
  panelSide: {
    width: '100%',
    minWidth: 0,
    minHeight: 0,
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  },
  glassCard: {
    display: 'flex',
    flexDirection: 'column',
    minHeight: 0,
    borderRadius: 16,
    backgroundImage: 'none',
    backgroundColor: alpha(theme.palette.glass.base, 0.55),
    backdropFilter: 'blur(18px) saturate(180%)',
    WebkitBackdropFilter: 'blur(18px) saturate(180%)',
    border: `1px solid ${theme.palette.glass.hairline}`,
    boxShadow: `0 12px 30px ${alpha(theme.palette.primary.main, 0.07)}, 0 3px 12px rgba(15, 23, 42, 0.045)`,
    overflow: 'hidden',
  },
  tableScroll: {
    flex: '1 1 0',
    overflow: 'auto',
    minHeight: 0,
    maxHeight: '100%',
    overscrollBehavior: 'contain',
  },
  headerCell: {
    fontWeight: 700,
    whiteSpace: 'normal',
    color: theme.palette.text.secondary,
    fontSize: '0.7rem',
    padding: theme.spacing(0.55, 0.7),
    lineHeight: 1.4,
  },
  bodyCell: {
    fontSize: '0.7rem',
    whiteSpace: 'normal',
    overflowWrap: 'break-word',
    wordBreak: 'break-word',
    paddingTop: theme.spacing(0.4),
    paddingBottom: theme.spacing(0.4),
    paddingInline: theme.spacing(0.6),
    lineHeight: 1.35,
  },
  rowNumberCell: {
    color: theme.palette.text.secondary,
    fontVariantNumeric: 'tabular-nums',
  },
  imeiCell: {
    fontVariantNumeric: 'tabular-nums',
    direction: 'ltr',
    textAlign: 'end',
    overflowWrap: 'break-word',
  },
  phoneCell: {
    fontVariantNumeric: 'tabular-nums',
    direction: 'ltr',
    textAlign: 'end',
  },
  statusCell: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(0.5),
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: '50%',
    flexShrink: 0,
  },
  actionCell: {
    width: 1,
    whiteSpace: 'nowrap',
  },
  rowDisabled: {
    opacity: 0.5,
  },
  selectedRow: {
    backgroundColor: alpha(theme.palette.primary.main, 0.09),
    '& > *': {
      borderInlineStart: `3px solid ${theme.palette.primary.main}`,
    },
  },
  clickableRow: {
    cursor: 'pointer',
  },
  emptyCell: {
    color: theme.palette.text.secondary,
    textAlign: 'center',
    padding: theme.spacing(1.5),
    fontSize: '0.72rem',
  },
  subtitle: {
    color: theme.palette.text.secondary,
    fontSize: '0.75rem',
    whiteSpace: 'nowrap',
    [theme.breakpoints.down('sm')]: {
      fontSize: '0.7rem',
    },
  },
  /*
   * پنل مشخصات دستگاه (سمت چپ پیشخوان)
   */
  panelHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(0.75),
    padding: theme.spacing(0.8, 1),
    flex: '0 0 auto',
    borderBottom: `1px solid ${theme.palette.glass.hairline}`,
    background: `linear-gradient(120deg, ${alpha(theme.palette.primary.main, 0.11)}, ${alpha(theme.palette.glass.base, 0.74)})`,
  },
  panelTitleIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: `linear-gradient(145deg, ${alpha(theme.palette.primary.main, 0.2)}, ${alpha(theme.palette.primary.main, 0.08)})`,
    color: theme.palette.primary.main,
    boxShadow: `inset 0 0 0 1px ${alpha(theme.palette.primary.main, 0.12)}`,
    flexShrink: 0,
  },
  panelTitle: {
    fontWeight: 700,
    fontSize: '0.9rem',
    lineHeight: 1.25,
  },
  panelBody: {
    flex: '1 1 0',
    overflow: 'auto',
    overscrollBehavior: 'contain',
    minHeight: 0,
    padding: theme.spacing(0.75, 0.85, 1),
  },
  specSection: {
    padding: theme.spacing(0.8),
    marginBottom: theme.spacing(0.7),
    borderRadius: 13,
    border: `1px solid ${alpha(theme.palette.primary.main, 0.14)}`,
    background: `linear-gradient(145deg, ${alpha(theme.palette.primary.main, 0.055)}, ${alpha(theme.palette.glass.base, 0.56)})`,
    boxShadow: `inset 0 1px 0 ${alpha('#FFFFFF', 0.28)}`,
  },
  sectionTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(0.5),
    margin: theme.spacing(0, 0, 0.8),
    color: theme.palette.primary.main,
    fontSize: '0.76rem',
    fontWeight: 800,
    letterSpacing: '0.01em',
  },
  specGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(128px, 1fr))',
    gap: theme.spacing(0.6),
  },
  specRow: {
    display: 'grid',
    gridTemplateColumns: '30px minmax(0, 1fr)',
    gridTemplateRows: 'auto auto',
    alignItems: 'center',
    columnGap: theme.spacing(0.65),
    rowGap: theme.spacing(0.35),
    minHeight: 66,
    padding: theme.spacing(0.65),
    borderRadius: 11,
    border: `1px solid ${alpha(theme.palette.primary.main, 0.13)}`,
    background: `linear-gradient(145deg, ${alpha(theme.palette.background.paper, 0.94)}, ${alpha(theme.palette.primary.main, 0.045)})`,
    boxShadow: `0 7px 18px ${alpha(theme.palette.primary.main, 0.055)}, inset 0 1px 0 ${alpha('#FFFFFF', 0.32)}`,
    transition: 'transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease',
    '&:hover': {
      transform: 'translateY(-1px)',
      borderColor: alpha(theme.palette.primary.main, 0.3),
      boxShadow: `0 12px 25px ${alpha(theme.palette.primary.main, 0.13)}, inset 0 1px 0 ${alpha('#FFFFFF', 0.36)}`,
    },
  },
  specIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 9,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: `linear-gradient(145deg, ${alpha(theme.palette.primary.main, 0.18)}, ${alpha(theme.palette.primary.main, 0.07)})`,
    color: theme.palette.primary.main,
    flexShrink: 0,
    '&.success': {
      backgroundColor: alpha(theme.palette.success.main, 0.12),
      color: theme.palette.success.main,
    },
    '&.warning': {
      backgroundColor: alpha(theme.palette.warning.main, 0.14),
      color: theme.palette.warning.main,
    },
    '&.error': {
      backgroundColor: alpha(theme.palette.error.main, 0.12),
      color: theme.palette.error.main,
    },
    '&.neutral': {
      backgroundColor: alpha(theme.palette.neutral.main, 0.12),
      color: theme.palette.neutral.main,
    },
  },
  specLabel: {
    color: theme.palette.text.secondary,
    fontSize: '0.68rem',
    fontWeight: 700,
    minWidth: 0,
    lineHeight: 1.4,
  },
  specValue: {
    gridColumn: '1 / -1',
    fontWeight: 800,
    fontSize: '0.8rem',
    lineHeight: 1.5,
    textAlign: 'start',
    overflowWrap: 'break-word',
    whiteSpace: 'pre-line',
    color: theme.palette.text.primary,
  },
  ltrValue: {
    direction: 'ltr',
    fontVariantNumeric: 'tabular-nums',
  },
  statusChip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: theme.spacing(0.35),
    borderRadius: 999,
    padding: theme.spacing(0.15, 0.65),
    fontSize: '0.67rem',
    fontWeight: 600,
    border: `1px solid ${theme.palette.glass.hairline}`,
  },
  signalBar: {
    width: 56,
    borderRadius: 4,
    height: 5,
    '& .MuiLinearProgress-bar': {
      borderRadius: 4,
    },
  },
  panelHint: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing(0.75),
    flex: 1,
    minHeight: 0,
    color: theme.palette.text.secondary,
    padding: theme.spacing(1.1),
    textAlign: 'center',
    '& .MuiTypography-root': {
      fontSize: '0.75rem',
    },
  },
  notesList: {
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(0.85),
    paddingTop: theme.spacing(0.75),
  },
  noteCard: {
    padding: theme.spacing(1),
    borderRadius: 12,
    border: `1px solid ${theme.palette.divider}`,
    backgroundColor: alpha(theme.palette.background.paper, 0.76),
  },
  noteMeta: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(0.75),
    color: theme.palette.text.secondary,
    fontSize: '0.7rem',
    flexWrap: 'wrap',
  },
  noteText: {
    marginTop: theme.spacing(0.75),
    whiteSpace: 'pre-wrap',
    overflowWrap: 'break-word',
    lineHeight: 1.65,
    fontSize: '0.8rem',
  },
}));

/*
 * آیکن پایدار شارژ باتری بر اساس درصد شارژ (مشابه جدول سایدبار). به‌جای این که
 * کامپوننتی در زمان رندر ساخته شود، خودش درخواستی رندر می‌شود تا شناسه
 * کامپوننت در هر رندر ثابت بماند.
 */
const BatteryStatusIcon = ({ level, charge }) => {
  if (level == null) {
    return <PowerIcon fontSize="small" />;
  }
  if (level > 70) {
    return charge ? (
      <BatteryChargingFullIcon fontSize="small" />
    ) : (
      <BatteryFullIcon fontSize="small" />
    );
  }
  if (level > 30) {
    return charge ? <BatteryCharging60Icon fontSize="small" /> : <Battery60Icon fontSize="small" />;
  }
  return charge ? <BatteryCharging20Icon fontSize="small" /> : <Battery20Icon fontSize="small" />;
};

/*
 * محاسبه درصد آنتن‌دهی از attributeهای موقعیت؛ دستگاه‌های مختلف یکی از
 * کلیدهای gsmSignal (مقیاس ۰ تا ۵ یا dBm منفی)، gsmRssi (۰ تا ۳۱ یا dBm) و
 * gsmLevel (۰ تا ۴) را ارسال می‌کنند. اگر هیچ‌کدام موجود نباشد null برمی‌گردد.
 */
const getSignalData = (attributes) => {
  if (!attributes) {
    return { raw: null, percent: null, scale: null };
  }
  const percentFromDbm = (dbm) => Math.max(0, Math.min(100, ((dbm + 113) / 62) * 100));
  if (attributes.gsmSignal != null) {
    const value = Number(attributes.gsmSignal);
    if (value >= 0 && value <= 5) {
      return { raw: value, percent: (value / 5) * 100, scale: 5 };
    }
    if (value <= 0 && value >= -120) {
      return { raw: value, percent: percentFromDbm(value), scale: null };
    }
  }
  if (attributes.gsmRssi != null) {
    const value = Number(attributes.gsmRssi);
    if (value >= 0 && value <= 31) {
      return { raw: value, percent: (value / 31) * 100, scale: 31 };
    }
    if (value < 0 && value >= -120) {
      return { raw: value, percent: percentFromDbm(value), scale: null };
    }
  }
  if (attributes.gsmLevel != null) {
    const value = Number(attributes.gsmLevel);
    if (value >= 0 && value <= 4) {
      return { raw: value, percent: (value / 4) * 100, scale: 4 };
    }
  }
  return { raw: null, percent: null, scale: null };
};

const persianDigit = (value) =>
  value == null || value === '' ? '' : String(value).replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);

/*
 * صفحه پیشخوان (SITE/dashboard): نخستین صفحه پس از ورود کاربر.
 *
 * چیدمان جدید: ستون راست (60% از فضای محتوایی) جدول دستگاه‌ها با
 * جستجو، فیلتر گروه، فیلتر وضعیت و فیلترهای دسته‌ای؛ ستون چپ (40%) پنل
 * «مشخصات دستگاه» شامل ۲۰ فیلد خواسته‌شده با آیکن اختصاصی برای هر مورد. با کلیک
 * روی هر ردیف جدول، آن دستگاه انتخاب و مشخصات کاملش در پنل چپ نمایش داده
 * می‌شود. دکمه نمایش روی نقشه نیز حفظ شده است.
 */
const DashboardPage = () => {
  const { classes, cx } = useStyles();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const theme = useTheme();
  const t = useTranslation();

  const features = useFeatures();

  const desktop = useMediaQuery(theme.breakpoints.up('md'));

  /*
   * ستون‌های کم‌اهمیت جدول پیشخوان در صفحه‌های کوچک مخفی می‌شوند
   * (requirement #1 - ریسپانسیو): در موبایل فقط ردیف، نام خودرو، وضعیت و
   * دکمه‌ها می‌ماند تا ستون‌ها له نشوند و متن بدون شکستن حرف‌به‌حرف خوانا
   * باشد. در تبلت (زیر md) تلفن و کدینگ مخفی می‌شوند.
   */
  const compactTable = useMediaQuery(theme.breakpoints.down('sm'));
  const narrowTable = useMediaQuery(theme.breakpoints.down('md'));
  /* موبایل: IMEI، مدل، گروه (۳ ستون) + تلفن، کدینگ (۲ ستون) مخفی؛ تبلت: فقط تلفن و کدینگ */
  const tableColCount = 9 - (compactTable ? 3 : 0) - (narrowTable ? 2 : 0);

  const admin = useAdministrator();
  const canShowOnMap = useUiPermission('dashboard.showOnMap', 'actions');
  const canOpenReports = useUiPermission('dashboard.openReports', 'actions');
  const canDeviceNotes = useUiPermission('dashboard.deviceNotes', 'actions');
  const canExport = useUiPermission('report.export', 'actions');
  const reportsDisabled = useRestriction('disableReports');
  const readonly = useRestriction('readonly');
  const firstReport = useFirstEnabledReport();

  const devices = useSelector((state) => state.devices.items);
  const positions = useSelector((state) => state.session.positions);
  const groups = useSelector((state) => state.groups.items);

  const distanceUnit = useAttributePreference('distanceUnit');
  const speedUnit = useAttributePreference('speedUnit');

  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [category, setCategory] = useState('all');
  const [notesDialogDevice, setNotesDialogDevice] = useState(null);
  const [deviceNotes, setDeviceNotes] = useState([]);
  const [notesText, setNotesText] = useState('');
  const [notesLoading, setNotesLoading] = useState(false);
  const [notesSaving, setNotesSaving] = useState(false);
  const [notesError, setNotesError] = useState('');
  /*
   * شمارنده یادداشت‌های هر دستگاه (requirement #4): روی آیکن مداد هر ردیف،
   * اگر حداقل یک یادداشت در دیتابیس ذخیره شده باشد، یک نوتیفیکیشن قرمز با
   * تعداد یادداشت‌ها نمایش داده می‌شود. داده‌ها با یک درخواست واحد از
   * api/device-notes/counts برای همه دستگاه‌های مجاز دریافت و پس از ثبت
   * یادداشت جدید به‌صورت محلی به‌روز می‌شوند.
   */
  const [noteCounts, setNoteCounts] = useState({});

  const deviceList = useMemo(() => Object.values(devices), [devices]);

  useAsyncTask(
    async ({ signal }) => {
      // Device rows are the primary dashboard data. Load each resource
      // independently so a temporary positions/groups failure cannot prevent
      // the device list from being populated.
      const deviceLoad = fetchOrThrow('api/devices', { signal }).then(async (response) => {
        dispatch(devicesActions.refresh(await response.json()));
      });
      const positionLoad = fetchOrThrow('api/positions', { signal }).then(async (response) => {
        dispatch(sessionActions.updatePositions(await response.json()));
      });
      const groupLoad = fetchOrThrow('api/groups', { signal }).then(async (response) => {
        dispatch(groupsActions.refresh(await response.json()));
      });
      // Do not wait for a slower positions/groups endpoint before rendering devices.
      await Promise.allSettled([deviceLoad, positionLoad, groupLoad]);
    },
    [dispatch],
  );

  // بازنوسازی دوره‌ای برای تازه ماندن دسته‌بندی‌ها و مشخصات دستگاه انتخاب‌شده
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => setTick((value) => value + 1), 60000);
    return () => clearInterval(interval);
  }, []);

  /* شمارنده یادداشت‌ها (requirement #4): یک بار در شروع و پس از هر بازنوسازی دوره‌ای */
  useEffect(() => {
    const controller = new AbortController();
    fetchOrThrow('api/device-notes/counts', { signal: controller.signal })
      .then((response) => response.json())
      .then((data) => {
        if (!controller.signal.aborted) {
          setNoteCounts(data && typeof data === 'object' ? data : {});
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [tick]);

  const counts = useMemo(
    () => deviceCategoryCounts(devices, positions),
    // eslint-disable-next-line @eslint-react/exhaustive-deps
    [devices, positions, tick],
  );

  const groupOptions = useMemo(
    () => Object.values(groups).sort((a, b) => (a.name || '').localeCompare(b.name || '')),
    [groups],
  );

  const groupName = useCallback(
    (device) => (device.groupId && groups[device.groupId]?.name) || '',
    [groups],
  );

  const filteredDevices = useMemo(() => {
    const nowMs = Date.now();
    const needle = search.trim().toLowerCase();
    return deviceList
      .filter((device) => categoryMatches(device, positions[device.id], category, nowMs))
      .filter((device) => !groupFilter || device.groupId === Number(groupFilter))
      .filter(
        (device) =>
          !statusFilter ||
          resolveDeviceStatus(device, positions[device.id], nowMs) === statusFilter,
      )
      .filter((device) => {
        if (!needle) {
          return true;
        }
        const haystack = [
          device.uniqueId,
          device.model,
          device.phone,
          device.name,
          device.attributes?.coding,
          groupName(device),
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(needle);
      });
    // eslint-disable-next-line @eslint-react/exhaustive-deps
  }, [deviceList, positions, category, groupFilter, statusFilter, search, groupName, tick]);

  // دستگاه انتخاب‌شده پنل مشخصات؛ اگر انتخاب فعلی در نتایج فیلتر نبود، اولین دستگاه انتخاب می‌شود
  const [selectedId, setSelectedId] = useState(null);
  useEffect(() => {
    if (!filteredDevices.length) {
      if (selectedId != null) {
        setSelectedId(null);
      }
      return;
    }
    if (selectedId == null || !filteredDevices.some((device) => device.id === selectedId)) {
      setSelectedId(filteredDevices[0].id);
    }
  }, [filteredDevices, selectedId]);

  const device = selectedId != null ? devices[selectedId] : null;
  const position = device ? positions[device.id] : null;

  /*
   * داده‌های پنل مشخصات: عملکرد امروز (api/reports/performance) و زمان اولین
   * دریافت موقعیت در سرور (servertime قدیمی‌ترین موقعیت). زمان شروع مستقل از
   * مجوز گزارش دریافت می‌شود تا در پنل اطلاعات همه کاربران مجاز دستگاه قابل نمایش باشد.
   */
  const [performance, setPerformance] = useState(null);
  const [firstConnectionTime, setFirstConnectionTime] = useState(null);
  const [specsLoading, setSpecsLoading] = useState(false);

  useEffect(() => {
    setPerformance(null);
    setFirstConnectionTime(null);
    if (!device) {
      return undefined;
    }
    const controller = new AbortController();
    const load = async () => {
      setSpecsLoading(true);
      /*
       * مرز «روز» برای گزارش عملکرد روزانه دقیقاً نیمه‌شب تهران در نظر
       * گرفته می‌شود (مستقل از منطقه زمانی مرورگر کاربر) تا همه فیلدهای
       * «مدت زمان ... روز» با تقویم تهران هم‌خوان باشند.
       *
       * مهم: مرزها در «فضای ذخیره‌سازی fixTime» فرستاده می‌شوند — ساعت دیواری
       * تهران به‌صورت UTC خام — چون fixTime ردیاب‌ها بدون تبدیل منطقه‌ای
       * ذخیره می‌شود. اگر لحظهٔ واقعی UTC فرستاده شود پنجره ۳:۳۰ ساعت عقب
       * می‌افتد و «عملکرد امروز» داده‌های عصر دیروز را داخل امروز می‌شمارد
       * و داده‌های عصر امروز را جا می‌اندازد.
       */
      const to = tehranNowAsUtc().toISOString();
      const from = tehranDayStartAsUtc().toISOString();
      try {
        const query = new URLSearchParams({ from, to });
        query.append('deviceId', device.id);
        const response = await fetchOrThrow(`api/reports/performance?${query.toString()}`, {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
        const items = await response.json();
        setPerformance(items.find((item) => item.deviceId === device.id) || null);
      } catch (error) {
        if (error?.name !== 'AbortError') {
          setPerformance(null);
        }
      }
      try {
        const query = new URLSearchParams({ deviceId: device.id });
        const response = await fetchOrThrow(`api/positions/first?${query.toString()}`, {
          signal: controller.signal,
        });
        const firstPosition = await response.json();
        setFirstConnectionTime(firstPosition?.serverTime || null);
      } catch (error) {
        if (error?.name !== 'AbortError') {
          setFirstConnectionTime(null);
        }
      }
      if (!controller.signal.aborted) {
        setSpecsLoading(false);
      }
    };
    load();
    return () => controller.abort();
    // eslint-disable-next-line @eslint-react/exhaustive-deps
  }, [device?.id, tick]);

  useEffect(() => {
    if (!notesDialogDevice) {
      return undefined;
    }
    const controller = new AbortController();
    setNotesLoading(true);
    setNotesError('');
    fetchOrThrow(`api/device-notes?deviceId=${notesDialogDevice.id}`, {
      signal: controller.signal,
    })
      .then((response) => response.json())
      .then((items) => {
        if (!controller.signal.aborted) {
          setDeviceNotes(Array.isArray(items) ? items : []);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setDeviceNotes([]);
          setNotesError(t('dashboardNotesLoadError'));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setNotesLoading(false);
        }
      });
    return () => controller.abort();
  }, [notesDialogDevice?.id, t]);

  const pagination = useTablePagination(filteredDevices, {
    defaultPageSize: 20,
    storageKey: 'dashboardPageSize',
  });

  const onExport = async () => {
    // Export exactly the rows currently visible in the dashboard table. This
    // respects all active filters and the table's selected page size/page.
    const rows = pagination.pageItems.map((rowDevice, index) => ({
      [t('sharedRowNumber')]: pagination.rowNumber(index),
      [t('deviceImei')]: rowDevice.uniqueId || '',
      [t('dashboardModel')]: rowDevice.model || '',
      [t('sharedPhone')]: rowDevice.phone || '',
      [t('dashboardVehicleName')]: rowDevice.name || '',
      [t('deviceCoding')]: rowDevice.attributes?.coding || '',
      [t('deviceGroup')]: groupName(rowDevice),
      [t('deviceStatus')]: formatDeviceStatus(
        resolveDeviceStatus(rowDevice, positions[rowDevice.id]),
        t,
      ),
    }));
    if (!rows.length) return;
    const title = t('dashboardTitle');
    await exportExcel(title, 'dashboard-devices.xlsx', new Map([[title, rows]]), theme);
  };

  const onShowOnMap = (selectedDevice) => {
    dispatch(devicesActions.selectId(selectedDevice.id));
    navigate('/map');
  };

  const onOpenDeviceReport = (selectedDevice) => {
    if (!firstReport || reportsDisabled) {
      return;
    }
    dispatch(devicesActions.selectId(selectedDevice.id));
    navigate(`${firstReport.path}?deviceId=${selectedDevice.id}`);
  };

  const onSaveDeviceNote = async () => {
    const noteText = notesText.trim();
    if (!notesDialogDevice || !noteText || notesSaving) {
      return;
    }
    setNotesSaving(true);
    setNotesError('');
    try {
      const response = await fetchOrThrow('api/device-notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId: notesDialogDevice.id, noteText }),
      });
      const savedNote = await response.json();
      setDeviceNotes((previous) => [savedNote, ...previous]);
      setNotesText('');
      /* نوتیفیکیشن قرمز آیکن مداد همان ردیف بلافاصله به‌روز می‌شود */
      setNoteCounts((previous) => ({
        ...previous,
        [notesDialogDevice.id]: (previous[notesDialogDevice.id] || 0) + 1,
      }));
    } catch {
      setNotesError(t('dashboardNoteSaveError'));
    } finally {
      setNotesSaving(false);
    }
  };

  const onRowSelect = (selectedDevice) => {
    setSelectedId(selectedDevice.id);
  };

  /*
   * ساخت ردیف‌های پنل مشخصات (آیکن + برچسب + مقدار).
   */
  const status = device ? resolveDeviceStatus(device, position) : null;
  const statusColor = status ? getDeviceStatusColor(status) : null;

  const attributes = position?.attributes || {};
  const batteryLevel = typeof attributes.batteryLevel === 'number' ? attributes.batteryLevel : null;
  const batteryCharging = Boolean(attributes.charge);
  const power = typeof attributes.power === 'number' ? attributes.power : null;
  const signal = getSignalData(attributes);

  const basicRows = useMemo(
    () =>
      device
        ? [
            {
              key: 'name',
              label: t('deviceName'),
              value: device.name || '—',
              icon: <DirectionsCarIcon fontSize="small" />,
            },
            {
              key: 'group',
              label: t('deviceGroup'),
              value: groupName(device) || '—',
              icon: <WorkspacesIcon fontSize="small" />,
            },
            {
              key: 'phone',
              label: t('deviceSimNumber'),
              value: device.phone || '—',
              ltr: true,
              icon: <SimCardIcon fontSize="small" />,
            },
            {
              key: 'imei',
              label: t('deviceImei'),
              value: device.uniqueId || '—',
              ltr: true,
              icon: <PinIcon fontSize="small" />,
            },
            {
              key: 'model',
              label: t('dashboardModel'),
              value: device.model || '—',
              icon: <MemoryIcon fontSize="small" />,
            },
            {
              key: 'status',
              label: t('deviceStatus'),
              custom: (
                <span
                  className={classes.statusChip}
                  style={{
                    color: theme.palette[statusColor]?.main || theme.palette.text.secondary,
                    backgroundColor: alpha(
                      theme.palette[statusColor]?.main || theme.palette.text.secondary,
                      0.08,
                    ),
                  }}
                >
                  <FiberManualRecordIcon style={{ fontSize: 12 }} />
                  {formatDeviceStatus(status, t)}
                </span>
              ),
              iconColor: statusColor,
              icon: <FiberManualRecordIcon fontSize="small" />,
            },
          ]
        : [],
    // eslint-disable-next-line @eslint-react/exhaustive-deps
    [device, groupName, status, statusColor, t],
  );

  const liveRows = useMemo(
    () =>
      device
        ? [
            {
              key: 'lastConnection',
              label: t('deviceLastConnection'),
              value: device.lastUpdate ? formatTime(device.lastUpdate, 'minutes') : '—',
              icon: <UpdateIcon fontSize="small" />,
            },
            {
              key: 'lastPosition',
              label: t('deviceLastPositionTime'),
              /*
               * fixTime از ساعت خود دستگاه می‌آید (ساعت دیواری تهران که
               * به‌صورت UTC ذخیره شده)؛ با formatDeviceTime بدون آفست اضافی
               * و دقیقاً به وقت تهران نمایش داده می‌شود.
               */
              value: position?.fixTime ? formatDeviceTime(position.fixTime, 'minutes') : '—',
              icon: <LocationOnIcon fontSize="small" />,
            },
            {
              key: 'speed',
              label: t('deviceCurrentSpeed'),
              value: position?.speed != null ? formatSpeed(position.speed, speedUnit, t) : '—',
              icon: <SpeedIcon fontSize="small" />,
              iconColor: position?.speed > 0 ? 'success' : undefined,
            },
            {
              key: 'battery',
              label: t('deviceBatteryCharge'),
              value: batteryLevel != null ? `${persianDigit(Math.round(batteryLevel))}٪` : '—',
              icon: <BatteryStatusIcon level={batteryLevel} charge={batteryCharging} />,
              iconColor:
                batteryLevel != null ? (batteryLevel > 30 ? 'success' : 'error') : undefined,
            },
            {
              key: 'trackerCharge',
              label: t('deviceTrackerCharge'),
              value: power != null ? formatVoltage(power, t) : '—',
              ltr: true,
              icon: <PowerIcon fontSize="small" />,
            },
            {
              key: 'signalAmount',
              label: t('deviceSignalAmount'),
              value:
                signal.raw != null
                  ? signal.scale != null
                    ? `${persianDigit(signal.raw)} از ${persianDigit(signal.scale)}`
                    : `${persianDigit(Math.round(signal.raw))} dBm`
                  : '—',
              icon: <CellTowerIcon fontSize="small" />,
              iconColor:
                signal.percent != null ? (signal.percent > 40 ? 'success' : 'warning') : undefined,
            },
            {
              key: 'signalPercent',
              label: t('deviceSignalPercent'),
              custom:
                signal.percent != null ? (
                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1,
                      direction: 'ltr',
                    }}
                  >
                    <LinearProgress
                      variant="determinate"
                      value={Math.round(signal.percent)}
                      color={signal.percent > 40 ? 'success' : 'warning'}
                      className={classes.signalBar}
                    />
                    <Typography component="span" className={classes.specValue}>
                      {persianDigit(Math.round(signal.percent))}٪
                    </Typography>
                  </Box>
                ) : (
                  '—'
                ),
              icon: <SignalCellularAltIcon fontSize="small" />,
            },
          ]
        : [],
    // eslint-disable-next-line @eslint-react/exhaustive-deps
    [device, position, batteryLevel, batteryCharging, power, signal, speedUnit, t],
  );

  const dailyRows = useMemo(
    () =>
      device
        ? [
            {
              key: 'firstFix',
              label: t('deviceStartDate'),
              hint: t('deviceStartDateHint'),
              value: firstConnectionTime ? formatTime(firstConnectionTime, 'minutes') : '—',
              icon: <EventIcon fontSize="small" />,
            },
            {
              key: 'distance',
              label: t('deviceDailyDistance'),
              value:
                performance?.distance > 0
                  ? formatDistance(performance.distance, distanceUnit, t)
                  : persianDigit(0),
              icon: <RouteIcon fontSize="small" />,
            },
            {
              key: 'moving',
              label: t('deviceDailyMovingTime'),
              value: formatDuration(performance?.movingDuration || 0),
              icon: <MovingIcon fontSize="small" />,
              iconColor: performance?.movingDuration > 0 ? 'success' : 'neutral',
            },
            {
              key: 'idle',
              label: t('deviceDailyIdleTime'),
              value: formatDuration(performance?.idleDuration || 0),
              icon: <PauseCircleIcon fontSize="small" />,
              iconColor: performance?.idleDuration > 0 ? 'warning' : 'neutral',
            },
            {
              key: 'powerOn',
              label: t('deviceDailyPowerOnTime'),
              hint: t('deviceDailyPowerOnTimeHint'),
              value: formatDuration(
                (performance?.movingDuration || 0) + (performance?.idleDuration || 0),
              ),
              icon: <TimerIcon fontSize="small" />,
            },
            {
              key: 'stop',
              label: t('deviceDailyStopTime'),
              value: formatDuration(performance?.stopDuration || 0),
              icon: <LocalParkingIcon fontSize="small" />,
              iconColor: performance?.stopDuration > 0 ? 'error' : 'neutral',
            },
            {
              key: 'noData',
              label: t('deviceDailyNoDataTime'),
              value: formatDuration(performance?.noDataDuration || 0),
              icon: <CloudOffIcon fontSize="small" />,
              iconColor: 'neutral',
            },
          ]
        : [],

    [device, performance, firstConnectionTime, distanceUnit, t],
  );

  const renderSpecSection = (title, rows) => (
    <Box className={classes.specSection}>
      <Typography className={classes.sectionTitle}>{title}</Typography>
      <Box className={classes.specGrid}>
        {rows.map((row) => (
          <Box key={row.key} className={classes.specRow}>
            <Box className={cx(classes.specIconWrap, row.iconColor)}>{row.icon}</Box>
            <Box className={classes.specLabel}>
              {row.label}
              {row.hint && (
                <Typography variant="caption" display="block" color="text.secondary">
                  {row.hint}
                </Typography>
              )}
            </Box>
            <Box className={cx(classes.specValue, row.ltr && classes.ltrValue)}>
              {row.custom || row.value}
            </Box>
          </Box>
        ))}
      </Box>
    </Box>
  );

  return (
    <div className={classes.root} style={features.disableTabs ? { paddingBottom: 0 } : undefined}>
      <Paper elevation={0} className={classes.header}>
        <Typography className={classes.title}>{t('dashboardTitle')}</Typography>
        <Typography className={classes.subtitle}>
          {t('dashboardDeviceCount')} {pagination.total}
        </Typography>
        <TextField
          className={classes.searchField}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t('dashboardSearchDevices')}
          size="small"
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
              endAdornment: search ? (
                <InputAdornment position="end">
                  <IconButton size="small" onClick={() => setSearch('')}>
                    <CloseIcon style={{ fontSize: 16 }} />
                  </IconButton>
                </InputAdornment>
              ) : undefined,
            },
          }}
        />
        <TextField
          className={classes.filterField}
          select
          value={groupFilter}
          onChange={(event) => setGroupFilter(event.target.value)}
          size="small"
          label={t('deviceGroup')}
        >
          <MenuItem value="">{t('deviceCategoryAll')}</MenuItem>
          {groupOptions.map((group) => (
            <MenuItem key={group.id} value={String(group.id)}>
              {group.name}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          className={classes.filterField}
          select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          size="small"
          label={t('deviceStatus')}
        >
          <MenuItem value="">{t('deviceCategoryAll')}</MenuItem>
          {deviceStatusKeys.map((key) => (
            <MenuItem key={key} value={key}>
              {formatDeviceStatus(key, t)}
            </MenuItem>
          ))}
        </TextField>
        <Button
          variant="contained"
          size="small"
          startIcon={<FileDownloadIcon />}
          onClick={onExport}
          disabled={!canExport || !pagination.pageItems.length}
          sx={{ whiteSpace: 'nowrap', minHeight: 36, flex: '0 0 auto' }}
        >
          {t('reportExport')} (Excel)
        </Button>
      </Paper>
      <Box className={classes.chipsRow}>
        {deviceCategoryKeys.map((key) => {
          const mainColor =
            theme.palette[deviceCategoryColorKeys[key]]?.main || theme.palette.primary.main;
          return (
            <Chip
              key={key}
              size="small"
              color={category === key ? 'primary' : 'default'}
              label={`${t(CATEGORY_TRANSLATIONS[key])} (${counts[key]})`}
              onClick={() => setCategory(key)}
              icon={<span className={classes.statusDot} style={{ backgroundColor: mainColor }} />}
            />
          );
        })}
      </Box>
      <Box className={classes.contentRow}>
        <Paper elevation={0} className={`${classes.tableSide} ${classes.glassCard}`}>
          <Box className={classes.tableScroll}>
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  <TableCell className={classes.headerCell}>{t('sharedRowNumber')}</TableCell>
                  {!compactTable && (
                    <TableCell className={classes.headerCell}>{t('deviceImei')}</TableCell>
                  )}
                  {!compactTable && (
                    <TableCell className={classes.headerCell}>{t('dashboardModel')}</TableCell>
                  )}
                  {!narrowTable && (
                    <TableCell className={classes.headerCell}>{t('sharedPhone')}</TableCell>
                  )}
                  <TableCell className={classes.headerCell}>{t('dashboardVehicleName')}</TableCell>
                  {!narrowTable && (
                    <TableCell className={classes.headerCell}>{t('deviceCoding')}</TableCell>
                  )}
                  {!compactTable && (
                    <TableCell className={classes.headerCell}>{t('deviceGroup')}</TableCell>
                  )}
                  <TableCell className={classes.headerCell}>{t('deviceStatus')}</TableCell>
                  <TableCell className={classes.headerCell} />
                </TableRow>
              </TableHead>
              <TableBody>
                {pagination.pageItems.map((rowDevice, index) => {
                  const rowStatus = resolveDeviceStatus(rowDevice, positions[rowDevice.id]);
                  const rowStatusColor = getDeviceStatusColor(rowStatus);
                  const disabled = !admin && rowDevice.disabled;
                  const selected = rowDevice.id === selectedId;
                  return (
                    <TableRow
                      key={rowDevice.id}
                      hover
                      className={cx(
                        classes.clickableRow,
                        selected && classes.selectedRow,
                        disabled && !selected && classes.rowDisabled,
                      )}
                      onClick={() => onRowSelect(rowDevice)}
                    >
                      <TableCell className={`${classes.bodyCell} ${classes.rowNumberCell}`}>
                        {pagination.rowNumber(index)}
                      </TableCell>
                      {!compactTable && (
                        <TableCell className={`${classes.bodyCell} ${classes.imeiCell}`}>
                          {rowDevice.uniqueId}
                        </TableCell>
                      )}
                      {!compactTable && (
                        <TableCell className={classes.bodyCell}>{rowDevice.model}</TableCell>
                      )}
                      {!narrowTable && (
                        <TableCell className={`${classes.bodyCell} ${classes.phoneCell}`}>
                          {rowDevice.phone}
                        </TableCell>
                      )}
                      <TableCell className={classes.bodyCell}>{rowDevice.name}</TableCell>
                      {!narrowTable && (
                        <TableCell className={classes.bodyCell}>
                          {rowDevice.attributes?.coding}
                        </TableCell>
                      )}
                      {!compactTable && (
                        <TableCell className={classes.bodyCell}>{groupName(rowDevice)}</TableCell>
                      )}
                      <TableCell className={classes.bodyCell}>
                        <span className={classes.statusCell}>
                          <span
                            className={classes.statusDot}
                            style={{ backgroundColor: theme.palette[rowStatusColor].main }}
                          />
                          {formatDeviceStatus(rowStatus, t)}
                        </span>
                      </TableCell>
                      <TableCell className={`${classes.bodyCell} ${classes.actionCell}`}>
                        {canShowOnMap && (
                          <Tooltip title={t('dashboardShowOnMap')} placement="left">
                            <IconButton
                              size="small"
                              onClick={(event) => {
                                event.stopPropagation();
                                onShowOnMap(rowDevice);
                              }}
                              disabled={disabled}
                            >
                              <VisibilityIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                        {canOpenReports && !reportsDisabled && firstReport && (
                          <Tooltip title={t('dashboardOpenReports')} placement="left">
                            <IconButton
                              size="small"
                              onClick={(event) => {
                                event.stopPropagation();
                                onOpenDeviceReport(rowDevice);
                              }}
                            >
                              <AssessmentIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                        {canDeviceNotes && (
                          <Tooltip
                            title={
                              noteCounts[rowDevice.id]
                                ? `${t('dashboardDeviceNotes')} (${Number(noteCounts[rowDevice.id]).toLocaleString('fa-IR')} یادداشت)`
                                : t('dashboardDeviceNotes')
                            }
                            placement="left"
                          >
                            <IconButton
                              size="small"
                              onClick={(event) => {
                                event.stopPropagation();
                                setNotesDialogDevice(rowDevice);
                                setDeviceNotes([]);
                                setNotesText('');
                                setNotesError('');
                              }}
                            >
                              <Badge
                                color="error"
                                badgeContent={noteCounts[rowDevice.id] || 0}
                                max={99}
                                showZero={false}
                                overlap="circular"
                                anchorOrigin={{ vertical: 'top', horizontal: 'left' }}
                                sx={{
                                  '& .MuiBadge-badge': {
                                    fontSize: 10,
                                    height: 16,
                                    minWidth: 16,
                                    padding: '0 4px',
                                    fontWeight: 700,
                                  },
                                }}
                              >
                                <NoteAltIcon fontSize="small" />
                              </Badge>
                            </IconButton>
                          </Tooltip>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
                {pagination.pageItems.length === 0 && (
                  <TableRow>
                    <TableCell className={classes.emptyCell} colSpan={tableColCount}>
                      {t('sharedNoData')}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </Box>
          <Paper elevation={0} sx={{ borderRadius: '0 0 20px 20px', overflow: 'hidden' }}>
            <Table size="small">
              <tfoot>
                <PaginationFooterRow
                  colSpan={tableColCount}
                  page={pagination.page}
                  totalPages={pagination.totalPages}
                  pageSize={pagination.pageSize}
                  total={pagination.total}
                  onPageChange={pagination.setPage}
                  onPageSizeChange={pagination.setPageSize}
                />
              </tfoot>
            </Table>
          </Paper>
        </Paper>
        <Paper elevation={0} className={`${classes.panelSide} ${classes.glassCard}`}>
          {device ? (
            <>
              <Box className={classes.panelHeader}>
                <Box className={classes.panelTitleIcon}>
                  <DirectionsCarIcon />
                </Box>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography className={classes.panelTitle}>{device.name}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {t('deviceImei')}: {device.uniqueId}
                  </Typography>
                </Box>
                {canShowOnMap && (
                  <Tooltip title={t('dashboardShowOnMap')}>
                    <IconButton
                      size="small"
                      onClick={() => onShowOnMap(device)}
                      disabled={!admin && device.disabled}
                    >
                      <VisibilityIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                )}
              </Box>
              <Box className={classes.panelBody}>
                {renderSpecSection(t('deviceSpecifications'), basicRows)}
                {renderSpecSection(t('deviceLiveStatus'), liveRows)}
                {renderSpecSection(t('deviceTodayPerformance'), dailyRows)}
                {specsLoading && <LinearProgress sx={{ mt: 1, borderRadius: 4 }} />}
              </Box>
            </>
          ) : (
            <Box className={classes.panelHint}>
              <DirectionsCarIcon color="disabled" />
              <Typography>{t('dashboardSelectDeviceHint')}</Typography>
            </Box>
          )}
        </Paper>
      </Box>
      {/*
       * در دسکتاپ همان منوی پایین سایدبار (پیشخوان، نقشه، گزارش‌ها، تنظیمات،
       * اعلانات، حساب کاربری) در انتهای پیشخوان نیز نمایش داده می‌شود تا
       * ناوبری کامل باشد؛ در موبایل BottomMenu توسط App رندر می‌شود.
       */}
      {desktop && !features.disableTabs && <BottomMenu />}
      <Dialog
        open={Boolean(notesDialogDevice) && canDeviceNotes}
        onClose={() => setNotesDialogDevice(null)}
        fullWidth
        maxWidth="sm"
        slotProps={{ paper: { sx: { borderRadius: 3, overflow: 'hidden' } } }}
      >
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, pb: 1 }}>
          <NoteAltIcon color="primary" />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography component="div" fontWeight={800}>
              {t('dashboardDeviceNotes')}
            </Typography>
            <Typography variant="caption" color="text.secondary" noWrap>
              {notesDialogDevice?.name || ''}
            </Typography>
          </Box>
          <IconButton size="small" onClick={() => setNotesDialogDevice(null)}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <Divider />
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
            <TextField
              value={notesText}
              onChange={(event) => setNotesText(event.target.value.slice(0, 4000))}
              label={t('dashboardNewNote')}
              placeholder={t('dashboardNotePlaceholder')}
              multiline
              minRows={3}
              maxRows={7}
              fullWidth
              size="small"
              disabled={readonly}
            />
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="caption" color="text.secondary">
                {`${notesText.length.toLocaleString('fa-IR')} / ۴۰۰۰`}
              </Typography>
              <Button
                onClick={onSaveDeviceNote}
                disabled={readonly || !notesText.trim() || notesSaving || !notesDialogDevice}
                variant="contained"
                startIcon={<SaveIcon />}
                sx={{ borderRadius: 2, px: 2.5 }}
              >
                {notesSaving ? t('sharedSaving') : t('sharedSave')}
              </Button>
            </Box>
            {notesError && <Alert severity="error">{notesError}</Alert>}
          </Box>
          <Divider sx={{ my: 2 }} />
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Typography fontWeight={800}>{t('dashboardSavedNotes')}</Typography>
            <Typography variant="caption" color="text.secondary">
              {deviceNotes.length.toLocaleString('fa-IR')}
            </Typography>
          </Box>
          {notesLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
              <LinearProgress sx={{ width: '100%', maxWidth: 260, borderRadius: 2 }} />
            </Box>
          ) : deviceNotes.length ? (
            <Box className={classes.notesList}>
              {deviceNotes.map((note) => (
                <Paper key={note.id} elevation={0} className={classes.noteCard}>
                  <Box className={classes.noteMeta}>
                    <PersonIcon sx={{ fontSize: 17 }} />
                    <Typography component="span" variant="caption" fontWeight={700}>
                      {note.creatorName || t('dashboardUnknownCreator')}
                    </Typography>
                    <Divider orientation="vertical" flexItem />
                    <ScheduleIcon sx={{ fontSize: 16 }} />
                    <Typography component="span" variant="caption">
                      {formatTime(note.creationTime, 'minutes')}
                    </Typography>
                  </Box>
                  <Typography className={classes.noteText}>{note.noteText}</Typography>
                </Paper>
              ))}
            </Box>
          ) : (
            <Typography color="text.secondary" textAlign="center" sx={{ py: 4 }}>
              {t('dashboardNoSavedNotes')}
            </Typography>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 2.5, pb: 2 }}>
          <Button onClick={() => setNotesDialogDevice(null)} color="inherit">
            {t('sharedClose')}
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  );
};

export default DashboardPage;

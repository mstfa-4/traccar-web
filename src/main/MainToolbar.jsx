import { useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import {
  Toolbar,
  IconButton,
  Popover,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  FormGroup,
  FormControlLabel,
  Checkbox,
  Badge,
  Tooltip,
} from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import MapIcon from '@mui/icons-material/Map';
import DnsIcon from '@mui/icons-material/Dns';
import AddIcon from '@mui/icons-material/Add';
import TuneIcon from '@mui/icons-material/Tune';
import { useTranslation } from '../common/components/LocalizationProvider';
import { useDeviceReadonly } from '../common/util/permissions';
import { formatDeviceStatus } from '../common/util/formatter';
import { deviceStatusKeys, resolveDeviceStatus } from './deviceCategories';

const useStyles = makeStyles()((theme) => ({
  toolbar: {
    // ارتفاع و فاصله استاندارد و فشرده برای سایدبار (requirement #1.3)
    minHeight: 52,
    gap: theme.spacing(0.5),
    paddingInline: theme.spacing(1),
  },
  spacer: {
    flex: 1,
  },
  filterPanel: {
    display: 'flex',
    flexDirection: 'column',
    padding: theme.spacing(2),
    gap: theme.spacing(2),
    width: theme.dimensions.drawerWidthTablet,
  },
}));

/*
 * نوار ابزار سایدبار (requirement #1.2): با اضافه شدن فیلترهای دسته‌بندی،
 * جستجوی هر ستون و انتخابگر وضعیت، فیلد جستجوی سراسری دستگاه‌ها حذف شده است.
 * دسترسی به فیلترهای پیشرفته (وضعیت، گروه‌ها، ژئوفنس‌ها و مرتب‌سازی) از طریق
 * دکمه تنظیمات حفظ شده است.
 */
const MainToolbar = ({
  devicesOpen,
  setDevicesOpen,
  filter,
  setFilter,
  filterSort,
  setFilterSort,
  filterMap,
  setFilterMap,
}) => {
  const { classes } = useStyles();
  const navigate = useNavigate();
  const t = useTranslation();

  const deviceReadonly = useDeviceReadonly();

  const groups = useSelector((state) => state.groups.items);
  const devices = useSelector((state) => state.devices.items);
  const devicesLoaded = useSelector((state) => state.devices.loaded);
  const geofences = useSelector((state) => state.geofences.items);
  const positions = useSelector((state) => state.session.positions);

  const filterButtonRef = useRef();
  const [filterAnchorEl, setFilterAnchorEl] = useState(null);

  // شمارش دستگاه‌ها بر اساس وضعیت یکپارچه (requirement #3)
  const deviceStatusCount = (status) =>
    Object.values(devices).filter((d) => resolveDeviceStatus(d, positions[d.id]) === status).length;

  return (
    <Toolbar className={classes.toolbar}>
      <IconButton edge="start" onClick={() => setDevicesOpen(!devicesOpen)}>
        {devicesOpen ? <MapIcon /> : <DnsIcon />}
      </IconButton>
      <IconButton
        ref={filterButtonRef}
        edge="start"
        onClick={() => setFilterAnchorEl(filterButtonRef.current)}
      >
        <Badge
          color="info"
          variant="dot"
          invisible={!filter.statuses.length && !filter.groups.length && !filter.geofences.length}
        >
          <TuneIcon fontSize="small" />
        </Badge>
      </IconButton>
      <Popover
        open={!!filterAnchorEl}
        anchorEl={filterAnchorEl}
        onClose={() => setFilterAnchorEl(null)}
        anchorOrigin={{
          vertical: 'bottom',
          horizontal: 'left',
        }}
      >
        <div className={classes.filterPanel}>
          <FormControl>
            <InputLabel>{t('deviceStatus')}</InputLabel>
            <Select
              label={t('deviceStatus')}
              value={filter.statuses}
              onChange={(e) => setFilter({ ...filter, statuses: e.target.value })}
              multiple
            >
              {deviceStatusKeys.map((key) => (
                <MenuItem key={key} value={key}>
                  {`${formatDeviceStatus(key, t)} (${deviceStatusCount(key)})`}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl>
            <InputLabel>{t('settingsGroups')}</InputLabel>
            <Select
              label={t('settingsGroups')}
              value={filter.groups}
              onChange={(e) => setFilter({ ...filter, groups: e.target.value })}
              multiple
            >
              {Object.values(groups)
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((group) => (
                  <MenuItem key={group.id} value={group.id}>
                    {group.name}
                  </MenuItem>
                ))}
            </Select>
          </FormControl>
          <FormControl>
            <InputLabel>{t('sharedGeofences')}</InputLabel>
            <Select
              label={t('sharedGeofences')}
              value={filter.geofences}
              onChange={(e) => setFilter({ ...filter, geofences: e.target.value })}
              multiple
            >
              {Object.values(geofences)
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((geofence) => (
                  <MenuItem key={geofence.id} value={geofence.id}>
                    {geofence.name}
                  </MenuItem>
                ))}
            </Select>
          </FormControl>
          <FormControl>
            <InputLabel>{t('sharedSortBy')}</InputLabel>
            <Select
              label={t('sharedSortBy')}
              value={filterSort}
              onChange={(e) => setFilterSort(e.target.value)}
            >
              <MenuItem value="">{'\u00a0'}</MenuItem>
              <MenuItem value="name">{t('sharedName')}</MenuItem>
              <MenuItem value="lastUpdate">{t('deviceLastUpdate')}</MenuItem>
            </Select>
          </FormControl>
          <FormGroup>
            <FormControlLabel
              control={
                <Checkbox checked={filterMap} onChange={(e) => setFilterMap(e.target.checked)} />
              }
              label={t('sharedFilterMap')}
            />
          </FormGroup>
        </div>
      </Popover>
      <div className={classes.spacer} />
      <IconButton edge="end" onClick={() => navigate('/settings/device')} disabled={deviceReadonly}>
        <Tooltip
          open={!deviceReadonly && devicesLoaded && Object.keys(devices).length === 0}
          title={t('deviceRegisterFirst')}
          arrow
        >
          <AddIcon />
        </Tooltip>
      </IconButton>
    </Toolbar>
  );
};

export default MainToolbar;

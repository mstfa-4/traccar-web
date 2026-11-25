import { useState, useRef } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import {
  Toolbar,
  Box,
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
    display: 'flex',
    gap: theme.spacing(1),
    paddingInline: theme.spacing(1.5),
  },
  /*
   * با حذف جعبه جستجوی سراسری (requirement #1 - بخش 2) فاصله‌ی میانی، دکمه
   * فیلترها و دکمه افزودن دستگاه را به انتهای نوار ابزار می‌فرستد.
   */
  spacer: {
    flex: 1,
  },
  filterButton: {
    alignSelf: 'center',
  },
  filterPanel: {
    display: 'flex',
    flexDirection: 'column',
    padding: theme.spacing(1.5),
    gap: theme.spacing(1.5),
    width: theme.dimensions.drawerWidthTablet,
    '& .MuiFormControl-root > .MuiInputBase-root, & .MuiFormControl-root > .MuiFormLabel-root': {
      fontSize: '0.8rem',
    },
    '& .MuiInputBase-input': {
      fontSize: '0.8rem',
    },
    '& .MuiFormLabel-root': {
      fontSize: '0.8rem',
    },
  },
}));

/*
 * نوار ابزار سایدبار (requirement #1 - بخش 2): جعبه جستجوی سراسری دستگاه‌ها حذف
 * شده است؛ چون جستجو در هر ستون لیست ردیاب‌ها و فیلتر دسته‌ها وجود دارد. تنها
 * دکمه فیلترها (وضعیت، گروه‌ها، ژئوفنس‌ها، مرتب‌سازی) حفظ شده است.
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

  const filterButtonRef = useRef(null);
  const [filterAnchorEl, setFilterAnchorEl] = useState(null);

  // شمارش دستگاه‌ها بر اساس وضعیت یکپارچه (requirement #3)
  const deviceStatusCount = (status) =>
    Object.values(devices).filter((d) => resolveDeviceStatus(d, positions[d.id]) === status).length;

  return (
    <Toolbar className={classes.toolbar} disableGutters>
      <IconButton edge="start" onClick={() => setDevicesOpen(!devicesOpen)}>
        {devicesOpen ? <MapIcon /> : <DnsIcon />}
      </IconButton>
      <Box className={classes.spacer} />
      <IconButton
        ref={filterButtonRef}
        className={classes.filterButton}
        size="small"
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

import { Divider, List } from '@mui/material';
import StarIcon from '@mui/icons-material/Star';
import TimelineIcon from '@mui/icons-material/Timeline';
import PauseCircleFilledIcon from '@mui/icons-material/PauseCircleFilled';
import PlayCircleFilledIcon from '@mui/icons-material/PlayCircleFilled';
import NotificationsActiveIcon from '@mui/icons-material/NotificationsActive';
import PlaceIcon from '@mui/icons-material/Place';
import FormatListBulletedIcon from '@mui/icons-material/FormatListBulleted';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import SpeedIcon from '@mui/icons-material/Speed';
import SignalCellularAltIcon from '@mui/icons-material/SignalCellularAlt';
import StorageIcon from '@mui/icons-material/Storage';
import BarChartIcon from '@mui/icons-material/BarChart';
import RouteIcon from '@mui/icons-material/Route';
import EventRepeatIcon from '@mui/icons-material/EventRepeat';
import NotesIcon from '@mui/icons-material/Notes';
import VerifiedUserIcon from '@mui/icons-material/VerifiedUser';
import { useLocation } from 'react-router-dom';
import { useTranslation } from '../../common/components/LocalizationProvider';
import { useAdministrator, useRestriction } from '../../common/util/permissions';
import { useReportDisabled } from '../../common/util/reportPermissions';
import MenuItem from '../../common/components/MenuItem';

const ReportsMenu = () => {
  const t = useTranslation();
  const location = useLocation();

  const admin = useAdministrator();
  const readonly = useRestriction('readonly');

  const combinedDisabled = useReportDisabled('combined');
  const performanceDisabled = useReportDisabled('performance');
  const antennaCoverageDisabled = useReportDisabled('antennaCoverage');
  const eventsDisabled = useReportDisabled('events');
  const geofencesDisabled = useReportDisabled('geofences');
  const tripsDisabled = useReportDisabled('trips');
  const stopsDisabled = useReportDisabled('stops');
  const summaryDisabled = useReportDisabled('summary');
  const chartDisabled = useReportDisabled('chart');
  const replayDisabled = useReportDisabled('replay');
  const routeDisabled = useReportDisabled('route');
  const logsDisabled = useReportDisabled('logs');
  const scheduledDisabled = useReportDisabled('scheduled');
  const statisticsDisabled = useReportDisabled('statistics');
  const auditDisabled = useReportDisabled('audit');

  const buildLink = (path) => {
    const sourceParams = new URLSearchParams(location.search);
    const deviceIds = sourceParams.getAll('deviceId');
    const groupIds = sourceParams.getAll('groupId');
    if (!deviceIds.length && !groupIds.length) {
      return path;
    }
    const params = new URLSearchParams();
    if (path === '/reports/chart' || path === '/reports/route' || path === '/reports/device-data' || path === '/replay') {
      const firstDeviceId = deviceIds.find((deviceId) => deviceId !== 'all');
      if (firstDeviceId != null) {
        params.append('deviceId', firstDeviceId);
      }
    } else {
      deviceIds.forEach((deviceId) => params.append('deviceId', deviceId));
      groupIds.forEach((groupId) => params.append('groupId', groupId));
    }
    const search = params.toString();
    return search ? `${path}?${search}` : path;
  };

  return (
    <>
      <List>
        {!combinedDisabled && (
          <MenuItem
            title={t('reportCombined')}
            link={buildLink('/reports/combined')}
            permission="reports.combined"
            icon={<StarIcon />}
            selected={location.pathname === '/reports/combined'}
          />
        )}
        {!performanceDisabled && (
          <MenuItem
            title={t('reportPerformance')}
            link={buildLink('/reports/performance')}
            permission="reports.performance"
            icon={<SpeedIcon />}
            selected={location.pathname === '/reports/performance'}
          />
        )}
        {!antennaCoverageDisabled && (
          <MenuItem
            title={t('reportAntennaCoverage')}
            link={buildLink('/reports/antenna-coverage')}
            permission="reports.antennaCoverage"
            icon={<SignalCellularAltIcon />}
            selected={location.pathname === '/reports/antenna-coverage'}
          />
        )}
        {!performanceDisabled && (
          <MenuItem
            title={t('reportDeviceData')}
            link={buildLink('/reports/device-data')}
            permission="reports.deviceData"
            icon={<StorageIcon />}
            selected={location.pathname === '/reports/device-data'}
          />
        )}
        {!eventsDisabled && (
          <MenuItem
            title={t('reportEvents')}
            link={buildLink('/reports/events')}
            permission="reports.events"
            icon={<NotificationsActiveIcon />}
            selected={location.pathname === '/reports/events'}
          />
        )}
        {!geofencesDisabled && (
          <MenuItem
            title={t('sharedGeofences')}
            link={buildLink('/reports/geofences')}
            permission="reports.geofences"
            icon={<PlaceIcon />}
            selected={location.pathname === '/reports/geofences'}
          />
        )}
        {!tripsDisabled && (
          <MenuItem
            title={t('reportTrips')}
            link={buildLink('/reports/trips')}
            permission="reports.trips"
            icon={<PlayCircleFilledIcon />}
            selected={location.pathname === '/reports/trips'}
          />
        )}
        {!stopsDisabled && (
          <MenuItem
            title={t('reportStops')}
            link={buildLink('/reports/stops')}
            permission="reports.stops"
            icon={<PauseCircleFilledIcon />}
            selected={location.pathname === '/reports/stops'}
          />
        )}
        {!summaryDisabled && (
          <MenuItem
            title={t('reportSummary')}
            link={buildLink('/reports/summary')}
            permission="reports.summary"
            icon={<FormatListBulletedIcon />}
            selected={location.pathname === '/reports/summary'}
          />
        )}
        {!chartDisabled && (
          <MenuItem
            title={t('reportChart')}
            link={buildLink('/reports/chart')}
            permission="reports.chart"
            icon={<TrendingUpIcon />}
            selected={location.pathname === '/reports/chart'}
          />
        )}
        {!replayDisabled && (
          <MenuItem title={t('reportReplay')} link={buildLink('/replay')} permission="replay" icon={<RouteIcon />} />
        )}
        {!routeDisabled && (
          <MenuItem
            title={t('reportPositions')}
            link={buildLink('/reports/route')}
            permission="reports.positions"
            icon={<TimelineIcon />}
            selected={location.pathname === '/reports/route'}
          />
        )}
      </List>
      <Divider />
      <List>
        {!logsDisabled && (
          <MenuItem
            title={t('sharedLogs')}
            link="/reports/logs"
            permission="reports.logs"
            icon={<NotesIcon />}
            selected={location.pathname === '/reports/logs'}
          />
        )}
        {!readonly && !scheduledDisabled && (
          <MenuItem
            title={t('reportScheduled')}
            link="/reports/scheduled"
            permission="reports.scheduled"
            icon={<EventRepeatIcon />}
            selected={location.pathname === '/reports/scheduled'}
          />
        )}
        {admin && !statisticsDisabled && (
          <MenuItem
            title={t('statisticsTitle')}
            link="/reports/statistics"
            permission="reports.statistics"
            icon={<BarChartIcon />}
            selected={['/reports/statistics', '/reports/device-statistics'].includes(
              location.pathname,
            )}
          />
        )}
        {admin && !auditDisabled && (
          <MenuItem
            title={t('reportAudit')}
            link="/reports/audit"
            permission="reports.audit"
            icon={<VerifiedUserIcon />}
            selected={location.pathname === '/reports/audit'}
          />
        )}
      </List>
    </>
  );
};

export default ReportsMenu;

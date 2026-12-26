import { Divider, List } from '@mui/material';
import TuneIcon from '@mui/icons-material/Tune';
import DrawIcon from '@mui/icons-material/Draw';
import NotificationsIcon from '@mui/icons-material/Notifications';
import FolderIcon from '@mui/icons-material/Folder';
import PersonIcon from '@mui/icons-material/Person';
import SettingsIcon from '@mui/icons-material/Settings';
import BuildIcon from '@mui/icons-material/Build';
import PeopleIcon from '@mui/icons-material/People';
import TodayIcon from '@mui/icons-material/Today';
import SendIcon from '@mui/icons-material/Send';
import RouterIcon from '@mui/icons-material/Router';
import DnsIcon from '@mui/icons-material/Dns';
import MonitorHeartIcon from '@mui/icons-material/MonitorHeart';
import ArchiveIcon from '@mui/icons-material/Archive';
import HelpIcon from '@mui/icons-material/Help';
import PaymentIcon from '@mui/icons-material/Payment';
import CampaignIcon from '@mui/icons-material/Campaign';
import CalculateIcon from '@mui/icons-material/Calculate';
import MapIcon from '@mui/icons-material/Map';
import CloudDownloadIcon from '@mui/icons-material/CloudDownload';
import { useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useTranslation } from '../../common/components/LocalizationProvider';
import { useAdministrator, useManager, useRestriction } from '../../common/util/permissions';
import useFeatures from '../../common/util/useFeatures';
import MenuItem from '../../common/components/MenuItem';

const SettingsMenu = () => {
  const t = useTranslation();
  const location = useLocation();

  const readonly = useRestriction('readonly');
  const admin = useAdministrator();
  const manager = useManager();
  const userId = useSelector((state) => state.session.user.id);
  const supportLink = useSelector((state) => state.session.server?.attributes?.support);
  const billingLink = useSelector((state) => state.session.user?.attributes?.billingLink);

  const features = useFeatures();

  return (
    <>
      <List>
        <MenuItem
          title={t('sharedPreferences')}
          link="/settings/preferences"
          permission="settings.preferences"
          icon={<TuneIcon />}
          selected={location.pathname === '/settings/preferences'}
        />
        {!readonly && (
          <>
            <MenuItem
              title={t('sharedNotifications')}
              link="/settings/notifications"
              permission="settings.notifications"
              icon={<NotificationsIcon />}
              selected={location.pathname.startsWith('/settings/notification')}
            />
            <MenuItem
              title={t('settingsUser')}
              link={`/settings/user/${userId}`}
              permission="settings.user"
              icon={<PersonIcon />}
              selected={location.pathname === `/settings/user/${userId}`}
            />
            <MenuItem
              title={t('deviceTitle')}
              link="/settings/devices"
              permission="settings.devices"
              icon={<DnsIcon />}
              selected={location.pathname.startsWith('/settings/device')}
            />
            <MenuItem
              title={t('sharedGeofences')}
              link="/geofences"
              permission="settings.geofences"
              icon={<DrawIcon />}
              selected={location.pathname.startsWith('/settings/geofence')}
            />
            {!features.disableGroups && (
              <MenuItem
                title={t('settingsGroups')}
                link="/settings/groups"
                permission="settings.groups"
                icon={<FolderIcon />}
                selected={location.pathname.startsWith('/settings/group')}
              />
            )}
            {!features.disableDrivers && (
              <MenuItem
                title={t('sharedDrivers')}
                link="/settings/drivers"
                permission="settings.drivers"
                icon={<PersonIcon />}
                selected={location.pathname.startsWith('/settings/driver')}
              />
            )}
            {!features.disableCalendars && (
              <MenuItem
                title={t('sharedCalendars')}
                link="/settings/calendars"
                permission="settings.calendars"
                icon={<TodayIcon />}
                selected={location.pathname.startsWith('/settings/calendar')}
              />
            )}
            {!features.disableComputedAttributes && (
              <MenuItem
                title={t('sharedComputedAttributes')}
                link="/settings/attributes"
                permission="settings.attributes"
                icon={<CalculateIcon />}
                selected={location.pathname.startsWith('/settings/attribute')}
              />
            )}
            {!features.disableMaintenance && (
              <MenuItem
                title={t('sharedMaintenance')}
                link="/settings/maintenances"
                permission="settings.maintenance"
                icon={<BuildIcon />}
                selected={location.pathname.startsWith('/settings/maintenance')}
              />
            )}
            {!features.disableSavedCommands && (
              <MenuItem
                title={t('sharedSavedCommands')}
                link="/settings/commands"
                permission="settings.commands"
                icon={<SendIcon />}
                selected={location.pathname.startsWith('/settings/command')}
              />
            )}
          </>
        )}
        {billingLink && (
          <MenuItem title={t('userBilling')} link={billingLink} icon={<PaymentIcon />} />
        )}
        {supportLink && (
          <MenuItem title={t('settingsSupport')} link={supportLink} icon={<HelpIcon />} />
        )}
      </List>
      <Divider />
      <List>
        <MenuItem
          title={t('settingsProtocols')}
          link="/settings/protocols"
          permission="settings.protocols"
          icon={<RouterIcon />}
          selected={location.pathname === '/settings/protocols'}
        />
        <MenuItem
          title={t('settingsDataCollection')}
          link="/settings/data-collection"
          permission="settings.dataCollection"
          icon={<CloudDownloadIcon />}
          selected={location.pathname === '/settings/data-collection'}
        />
        {manager && (
          <>
            <MenuItem
              title={t('serverAnnouncement')}
              link="/settings/announcement"
              permission="settings.announcement"
              icon={<CampaignIcon />}
              selected={location.pathname === '/settings/announcement'}
            />
            {admin && (
              <MenuItem
                title={t('settingsServer')}
                link="/settings/server"
                permission="settings.server"
                icon={<SettingsIcon />}
                selected={location.pathname === '/settings/server'}
              />
            )}
            {admin && (
              <MenuItem
                title={t('settingsServerStatus')}
                link="/settings/server-status"
                permission="settings.serverStatus"
                icon={<MonitorHeartIcon />}
                selected={location.pathname === '/settings/server-status'}
              />
            )}
            {/*
             * پشتیبان‌گیری (requirement #3) فقط برای مدیر اصلی (user id 1) در
             * منو نمایش داده می‌شود؛ مدیران دیگر به صفحه و عملیات آن دسترسی ندارند.
             */}
            {admin && userId === 1 && (
              <MenuItem
                title={t('settingsBackups')}
                link="/settings/backups"
                permission="settings.backups"
                icon={<ArchiveIcon />}
                selected={location.pathname === '/settings/backups'}
              />
            )}
            {admin && (
              <MenuItem
                title="نقشه‌های آفلاین"
                link="/settings/maps"
                permission="settings.maps"
                icon={<MapIcon />}
                selected={location.pathname === '/settings/maps'}
              />
            )}
            <MenuItem
              title={t('settingsUsers')}
              link="/settings/users"
              permission="settings.users"
              icon={<PeopleIcon />}
              selected={
                location.pathname.startsWith('/settings/user') &&
                location.pathname !== `/settings/user/${userId}`
              }
            />
          </>
        )}
      </List>
    </>
  );
};

export default SettingsMenu;

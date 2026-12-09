import { useSelector } from 'react-redux';
import { hasUiPermission } from './uiPermissions';

/*
 * Compatibility adapter for places that still ask whether a report is disabled.
 * The single source of truth is now attributes.uiPermissions.pages. Existing
 * disabledReports entries are also honoured until the user next edits the
 * permission matrix, so removing the duplicate settings panel does not widen
 * access for existing accounts.
 */
export const REPORT_TYPES = [
  { key: 'combined', title: 'reportCombined', path: '/reports/combined', permission: 'reports.combined' },
  { key: 'performance', title: 'reportPerformance', path: '/reports/performance', permission: 'reports.performance' },
  { key: 'antennaCoverage', title: 'reportAntennaCoverage', path: '/reports/antenna-coverage', permission: 'reports.antennaCoverage' },
  { key: 'events', title: 'reportEvents', path: '/reports/events', permission: 'reports.events' },
  { key: 'geofences', title: 'sharedGeofences', path: '/reports/geofences', permission: 'reports.geofences' },
  { key: 'trips', title: 'reportTrips', path: '/reports/trips', permission: 'reports.trips' },
  { key: 'stops', title: 'reportStops', path: '/reports/stops', permission: 'reports.stops' },
  { key: 'summary', title: 'reportSummary', path: '/reports/summary', permission: 'reports.summary' },
  { key: 'chart', title: 'reportChart', path: '/reports/chart', permission: 'reports.chart' },
  { key: 'replay', title: 'reportReplay', path: '/replay', permission: 'replay' },
  { key: 'route', title: 'reportPositions', path: '/reports/route', permission: 'reports.positions' },
  { key: 'logs', title: 'sharedLogs', path: '/reports/logs', permission: 'reports.logs' },
  { key: 'scheduled', title: 'reportScheduled', path: '/reports/scheduled', permission: 'reports.scheduled' },
  { key: 'statistics', title: 'statisticsTitle', path: '/reports/statistics', permission: 'reports.statistics' },
  { key: 'audit', title: 'reportAudit', path: '/reports/audit', permission: 'reports.audit' },
];

const reportPermission = (key) =>
  REPORT_TYPES.find((report) => report.key === key)?.permission || `reports.${key}`;

const isReportDisabled = (user, key) => {
  if (!user) return true;
  if (user.id === 1 && user.administrator) return false;
  const legacy = user.attributes?.disabledReports;
  const reportSectionDisabled = key !== 'replay' && !hasUiPermission(user, 'reports');
  return (Array.isArray(legacy) && legacy.includes(key))
    || reportSectionDisabled
    || !hasUiPermission(user, reportPermission(key));
};

export const useDisabledReports = () =>
  useSelector((state) => REPORT_TYPES.filter((report) => isReportDisabled(state.session.user, report.key)).map((report) => report.key));

export const useReportDisabled = (key) =>
  useSelector((state) => isReportDisabled(state.session.user, key));

export const useReportEnabled = (key) => !useReportDisabled(key);

export const useFirstEnabledReport = () =>
  useSelector((state) => {
    const user = state.session.user;
    if (!user) return null;
    return REPORT_TYPES.find((report) => !isReportDisabled(user, report.key)) || null;
  });

/* Legacy helper kept for data migrations and older integrations. */
export const setReportEnabled = (item, key, enabled) => {
  const disabled = Array.isArray(item.attributes?.disabledReports) ? item.attributes.disabledReports : [];
  const next = enabled ? disabled.filter((it) => it !== key) : [...disabled, key];
  return {
    ...item,
    attributes: {
      ...item.attributes,
      disabledReports: next,
    },
  };
};

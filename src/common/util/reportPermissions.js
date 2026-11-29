import { useSelector } from 'react-redux';

/*
 * Per-user report permissions.
 *
 * The administrator can enable/disable each report type for a user through
 * toggle switches on the user settings page (/settings/user). Disabled report
 * types are stored as a JSON array in the "disabledReports" user attribute,
 * e.g. attributes.disabledReports = ["chart", "replay"].
 *
 * A report type that is not present in the list (or when the attribute is
 * absent entirely) is permitted for the user. The same keys are enforced on
 * the server, so both the UI and the REST API respect the restriction.
 */
export const REPORT_TYPES = [
  { key: 'combined', title: 'reportCombined', path: '/reports/combined' },
  { key: 'performance', title: 'reportPerformance', path: '/reports/performance' },
  { key: 'events', title: 'reportEvents', path: '/reports/events' },
  { key: 'geofences', title: 'sharedGeofences', path: '/reports/geofences' },
  { key: 'trips', title: 'reportTrips', path: '/reports/trips' },
  { key: 'stops', title: 'reportStops', path: '/reports/stops' },
  { key: 'summary', title: 'reportSummary', path: '/reports/summary' },
  { key: 'chart', title: 'reportChart', path: '/reports/chart' },
  { key: 'replay', title: 'reportReplay', path: '/replay' },
  { key: 'route', title: 'reportPositions', path: '/reports/route' },
  { key: 'logs', title: 'sharedLogs', path: '/reports/logs' },
  { key: 'scheduled', title: 'reportScheduled', path: '/reports/scheduled' },
  { key: 'statistics', title: 'statisticsTitle', path: '/reports/statistics' },
  { key: 'audit', title: 'reportAudit', path: '/reports/audit' },
];

const getDisabledReports = (user) => {
  const list = user?.attributes?.disabledReports;
  return Array.isArray(list) ? list : [];
};

export const useDisabledReports = () =>
  useSelector((state) => getDisabledReports(state.session.user));

export const useReportDisabled = (key) =>
  useSelector((state) => getDisabledReports(state.session.user).includes(key));

export const useReportEnabled = (key) => !useReportDisabled(key);

/*
 * Returns the first enabled report in the canonical order, or null when every
 * report is disabled for the user. Used by the bottom menu to decide where the
 * "reports" tab should navigate.
 */
export const useFirstEnabledReport = () =>
  useSelector((state) => {
    const disabled = getDisabledReports(state.session.user);
    return REPORT_TYPES.find((report) => !disabled.includes(report.key)) || null;
  });

export const setReportEnabled = (item, key, enabled) => {
  const disabled = getDisabledReports(item);
  const next = enabled ? disabled.filter((it) => it !== key) : [...disabled, key];
  return {
    ...item,
    attributes: {
      ...item.attributes,
      disabledReports: next,
    },
  };
};

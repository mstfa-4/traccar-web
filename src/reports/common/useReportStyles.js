import { alpha } from '@mui/material/styles';
import { makeStyles } from 'tss-react/mui';

export default makeStyles()((theme) => ({
  container: {
    height: '100%',
    minWidth: 0,
    maxWidth: '100%',
    display: 'flex',
    flexDirection: 'column',
  },
  containerMap: {
    flexBasis: 'var(--report-map-height, 40%)',
    flexShrink: 0,
  },
  containerMain: {
    minWidth: 0,
    maxWidth: '100%',
    overflow: 'auto',
    border: `1px solid ${theme.palette.glass.hairline}`,
    borderRadius: 16,
    backgroundColor: alpha(theme.palette.glass.base, 0.28),
    backdropFilter: 'blur(14px) saturate(160%)',
    WebkitBackdropFilter: 'blur(14px) saturate(160%)',
  },
  header: {
    position: 'sticky',
    left: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  columnAction: {
    width: '1%',
    paddingLeft: theme.spacing(1),
    '@media print': {
      display: 'none',
    },
  },
  columnActionContainer: {
    display: 'flex',
  },
  filter: {
    display: 'flex',
    width: '100%',
    minWidth: 0,
    boxSizing: 'border-box',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: theme.spacing(1.5),
    padding: theme.spacing(2.5, 2, 2),
    '@media (max-width: 600px)': {
      gap: theme.spacing(1),
      padding: theme.spacing(1.5, 1.5, 1.25),
    },
    '@media print': {
      display: 'none !important',
    },
  },
  filterItem: {
    minWidth: 0,
    flex: '1 1 190px',
    '@media (max-width: 600px)': {
      flex: '1 1 100%',
      width: '100%',
    },
  },
  filterButtons: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1),
    minWidth: 0,
    flex: '1 1 190px',
    '@media (max-width: 600px)': {
      flex: '1 1 100%',
      width: '100%',
    },
  },
  filterButton: {
    flex: '1 1 auto',
    minWidth: 0,
  },
  chart: {
    flexGrow: 1,
    overflow: 'hidden',
  },
  actionCellPadding: {
    '&.MuiTableCell-body': {
      paddingTop: 0,
      paddingBottom: 0,
    },
    '@media print': {
      display: 'none',
    },
  },
}));

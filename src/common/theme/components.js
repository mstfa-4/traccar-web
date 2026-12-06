import { alpha } from '@mui/material/styles';

/*
 * One glassmorphism language for the entire application. Surfaces, borders,
 * controls, tables and interaction states are derived from the active palette
 * and light/dark mode instead of using component-specific fixed colors.
 */
const panel = (theme, blur = 18, opacity = 0.58) => ({
  backgroundColor: alpha(theme.palette.glass.base, opacity),
  backgroundImage: 'none',
  backdropFilter: `blur(${blur}px) saturate(180%)`,
  WebkitBackdropFilter: `blur(${blur}px) saturate(180%)`,
});

const focusRing = (theme) => `0 0 0 3px ${alpha(theme.palette.primary.main, 0.16)}`;

export default {
  MuiUseMediaQuery: {
    defaultProps: { noSsr: true },
  },
  MuiPaper: {
    defaultProps: { elevation: 0 },
    styleOverrides: {
      root: ({ theme }) => ({
        ...panel(theme, 18, 0.58),
        border: `1px solid ${theme.palette.glass.hairline}`,
        boxShadow: theme.palette.glass.shadow,
        backgroundClip: 'padding-box',
      }),
    },
  },
  MuiCard: {
    styleOverrides: {
      root: ({ theme }) => ({
        ...panel(theme, 20, 0.62),
        border: `1px solid ${theme.palette.glass.hairline}`,
        borderRadius: 18,
        boxShadow: theme.palette.glass.shadow,
        transition: theme.transitions.create(['border-color', 'box-shadow', 'transform']),
        '&:hover': {
          borderColor: alpha(theme.palette.primary.main, 0.24),
          boxShadow: `0 12px 32px ${alpha(theme.palette.primary.main, 0.1)}`,
        },
      }),
    },
  },
  MuiAppBar: {
    defaultProps: { elevation: 0, color: 'inherit' },
    styleOverrides: {
      root: ({ theme }) => ({
        ...panel(theme, 22, 0.62),
        color: theme.palette.text.primary,
        borderBottom: `1px solid ${theme.palette.glass.hairline}`,
        boxShadow: `0 8px 26px ${alpha(theme.palette.primary.dark, 0.06)}`,
      }),
    },
  },
  MuiDrawer: {
    styleOverrides: {
      paper: ({ theme }) => ({
        ...panel(theme, 24, 0.76),
        borderInlineEnd: `1px solid ${theme.palette.glass.hairline}`,
        boxShadow: `0 0 44px ${alpha(theme.palette.alwaysDark.main, 0.12)}`,
      }),
    },
  },
  MuiBackdrop: {
    styleOverrides: {
      root: ({ theme }) => ({
        backgroundColor: alpha(theme.palette.alwaysDark.main, theme.palette.mode === 'dark' ? 0.64 : 0.34),
        backdropFilter: 'blur(6px)',
        WebkitBackdropFilter: 'blur(6px)',
      }),
    },
  },
  MuiDialog: {
    styleOverrides: {
      paper: ({ theme }) => ({
        ...panel(theme, 26, 0.82),
        border: `1px solid ${theme.palette.glass.hairline}`,
        borderRadius: 22,
        boxShadow: theme.palette.glass.shadowLarge,
        backgroundClip: 'padding-box',
      }),
    },
  },
  MuiMenu: {
    styleOverrides: {
      paper: ({ theme }) => ({
        ...panel(theme, 24, 0.82),
        border: `1px solid ${theme.palette.glass.hairline}`,
        borderRadius: 16,
        boxShadow: theme.palette.glass.shadowLarge,
      }),
    },
  },
  MuiPopover: {
    styleOverrides: {
      paper: ({ theme }) => ({
        ...panel(theme, 24, 0.82),
        border: `1px solid ${theme.palette.glass.hairline}`,
        borderRadius: 16,
        boxShadow: theme.palette.glass.shadowLarge,
      }),
    },
  },
  MuiOutlinedInput: {
    styleOverrides: {
      root: ({ theme }) => ({
        minWidth: 0,
        fontSize: '0.8125rem',
        borderRadius: 13,
        backgroundColor: alpha(theme.palette.glass.base, 0.48),
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        boxShadow: `inset 0 1px 2px ${alpha(theme.palette.alwaysDark.main, 0.035)}`,
        transition: theme.transitions.create(['box-shadow', 'border-color', 'background-color']),
        '& .MuiOutlinedInput-notchedOutline': {
          borderColor: alpha(theme.palette.text.secondary, 0.24),
        },
        '&:hover': {
          backgroundColor: alpha(theme.palette.glass.base, 0.64),
          '& .MuiOutlinedInput-notchedOutline': {
            borderColor: alpha(theme.palette.primary.main, 0.48),
          },
        },
        '&.Mui-focused': {
          backgroundColor: alpha(theme.palette.glass.base, 0.82),
          boxShadow: focusRing(theme),
          '& .MuiOutlinedInput-notchedOutline': {
            borderColor: theme.palette.primary.main,
            borderWidth: 1.5,
          },
        },
        '&.Mui-disabled': {
          backgroundColor: alpha(theme.palette.action.disabledBackground, 0.4),
        },
      }),
      input: {
        minWidth: 0,
        '&::placeholder': { opacity: 0.7 },
      },
    },
  },
  MuiButton: {
    styleOverrides: {
      root: ({ theme }) => ({
        minHeight: 38,
        borderRadius: 13,
        textTransform: 'none',
        fontWeight: 700,
        transition: theme.transitions.create(['background-color', 'box-shadow', 'transform', 'border-color']),
        '&:hover': { transform: 'translateY(-1px)' },
        '&:active': { transform: 'translateY(0) scale(0.985)' },
        '&.Mui-focusVisible': { boxShadow: focusRing(theme) },
      }),
      contained: ({ theme }) => ({
        color: theme.palette.primary.contrastText,
        backgroundImage: `linear-gradient(145deg, ${alpha('#FFFFFF', 0.24)}, transparent 72%)`,
        boxShadow: `0 5px 16px ${alpha(theme.palette.primary.main, 0.28)}, inset 0 1px 0 ${alpha('#FFFFFF', 0.24)}`,
        '&:hover': {
          backgroundImage: `linear-gradient(145deg, ${alpha('#FFFFFF', 0.3)}, transparent 72%)`,
          boxShadow: `0 9px 22px ${alpha(theme.palette.primary.main, 0.34)}, inset 0 1px 0 ${alpha('#FFFFFF', 0.28)}`,
        },
      }),
      outlined: ({ theme }) => ({
        backgroundColor: alpha(theme.palette.glass.base, 0.5),
        backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
        borderColor: alpha(theme.palette.primary.main, 0.32),
        '&:hover': {
          backgroundColor: alpha(theme.palette.primary.main, 0.08),
          borderColor: alpha(theme.palette.primary.main, 0.64),
          boxShadow: `0 6px 16px ${alpha(theme.palette.primary.main, 0.12)}`,
        },
      }),
      text: ({ theme }) => ({
        '&:hover': { backgroundColor: alpha(theme.palette.primary.main, 0.08) },
      }),
    },
  },
  MuiIconButton: {
    styleOverrides: {
      root: ({ theme }) => ({
        borderRadius: 13,
        transition: theme.transitions.create(['background-color', 'box-shadow', 'transform', 'color']),
        '&:hover': {
          color: theme.palette.primary.main,
          backgroundColor: alpha(theme.palette.primary.main, 0.1),
          boxShadow: `0 5px 16px ${alpha(theme.palette.primary.main, 0.09)}`,
        },
        '&:active': { transform: 'scale(0.93)' },
        '&.Mui-focusVisible': { boxShadow: focusRing(theme) },
      }),
    },
  },
  MuiListItemButton: {
    styleOverrides: {
      root: ({ theme }) => ({
        marginInline: theme.spacing(0.75),
        paddingTop: 9,
        paddingBottom: 9,
        borderRadius: 13,
        transition: theme.transitions.create(['background-color', 'box-shadow', 'color', 'transform']),
        '&:hover': {
          backgroundColor: alpha(theme.palette.primary.main, 0.075),
          transform: 'translateX(-1px)',
        },
        '&.Mui-selected': {
          color: theme.palette.primary.main,
          backgroundColor: alpha(theme.palette.primary.main, 0.14),
          boxShadow: `inset 0 0 0 1px ${alpha(theme.palette.primary.main, 0.2)}`,
          '&:hover': { backgroundColor: alpha(theme.palette.primary.main, 0.19) },
          '& .MuiListItemIcon-root': { color: theme.palette.primary.main },
        },
      }),
    },
  },
  MuiTableContainer: {
    styleOverrides: {
      root: ({ theme }) => ({
        maxWidth: '100%',
        border: `1px solid ${theme.palette.glass.hairline}`,
        borderRadius: 16,
        backgroundColor: alpha(theme.palette.glass.base, 0.42),
        backdropFilter: 'blur(14px) saturate(160%)',
        WebkitBackdropFilter: 'blur(14px) saturate(160%)',
        boxShadow: theme.palette.glass.shadow,
        scrollbarWidth: 'thin',
        scrollbarColor: `${alpha(theme.palette.primary.main, 0.32)} transparent`,
      }),
    },
  },
  MuiTable: {
    styleOverrides: {
      root: { borderCollapse: 'separate', borderSpacing: 0 },
    },
  },
  MuiTableHead: {
    styleOverrides: {
      root: ({ theme }) => ({
        backgroundColor: alpha(theme.palette.glass.base, 0.58),
      }),
    },
  },
  MuiTableRow: {
    styleOverrides: {
      root: ({ theme }) => ({
        transition: theme.transitions.create('background-color'),
        '&:hover': { backgroundColor: alpha(theme.palette.primary.main, 0.055) },
        '&.Mui-selected': {
          backgroundColor: alpha(theme.palette.primary.main, 0.1),
          '&:hover': { backgroundColor: alpha(theme.palette.primary.main, 0.15) },
        },
      }),
    },
  },
  MuiTableCell: {
    styleOverrides: {
      root: ({ theme }) => ({
        fontSize: '0.8125rem',
        borderBottomColor: alpha(theme.palette.divider, 0.8),
        '@media print': { color: theme.palette.alwaysDark.main },
      }),
      head: ({ theme }) => ({
        color: theme.palette.text.secondary,
        fontWeight: 800,
        whiteSpace: 'nowrap',
        backgroundColor: alpha(theme.palette.glass.base, 0.76),
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        borderBottom: `1px solid ${alpha(theme.palette.primary.main, 0.18)}`,
      }),
    },
  },
  MuiChip: {
    styleOverrides: {
      root: ({ theme }) => ({
        borderRadius: 14,
        fontWeight: 700,
        fontSize: '0.75rem',
        borderColor: alpha(theme.palette.primary.main, 0.22),
      }),
    },
  },
  MuiMenuItem: {
    styleOverrides: {
      root: ({ theme }) => ({
        minHeight: 42,
        borderRadius: 10,
        marginInline: 5,
        fontSize: '0.8125rem',
        '&:hover': { backgroundColor: alpha(theme.palette.primary.main, 0.09) },
        '&.Mui-selected': {
          backgroundColor: alpha(theme.palette.primary.main, 0.13),
          '&:hover': { backgroundColor: alpha(theme.palette.primary.main, 0.18) },
        },
      }),
    },
  },
  MuiFormLabel: {
    styleOverrides: {
      root: ({ theme }) => ({
        fontSize: '0.8125rem',
        '&.Mui-focused': { color: theme.palette.primary.main },
      }),
    },
  },
  MuiCheckbox: {
    styleOverrides: {
      root: ({ theme }) => ({
        borderRadius: 8,
        color: alpha(theme.palette.text.secondary, 0.68),
        '&.Mui-checked': { color: theme.palette.primary.main },
        '&:hover': { backgroundColor: alpha(theme.palette.primary.main, 0.09) },
      }),
    },
  },
  MuiRadio: {
    styleOverrides: {
      root: ({ theme }) => ({
        color: alpha(theme.palette.text.secondary, 0.68),
        '&.Mui-checked': { color: theme.palette.primary.main },
        '&:hover': { backgroundColor: alpha(theme.palette.primary.main, 0.09) },
      }),
    },
  },
  MuiSwitch: {
    styleOverrides: {
      thumb: { backgroundColor: '#FFFFFF', boxShadow: '0 2px 6px rgba(15, 23, 42, 0.3)' },
      track: ({ theme }) => ({
        backgroundColor: alpha(theme.palette.text.secondary, 0.28),
        opacity: 1,
        backdropFilter: 'blur(8px)',
      }),
      switchBase: ({ theme }) => ({
        '&.Mui-checked': {
          color: theme.palette.primary.main,
          '& + .MuiSwitch-track': { backgroundColor: alpha(theme.palette.primary.main, 0.58), opacity: 1 },
        },
      }),
    },
  },
  MuiTabs: {
    styleOverrides: {
      root: ({ theme }) => ({
        minHeight: 42,
        borderRadius: 14,
        backgroundColor: alpha(theme.palette.glass.base, 0.34),
      }),
      indicator: ({ theme }) => ({
        height: 3,
        borderRadius: 99,
        backgroundColor: theme.palette.primary.main,
        boxShadow: `0 0 12px ${alpha(theme.palette.primary.main, 0.38)}`,
      }),
    },
  },
  MuiTab: {
    styleOverrides: {
      root: ({ theme }) => ({
        minHeight: 42,
        fontWeight: 700,
        textTransform: 'none',
        transition: theme.transitions.create(['color', 'background-color']),
        '&.Mui-selected': { color: theme.palette.primary.main },
      }),
    },
  },
  MuiAccordion: {
    styleOverrides: {
      root: ({ theme }) => ({
        ...panel(theme, 18, 0.54),
        border: `1px solid ${theme.palette.glass.hairline}`,
        borderRadius: '16px !important',
        boxShadow: theme.palette.glass.shadow,
        '&::before': { display: 'none' },
        '& + &': { marginTop: theme.spacing(1) },
      }),
    },
  },
  MuiAlert: {
    styleOverrides: {
      root: ({ theme }) => ({
        borderRadius: 14,
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        border: `1px solid ${theme.palette.glass.hairline}`,
      }),
      standardInfo: ({ theme }) => ({ backgroundColor: alpha(theme.palette.info.main, 0.1) }),
      standardSuccess: ({ theme }) => ({ backgroundColor: alpha(theme.palette.success.main, 0.1) }),
      standardWarning: ({ theme }) => ({ backgroundColor: alpha(theme.palette.warning.main, 0.1) }),
      standardError: ({ theme }) => ({ backgroundColor: alpha(theme.palette.error.main, 0.1) }),
    },
  },
  MuiTooltip: {
    defaultProps: { enterDelay: 450, enterNextDelay: 350 },
    styleOverrides: {
      tooltip: ({ theme }) => ({
        borderRadius: 10,
        fontSize: '0.75rem',
        color: theme.palette.primary.contrastText,
        backgroundColor: alpha(theme.palette.alwaysDark.main, 0.86),
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        boxShadow: theme.palette.glass.shadowLarge,
      }),
      arrow: ({ theme }) => ({ color: alpha(theme.palette.alwaysDark.main, 0.86) }),
    },
  },
  MuiSnackbarContent: {
    styleOverrides: {
      root: ({ theme }) => ({
        ...panel(theme, 20, 0.8),
        color: theme.palette.text.primary,
        border: `1px solid ${theme.palette.glass.hairline}`,
        borderRadius: 14,
        boxShadow: theme.palette.glass.shadowLarge,
      }),
    },
  },
  MuiPaginationItem: {
    styleOverrides: {
      root: ({ theme }) => ({
        borderRadius: 10,
        '&.Mui-selected': {
          color: theme.palette.primary.main,
          backgroundColor: alpha(theme.palette.primary.main, 0.13),
          boxShadow: `inset 0 0 0 1px ${alpha(theme.palette.primary.main, 0.2)}`,
        },
      }),
    },
  },
  MuiFormControl: {
    defaultProps: { size: 'small' },
  },
  MuiSnackbar: {
    defaultProps: { anchorOrigin: { vertical: 'bottom', horizontal: 'center' } },
  },
};

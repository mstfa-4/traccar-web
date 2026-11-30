import { alpha } from '@mui/material/styles';

const surface = (theme, opacity = 0.94, blur = 14) => ({
  backgroundColor: alpha(theme.palette.glass.base, opacity),
  backgroundImage: 'none',
  backdropFilter: `blur(${blur}px) saturate(150%)`,
  WebkitBackdropFilter: `blur(${blur}px) saturate(150%)`,
});

const focusRing = (theme) => `0 0 0 3px ${alpha(theme.palette.primary.main, 0.16)}`;

export default {
  MuiCssBaseline: {
    styleOverrides: (theme) => ({
      html: {
        minHeight: '100%',
        scrollBehavior: 'smooth',
        scrollbarGutter: 'stable',
      },
      body: {
        minHeight: '100%',
        color: theme.palette.text.primary,
        backgroundColor: theme.palette.background.default,
        fontFeatureSettings: '"ss01"',
        WebkitFontSmoothing: 'antialiased',
        MozOsxFontSmoothing: 'grayscale',
      },
      '#root, .root': {
        minHeight: '100vh',
        '@supports (height: 100dvh)': { minHeight: '100dvh' },
      },
      '*, *::before, *::after': {
        boxSizing: 'border-box',
      },
      '::selection': {
        color: theme.palette.primary.contrastText,
        backgroundColor: alpha(theme.palette.primary.main, 0.72),
      },
      '*:focus-visible': {
        outline: `2px solid ${alpha(theme.palette.primary.main, 0.8)}`,
        outlineOffset: 2,
      },
      '::-webkit-scrollbar': {
        width: 9,
        height: 9,
      },
      '::-webkit-scrollbar-thumb': {
        border: '2px solid transparent',
        borderRadius: 12,
        backgroundClip: 'padding-box',
        backgroundColor: alpha(theme.palette.text.secondary, 0.24),
      },
      '::-webkit-scrollbar-thumb:hover': {
        backgroundColor: alpha(theme.palette.text.secondary, 0.42),
      },
      '@media (prefers-reduced-motion: reduce)': {
        '*, *::before, *::after': {
          scrollBehavior: 'auto !important',
          animationDuration: '0.01ms !important',
          animationIterationCount: '1 !important',
          transitionDuration: '0.01ms !important',
        },
      },
    }),
  },
  MuiUseMediaQuery: {
    defaultProps: {
      noSsr: true,
    },
  },
  MuiPaper: {
    defaultProps: {
      elevation: 0,
    },
    styleOverrides: {
      root: ({ theme }) => ({
        ...surface(theme, theme.palette.mode === 'dark' ? 0.94 : 0.9, 14),
        border: `1px solid ${theme.palette.glass.hairline}`,
        borderRadius: 16,
        boxShadow: theme.palette.glass.shadow,
        '&.MuiPaper-square': {
          borderRadius: 0,
        },
      }),
    },
  },
  MuiCard: {
    styleOverrides: {
      root: ({ theme }) => ({
        borderRadius: 18,
        overflow: 'hidden',
        transition: theme.transitions.create(['border-color', 'box-shadow', 'transform'], {
          duration: theme.transitions.duration.short,
        }),
      }),
    },
  },
  MuiCardContent: {
    styleOverrides: {
      root: {
        padding: 20,
        '&:last-child': { paddingBottom: 20 },
        '@media (max-width: 600px)': {
          padding: 15,
          '&:last-child': { paddingBottom: 15 },
        },
      },
    },
  },
  MuiCardActions: {
    styleOverrides: {
      root: {
        padding: '8px 16px 14px',
        gap: 8,
        flexWrap: 'wrap',
      },
    },
  },
  MuiAppBar: {
    defaultProps: {
      elevation: 0,
      color: 'inherit',
    },
    styleOverrides: {
      root: ({ theme }) => ({
        ...surface(theme, 0.94, 16),
        color: theme.palette.text.primary,
        border: 0,
        borderBottom: `1px solid ${theme.palette.divider}`,
        boxShadow: '0 3px 16px rgba(15, 23, 42, 0.045)',
      }),
    },
  },
  MuiToolbar: {
    styleOverrides: {
      root: {
        minHeight: 60,
        '@media (max-width: 600px)': {
          minHeight: 56,
          paddingInline: 12,
        },
      },
    },
  },
  MuiDrawer: {
    styleOverrides: {
      paper: ({ theme }) => ({
        borderInlineEnd: `1px solid ${theme.palette.glass.hairline}`,
        borderRadius: 0,
        ...surface(theme, theme.palette.mode === 'dark' ? 0.98 : 0.96, 16),
        boxShadow: '0 10px 40px rgba(15, 23, 42, 0.08)',
      }),
    },
  },
  MuiBackdrop: {
    styleOverrides: {
      root: ({ theme }) => ({
        backgroundColor: alpha(
          theme.palette.alwaysDark.main,
          theme.palette.mode === 'dark' ? 0.68 : 0.38,
        ),
        backdropFilter: 'blur(5px)',
        WebkitBackdropFilter: 'blur(5px)',
      }),
    },
  },
  MuiDialog: {
    styleOverrides: {
      paper: ({ theme }) => ({
        borderRadius: 20,
        ...surface(theme, 0.98, 18),
        border: `1px solid ${theme.palette.glass.hairline}`,
        boxShadow: theme.palette.glass.shadowLarge,
        margin: 16,
        '@media (max-width: 600px)': {
          margin: 10,
          width: 'calc(100% - 20px)',
          maxWidth: 'calc(100% - 20px)',
          borderRadius: 17,
        },
      }),
    },
  },
  MuiMenu: {
    styleOverrides: {
      paper: ({ theme }) => ({
        borderRadius: 14,
        ...surface(theme, 0.98, 16),
        border: `1px solid ${theme.palette.glass.hairline}`,
        boxShadow: '0 14px 40px rgba(15, 23, 42, 0.14)',
      }),
    },
  },
  MuiPopover: {
    styleOverrides: {
      paper: ({ theme }) => ({
        borderRadius: 14,
        ...surface(theme, 0.98, 16),
        border: `1px solid ${theme.palette.glass.hairline}`,
        boxShadow: '0 14px 40px rgba(15, 23, 42, 0.14)',
      }),
    },
  },
  MuiInputBase: {
    styleOverrides: {
      root: ({ theme }) => ({
        color: theme.palette.text.primary,
        fontSize: '0.875rem',
        lineHeight: 1.5,
      }),
      input: {
        '&::placeholder': {
          opacity: 0.72,
        },
      },
    },
  },
  MuiOutlinedInput: {
    styleOverrides: {
      root: ({ theme }) => ({
        minHeight: 44,
        fontSize: '0.875rem',
        backgroundColor: alpha(
          theme.palette.glass.base,
          theme.palette.mode === 'dark' ? 0.72 : 0.96,
        ),
        borderRadius: 12,
        transition: theme.transitions.create(['box-shadow', 'border-color', 'background-color'], {
          duration: theme.transitions.duration.short,
        }),
        '& .MuiOutlinedInput-notchedOutline': {
          borderColor: alpha(theme.palette.text.secondary, 0.22),
          transition: theme.transitions.create('border-color'),
        },
        '&:hover': {
          backgroundColor: alpha(theme.palette.glass.base, 0.98),
          '& .MuiOutlinedInput-notchedOutline': {
            borderColor: alpha(theme.palette.primary.main, 0.52),
          },
        },
        '&.Mui-focused': {
          backgroundColor: theme.palette.background.paper,
          boxShadow: focusRing(theme),
        },
        '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
          borderColor: theme.palette.primary.main,
          borderWidth: 1.5,
        },
        '&.Mui-error .MuiOutlinedInput-notchedOutline': {
          borderColor: theme.palette.error.main,
        },
        '&.Mui-disabled': {
          backgroundColor: alpha(theme.palette.action.disabledBackground, 0.5),
        },
      }),
      input: {
        padding: '10px 13px',
        '&.MuiInputBase-inputSizeSmall': {
          padding: '9px 12px',
        },
      },
      notchedOutline: {
        borderRadius: 12,
      },
    },
  },
  MuiInputLabel: {
    styleOverrides: {
      root: ({ theme }) => ({
        fontSize: '0.82rem',
        fontWeight: 600,
        color: theme.palette.text.secondary,
        '&.Mui-focused': { color: theme.palette.primary.main },
      }),
    },
  },
  MuiFormLabel: {
    styleOverrides: {
      root: {
        fontSize: '0.82rem',
        fontWeight: 600,
      },
    },
  },
  MuiFormHelperText: {
    styleOverrides: {
      root: {
        marginInline: 4,
        marginTop: 5,
        fontSize: '0.72rem',
      },
    },
  },
  MuiSelect: {
    styleOverrides: {
      select: {
        minHeight: 'unset',
        display: 'flex',
        alignItems: 'center',
      },
    },
  },
  MuiButton: {
    styleOverrides: {
      root: ({ theme }) => ({
        minHeight: 40,
        paddingInline: 16,
        borderRadius: 12,
        textTransform: 'none',
        fontWeight: 700,
        fontSize: '0.84rem',
        lineHeight: 1.5,
        boxShadow: 'none',
        transition: theme.transitions.create(
          ['background-color', 'box-shadow', 'transform', 'border-color'],
          {
            duration: theme.transitions.duration.short,
          },
        ),
        '&:active': { transform: 'translateY(1px)' },
        '&.Mui-disabled': { opacity: 0.56 },
      }),
      contained: ({ theme, ownerState }) => {
        const color = theme.palette[ownerState.color] || theme.palette.primary;
        const light = color.light || color.main;
        const dark = color.dark || color.main;
        return {
          color: color.contrastText || theme.palette.primary.contrastText,
          backgroundImage: `linear-gradient(135deg, ${color.main}, ${dark})`,
          boxShadow: `0 5px 14px ${alpha(color.main, 0.22)}`,
          '&:hover': {
            backgroundImage: `linear-gradient(135deg, ${light}, ${color.main})`,
            boxShadow: `0 7px 18px ${alpha(color.main, 0.3)}`,
          },
        };
      },
      outlined: ({ theme, ownerState }) => {
        const color = theme.palette[ownerState.color] || theme.palette.primary;
        return {
          borderColor: alpha(color.main, 0.32),
          backgroundColor: alpha(theme.palette.glass.base, 0.58),
          '&:hover': {
            borderColor: alpha(color.main, 0.64),
            backgroundColor: alpha(color.main, 0.06),
          },
        };
      },
      text: ({ theme, ownerState }) => {
        const color = theme.palette[ownerState.color] || theme.palette.primary;
        return {
          '&:hover': { backgroundColor: alpha(color.main, 0.08) },
        };
      },
      sizeSmall: {
        minHeight: 34,
        paddingInline: 12,
        fontSize: '0.78rem',
        borderRadius: 10,
      },
      sizeLarge: {
        minHeight: 46,
        paddingInline: 22,
        borderRadius: 13,
      },
    },
  },
  MuiButtonGroup: {
    styleOverrides: {
      root: { borderRadius: 12, overflow: 'hidden' },
    },
  },
  MuiIconButton: {
    styleOverrides: {
      root: ({ theme }) => ({
        borderRadius: 11,
        transition: theme.transitions.create(
          ['background-color', 'box-shadow', 'transform', 'color'],
          {
            duration: theme.transitions.duration.shortest,
          },
        ),
        '&:hover': {
          backgroundColor: alpha(theme.palette.primary.main, 0.09),
          color: theme.palette.primary.main,
        },
        '&:active': { transform: 'scale(0.94)' },
        '&.Mui-disabled': { opacity: 0.42 },
      }),
      sizeSmall: { padding: 6 },
    },
  },
  MuiListItemButton: {
    styleOverrides: {
      root: ({ theme }) => ({
        borderRadius: 11,
        marginInline: 8,
        paddingBlock: 9,
        transition: theme.transitions.create(['background-color', 'color'], {
          duration: theme.transitions.duration.short,
        }),
        '&.Mui-selected': {
          backgroundColor: alpha(theme.palette.primary.main, 0.11),
          color: theme.palette.primary.main,
          boxShadow: `inset 0 0 0 1px ${alpha(theme.palette.primary.main, 0.12)}`,
          '&:hover': { backgroundColor: alpha(theme.palette.primary.main, 0.16) },
          '& .MuiListItemIcon-root': { color: theme.palette.primary.main },
        },
      }),
    },
  },
  MuiListSubheader: {
    styleOverrides: {
      root: ({ theme }) => ({
        color: theme.palette.text.secondary,
        backgroundColor: 'transparent',
        fontSize: '0.72rem',
        fontWeight: 800,
        lineHeight: '36px',
      }),
    },
  },
  MuiTableContainer: {
    styleOverrides: {
      root: ({ theme }) => ({
        border: `1px solid ${theme.palette.divider}`,
        borderRadius: 15,
        backgroundColor: alpha(theme.palette.background.paper, 0.72),
        boxShadow: '0 2px 12px rgba(15, 23, 42, 0.035)',
        scrollbarWidth: 'thin',
      }),
    },
  },
  MuiTable: {
    styleOverrides: {
      root: {
        borderCollapse: 'separate',
        borderSpacing: 0,
      },
    },
  },
  MuiTableCell: {
    styleOverrides: {
      head: ({ theme }) => ({
        position: 'sticky',
        top: 0,
        zIndex: 1,
        backgroundColor:
          theme.palette.mode === 'dark' ? alpha(theme.palette.glass.base, 0.98) : '#F5F8FC',
        color: theme.palette.text.secondary,
        fontWeight: 800,
        fontSize: '0.76rem',
        whiteSpace: 'nowrap',
        borderBottom: `1px solid ${theme.palette.divider}`,
      }),
      root: ({ theme }) => ({
        padding: '11px 14px',
        fontSize: '0.82rem',
        borderBottom: `1px solid ${alpha(theme.palette.divider, 0.72)}`,
        '@media print': { color: theme.palette.alwaysDark.main },
      }),
    },
  },
  MuiTableRow: {
    styleOverrides: {
      root: ({ theme }) => ({
        transition: theme.transitions.create('background-color', { duration: 120 }),
        '&:last-child td, &:last-child th': { borderBottom: 0 },
        '&:hover': { backgroundColor: alpha(theme.palette.primary.main, 0.035) },
      }),
    },
  },
  MuiChip: {
    styleOverrides: {
      root: {
        height: 28,
        borderRadius: 9,
        fontWeight: 700,
        fontSize: '0.74rem',
      },
      label: { paddingInline: 10 },
      outlined: ({ theme }) => ({
        borderColor: alpha(theme.palette.text.secondary, 0.22),
      }),
    },
  },
  MuiTooltip: {
    defaultProps: { enterDelay: 450, enterNextDelay: 450, arrow: true },
    styleOverrides: {
      tooltip: ({ theme }) => ({
        borderRadius: 9,
        padding: '7px 10px',
        fontSize: '0.72rem',
        fontWeight: 600,
        color: '#FFFFFF',
        backgroundColor: alpha(theme.palette.alwaysDark.main, 0.94),
        boxShadow: '0 8px 24px rgba(15, 23, 42, 0.2)',
      }),
      arrow: ({ theme }) => ({ color: alpha(theme.palette.alwaysDark.main, 0.94) }),
    },
  },
  MuiSnackbarContent: {
    styleOverrides: {
      root: ({ theme }) => ({
        borderRadius: 13,
        color: '#FFFFFF',
        backgroundColor: alpha(theme.palette.alwaysDark.main, 0.94),
        boxShadow: '0 12px 32px rgba(15, 23, 42, 0.24)',
      }),
    },
  },
  MuiAlert: {
    styleOverrides: {
      root: ({ theme }) => ({
        borderRadius: 13,
        border: `1px solid ${theme.palette.divider}`,
        alignItems: 'center',
      }),
      standardSuccess: ({ theme }) => ({ backgroundColor: alpha(theme.palette.success.main, 0.1) }),
      standardError: ({ theme }) => ({ backgroundColor: alpha(theme.palette.error.main, 0.1) }),
      standardWarning: ({ theme }) => ({
        backgroundColor: alpha(theme.palette.warning.main, 0.12),
      }),
      standardInfo: ({ theme }) => ({ backgroundColor: alpha(theme.palette.info.main, 0.1) }),
    },
  },
  MuiSwitch: {
    styleOverrides: {
      root: { padding: 8 },
      thumb: {
        backgroundColor: '#FFFFFF',
        boxShadow: '0 2px 5px rgba(15, 23, 42, 0.22)',
      },
      track: {
        borderRadius: 20,
        opacity: 1,
        backgroundColor: '#AAB4C3',
      },
      switchBase: ({ theme }) => ({
        '&.Mui-checked': {
          color: '#FFFFFF',
          '& + .MuiSwitch-track': {
            backgroundColor: theme.palette.primary.main,
            opacity: 1,
          },
        },
      }),
    },
  },
  MuiCheckbox: {
    styleOverrides: {
      root: ({ theme }) => ({
        borderRadius: 7,
        padding: 7,
        '&.Mui-checked': { color: theme.palette.primary.main },
      }),
    },
  },
  MuiRadio: {
    styleOverrides: {
      root: ({ theme }) => ({
        padding: 7,
        '&.Mui-checked': { color: theme.palette.primary.main },
      }),
    },
  },
  MuiFormControlLabel: {
    styleOverrides: {
      label: ({ theme }) => ({
        color: theme.palette.text.primary,
        fontSize: '0.82rem',
      }),
    },
  },
  MuiTabs: {
    styleOverrides: {
      root: { minHeight: 44 },
      indicator: ({ theme }) => ({
        height: 3,
        borderRadius: 3,
        backgroundColor: theme.palette.primary.main,
      }),
    },
  },
  MuiTab: {
    styleOverrides: {
      root: ({ theme }) => ({
        minHeight: 44,
        minWidth: 72,
        paddingInline: 15,
        textTransform: 'none',
        fontWeight: 700,
        fontSize: '0.82rem',
        color: theme.palette.text.secondary,
        '&.Mui-selected': { color: theme.palette.primary.main },
      }),
    },
  },
  MuiPaginationItem: {
    styleOverrides: {
      root: ({ theme }) => ({
        borderRadius: 9,
        '&.Mui-selected': {
          backgroundColor: alpha(theme.palette.primary.main, 0.13),
          color: theme.palette.primary.main,
        },
      }),
    },
  },
  MuiFab: {
    styleOverrides: {
      root: ({ theme }) => ({
        boxShadow: `0 8px 22px ${alpha(theme.palette.primary.main, 0.25)}`,
      }),
    },
  },
  MuiBottomNavigation: {
    styleOverrides: {
      root: ({ theme }) => ({
        height: 64,
        ...surface(theme, 0.97, 18),
        borderTop: `1px solid ${theme.palette.divider}`,
        boxShadow: '0 -5px 20px rgba(15, 23, 42, 0.055)',
        '@media (max-width: 600px)': { height: 62 },
      }),
    },
  },
  MuiBottomNavigationAction: {
    styleOverrides: {
      root: ({ theme }) => ({
        minWidth: 54,
        maxWidth: 120,
        paddingTop: 7,
        color: theme.palette.text.secondary,
        '&.Mui-selected': { color: theme.palette.primary.main },
      }),
      label: { fontSize: '0.67rem', fontWeight: 700, '&.Mui-selected': { fontSize: '0.7rem' } },
    },
  },
  MuiAccordion: {
    styleOverrides: {
      root: ({ theme }) => ({
        border: `1px solid ${theme.palette.divider}`,
        borderRadius: '14px !important',
        overflow: 'hidden',
        '&::before': { display: 'none' },
        '& + &': { marginTop: 10 },
      }),
    },
  },
  MuiAccordionSummary: {
    styleOverrides: {
      root: { minHeight: 52, paddingInline: 16 },
      content: { marginBlock: 12 },
    },
  },
  MuiAccordionDetails: {
    styleOverrides: {
      root: { padding: '8px 16px 18px' },
    },
  },
  MuiSkeleton: {
    styleOverrides: {
      root: ({ theme }) => ({
        borderRadius: 8,
        backgroundColor: alpha(theme.palette.text.secondary, 0.1),
      }),
    },
  },
  MuiFormControl: {
    defaultProps: { size: 'small' },
  },
  MuiSnackbar: {
    defaultProps: {
      anchorOrigin: { vertical: 'bottom', horizontal: 'center' },
    },
  },
};

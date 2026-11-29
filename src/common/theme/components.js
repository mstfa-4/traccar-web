import { alpha } from '@mui/material/styles';

/*
 * iOS-style frosted glass recipes. These are applied at the theme level so the
 * whole UI (papers, bars, drawers, dialogs, menus, inputs...) shares one look.
 * All colors derive from theme.palette.glass which is built from the user's
 * selected palette and light/dark mode, so panels, sidebars, text, icons and
 * buttons all follow the per-user theme (requirement #4).
 */

const panel = (theme, blur = 18, opacity = 0.55) => ({
  backgroundColor: alpha(theme.palette.glass.base, opacity),
  backdropFilter: `blur(${blur}px) saturate(180%)`,
  WebkitBackdropFilter: `blur(${blur}px) saturate(180%)`,
});

export default {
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
        backgroundImage: 'none',
        ...panel(theme, 18, 0.55),
        border: `1px solid ${theme.palette.glass.hairline}`,
        boxShadow: theme.palette.glass.shadow,
      }),
    },
  },
  MuiAppBar: {
    defaultProps: {
      elevation: 0,
      color: 'inherit',
    },
    styleOverrides: {
      root: ({ theme }) => ({
        ...panel(theme, 20, 0.5),
        color: theme.palette.text.primary,
        borderBottom: `1px solid ${theme.palette.glass.hairline}`,
        boxShadow: '0 1px 0 rgba(15, 23, 42, 0.04)',
      }),
    },
  },
  MuiDrawer: {
    styleOverrides: {
      paper: ({ theme }) => ({
        borderInlineEnd: `1px solid ${theme.palette.glass.hairline}`,
        backgroundImage: 'none',
        ...panel(theme, 22, 0.6),
        boxShadow: '0 0 40px rgba(15, 23, 42, 0.10)',
      }),
    },
  },
  MuiBackdrop: {
    styleOverrides: {
      root: ({ theme }) => ({
        backgroundColor: alpha(
          theme.palette.alwaysDark.main,
          theme.palette.mode === 'dark' ? 0.6 : 0.3,
        ),
        backdropFilter: 'blur(4px)',
        WebkitBackdropFilter: 'blur(4px)',
      }),
    },
  },
  MuiDialog: {
    styleOverrides: {
      paper: ({ theme }) => ({
        borderRadius: 20,
        backgroundImage: 'none',
        ...panel(theme, 24, 0.72),
        border: `1px solid ${theme.palette.glass.hairline}`,
        boxShadow: theme.palette.glass.shadowLarge,
      }),
    },
  },
  MuiMenu: {
    styleOverrides: {
      paper: ({ theme }) => ({
        borderRadius: 14,
        ...panel(theme, 22, 0.72),
        border: `1px solid ${theme.palette.glass.hairline}`,
        boxShadow: '0 16px 44px rgba(15, 23, 42, 0.16)',
      }),
    },
  },
  MuiPopover: {
    styleOverrides: {
      paper: ({ theme }) => ({
        borderRadius: 14,
        ...panel(theme, 22, 0.72),
        border: `1px solid ${theme.palette.glass.hairline}`,
        boxShadow: '0 16px 44px rgba(15, 23, 42, 0.16)',
      }),
    },
  },
  MuiOutlinedInput: {
    styleOverrides: {
      root: ({ theme }) => ({
        // متن فیلدها در اندازه‌ی استاندارد ۱۳ پیکسل (requirement #1)
        fontSize: '0.8125rem',
        backgroundColor: alpha(theme.palette.glass.base, 0.45),
        backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
        borderRadius: 12,
        transition: theme.transitions.create(['box-shadow', 'border-color', 'background-color'], {
          duration: theme.transitions.duration.short,
        }),
        boxShadow: 'inset 0 1px 2px rgba(15, 23, 42, 0.04)',
        '& .MuiOutlinedInput-notchedOutline': {
          borderColor: alpha(theme.palette.text.disabled, 0.4),
        },
        '&:hover': {
          backgroundColor: alpha(theme.palette.glass.base, 0.55),
        },
        '&:hover .MuiOutlinedInput-notchedOutline': {
          borderColor: alpha(theme.palette.text.disabled, 0.6),
        },
        '&.Mui-focused': {
          backgroundColor: alpha(theme.palette.glass.base, 0.72),
          boxShadow: `0 0 0 3px ${alpha(theme.palette.primary.main, 0.14)}`,
        },
        '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
          borderWidth: '1.5px',
        },
      }),
    },
  },
  MuiButton: {
    styleOverrides: {
      root: {
        borderRadius: 12,
        textTransform: 'none',
        boxShadow: 'none',
        '&:hover': {
          boxShadow: 'none',
        },
      },
      contained: ({ theme }) => ({
        color: theme.palette.primary.contrastText,
        backgroundImage: `linear-gradient(180deg, ${alpha('#FFFFFF', 0.22)}, ${alpha('#FFFFFF', 0)})`,
        boxShadow: `0 4px 14px ${alpha(theme.palette.primary.main, 0.32)}, inset 0 1px 0 ${alpha(
          '#FFFFFF',
          0.28,
        )}`,
        '&:hover': {
          backgroundImage: `linear-gradient(180deg, ${alpha('#FFFFFF', 0.26)}, ${alpha('#FFFFFF', 0)})`,
          boxShadow: `0 6px 18px ${alpha(theme.palette.primary.main, 0.4)}, inset 0 1px 0 ${alpha(
            '#FFFFFF',
            0.28,
          )}`,
        },
      }),
      outlined: ({ theme }) => ({
        backgroundColor: alpha(theme.palette.glass.base, 0.42),
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        '&:hover': {
          backgroundColor: alpha(theme.palette.glass.base, 0.68),
        },
      }),
      sizeMedium: {
        height: '36px',
      },
    },
  },
  MuiIconButton: {
    styleOverrides: {
      root: ({ theme }) => ({
        borderRadius: 12,
        transition: theme.transitions.create(['background-color', 'box-shadow', 'transform'], {
          duration: theme.transitions.duration.shortest,
        }),
        '&:hover': {
          backgroundColor: alpha(theme.palette.glass.base, 0.5),
        },
        '&:active': {
          transform: 'scale(0.92)',
        },
      }),
    },
  },
  MuiListItemButton: {
    styleOverrides: {
      root: ({ theme }) => ({
        borderRadius: 12,
        marginInline: theme.spacing(1),
        paddingTop: 8,
        paddingBottom: 8,
        '&.Mui-selected': {
          backgroundColor: alpha(theme.palette.primary.main, 0.14),
          color: theme.palette.primary.dark,
          boxShadow: `inset 0 0 0 1px ${alpha(theme.palette.primary.main, 0.18)}`,
          '&:hover': {
            backgroundColor: alpha(theme.palette.primary.main, 0.18),
          },
          '& .MuiListItemIcon-root': {
            color: theme.palette.primary.main,
          },
        },
      }),
    },
  },
  MuiTableCell: {
    styleOverrides: {
      head: ({ theme }) => ({
        backgroundColor: alpha(theme.palette.glass.base, 0.72),
        color: theme.palette.text.secondary,
        fontWeight: 600,
        whiteSpace: 'nowrap',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
      }),
      root: ({ theme }) => ({
        // متن جدول‌ها در اندازه‌ی استاندارد ۱۳ پیکسل (requirement #1)
        fontSize: '0.8125rem',
        '@media print': {
          color: theme.palette.alwaysDark.main,
        },
      }),
    },
  },
  MuiChip: {
    styleOverrides: {
      root: {
        borderRadius: 14,
        fontWeight: 500,
        fontSize: '0.75rem',
      },
    },
  },
  MuiMenuItem: {
    styleOverrides: {
      root: {
        // آیتم‌های منوها و لیست‌های کشویی در اندازه‌ی استاندارد ۱۳ پیکسل (requirement #1)
        fontSize: '0.8125rem',
      },
    },
  },
  MuiFormLabel: {
    styleOverrides: {
      root: {
        // برچسب فیلدها در اندازه‌ی استاندارد ۱۳ پیکسل (requirement #1)
        fontSize: '0.8125rem',
      },
    },
  },
  MuiTooltip: {
    defaultProps: {
      enterDelay: 500,
      enterNextDelay: 500,
    },
    styleOverrides: {
      tooltip: ({ theme }) => ({
        borderRadius: 10,
        fontSize: '0.75rem',
        backgroundColor: alpha(theme.palette.alwaysDark.main, 0.78),
        backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
        boxShadow: '0 8px 24px rgba(15, 23, 42, 0.2)',
      }),
      arrow: ({ theme }) => ({
        color: alpha(theme.palette.alwaysDark.main, 0.78),
      }),
    },
  },
  MuiSnackbarContent: {
    styleOverrides: {
      root: ({ theme }) => ({
        borderRadius: 14,
        backgroundColor: alpha(theme.palette.alwaysDark.main, 0.82),
        backdropFilter: 'blur(14px) saturate(160%)',
        WebkitBackdropFilter: 'blur(14px) saturate(160%)',
        boxShadow: '0 12px 32px rgba(15, 23, 42, 0.24)',
      }),
    },
  },
  MuiAlert: {
    styleOverrides: {
      root: {
        borderRadius: 14,
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
      },
      standardSuccess: ({ theme }) => ({
        backgroundColor: alpha(theme.palette.success.main, 0.55),
        border: `1px solid ${theme.palette.glass.hairline}`,
      }),
      standardError: ({ theme }) => ({
        backgroundColor: alpha(theme.palette.error.main, 0.55),
        border: `1px solid ${theme.palette.glass.hairline}`,
      }),
      standardWarning: ({ theme }) => ({
        backgroundColor: alpha(theme.palette.warning.main, 0.55),
        border: `1px solid ${theme.palette.glass.hairline}`,
      }),
      standardInfo: ({ theme }) => ({
        backgroundColor: alpha(theme.palette.info.main, 0.55),
        border: `1px solid ${theme.palette.glass.hairline}`,
      }),
    },
  },
  MuiSwitch: {
    styleOverrides: {
      thumb: {
        backgroundColor: '#FFFFFF',
        boxShadow: '0 2px 6px rgba(15, 23, 42, 0.3)',
      },
      track: {
        backdropFilter: 'blur(6px)',
        WebkitBackdropFilter: 'blur(6px)',
      },
    },
  },
  MuiTabs: {
    styleOverrides: {
      indicator: {
        borderRadius: 3,
        height: 3,
      },
    },
  },
  MuiFormControl: {
    defaultProps: {
      size: 'small',
    },
  },
  MuiSnackbar: {
    defaultProps: {
      anchorOrigin: {
        vertical: 'bottom',
        horizontal: 'center',
      },
    },
  },
};

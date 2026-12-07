import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { IconButton, Popover, Tooltip, Typography, Box, ButtonBase, Divider } from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import PaletteIcon from '@mui/icons-material/Palette';
import { KEYHAN_DEFAULT_PALETTE, KEYHAN_PRESETS, getThemeSettings } from '../theme/palettes';
import { useTranslation } from './LocalizationProvider';
import { saveUserThemePreferences } from '../util/themePreferences';
import { useCatch } from '../../reactHelper';

const useStyles = makeStyles()((theme) => ({
  swatch: {
    width: 34,
    height: 34,
    borderRadius: '50%',
    position: 'relative',
    transition: 'transform 0.15s ease',
    '&:hover': { transform: 'scale(1.1)' },
  },
  swatchSelected: {
    outline: `2px solid ${theme.palette.text.primary}`,
    outlineOffset: 3,
  },
  swatchLabel: { fontSize: '0.7rem', color: theme.palette.text.secondary, textAlign: 'center' },
  option: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: theme.spacing(0.5),
    border: 'none',
    background: 'none',
    padding: theme.spacing(0.5),
    cursor: 'pointer',
  },
  container: {
    padding: theme.spacing(2),
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: theme.spacing(1.5),
    width: 300,
  },
  title: { fontWeight: 600 },
}));

const PaletteSwitcher = ({ color = 'primary', user, onSaved }) => {
  const { classes } = useStyles();
  const dispatch = useDispatch();
  const t = useTranslation();
  const sessionUser = useSelector((state) => state.session.user);
  const targetUser = user === undefined ? sessionUser : user;
  const [anchorEl, setAnchorEl] = useState(null);
  const current = getThemeSettings(targetUser?.attributes);

  const applyTheme = useCatch(async (selection, colors) => {
    const updated = await saveUserThemePreferences(
      dispatch,
      targetUser,
      { themeSelection: selection, ...(colors ? { themeColors: colors } : {}) },
      { updateSession: targetUser?.id === sessionUser?.id },
    );
    if (updated && onSaved) {
      onSaved(updated);
    }
    setAnchorEl(null);
  });

  const renderSwatch = (colors, selected) => (
    <Box
      className={`${classes.swatch} ${selected ? classes.swatchSelected : ''}`}
      sx={{
        background: `linear-gradient(135deg, ${colors.page_background} 0 25%, ${colors.content_background} 25% 50%, ${colors.accent_color} 50% 75%, ${colors.sidebar_background} 75% 100%)`,
      }}
    />
  );

  return (
    <>
      <Tooltip title={t('settingsAppearance')}>
        <IconButton color={color} edge="end" disabled={!targetUser} onClick={(event) => setAnchorEl(event.currentTarget)}>
          <PaletteIcon />
        </IconButton>
      </Tooltip>
      <Popover
        open={!!anchorEl}
        anchorEl={anchorEl}
        onClose={() => setAnchorEl(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <Box className={classes.container}>
          <Typography className={classes.title} sx={{ gridColumn: '1 / -1' }}>
            {t('settingsAppearance')}
          </Typography>
          <Divider sx={{ gridColumn: '1 / -1' }} />
          <ButtonBase className={classes.option} onClick={() => applyTheme('default')}>
            {renderSwatch(KEYHAN_DEFAULT_PALETTE, current.selection === 'default')}
            <Typography className={classes.swatchLabel}>پیش‌فرض سامانه</Typography>
          </ButtonBase>
          {Object.entries(KEYHAN_PRESETS).map(([key, preset]) => (
            <ButtonBase key={key} className={classes.option} onClick={() => applyTheme(key)}>
              {renderSwatch(preset.colors, current.selection === key)}
              <Typography className={classes.swatchLabel}>{preset.name}</Typography>
            </ButtonBase>
          ))}
          <ButtonBase
            className={classes.option}
            onClick={() => applyTheme('custom', targetUser?.attributes?.themeColors || KEYHAN_DEFAULT_PALETTE)}
          >
            {renderSwatch(current.selection === 'custom' ? current.colors : KEYHAN_DEFAULT_PALETTE, current.selection === 'custom')}
            <Typography className={classes.swatchLabel}>رنگ دلخواه من</Typography>
          </ButtonBase>
        </Box>
      </Popover>
    </>
  );
};

export default PaletteSwitcher;

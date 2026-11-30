import { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { IconButton, Popover, Tooltip, Typography, Box, ButtonBase, Divider } from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import PaletteIcon from '@mui/icons-material/Palette';
import { PALETTES, paletteKeys, paletteChangeEvent } from '../theme/palettes';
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
    '&:hover': {
      transform: 'scale(1.1)',
    },
  },
  swatchSelected: {
    outline: `2px solid ${theme.palette.text.primary}`,
    outlineOffset: 3,
  },
  swatchLabel: {
    fontSize: '0.7rem',
    color: theme.palette.text.secondary,
  },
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
    width: 280,
  },
  title: {
    fontWeight: 600,
  },
}));

const currentPaletteKey = (user) => {
  /*
   * پالت اختصاصی کاربر در user.attributes.palette (meta سرور) ذخیره می‌شود
   * و localStorage فقط کش همان دستگاه است. اگر فقط localStorage خوانده شود،
   * کاربر روی دستگاه جدید (که کش محلی خالی دارد) به‌اشتباه «فیروزه‌ای» را
   * انتخاب‌شده می‌بیند در حالی که پالت واقعی او چیز دیگری است.
   */
  const fromUser = user?.attributes?.palette;
  if (fromUser && PALETTES[fromUser]) {
    return fromUser;
  }
  const stored = localStorage.getItem('palette');
  return stored && PALETTES[stored] ? stored : 'teal';
};

const PaletteSwitcher = ({ color = 'primary' }) => {
  const { classes } = useStyles();
  const dispatch = useDispatch();
  const t = useTranslation();

  const user = useSelector((state) => state.session.user);

  const [anchorEl, setAnchorEl] = useState(null);
  const [selected, setSelected] = useState(() => currentPaletteKey(user));

  useEffect(() => {
    const listener = () => setSelected(currentPaletteKey(user));
    window.addEventListener(paletteChangeEvent, listener);
    return () => window.removeEventListener(paletteChangeEvent, listener);
  }, [user]);

  const applyPalette = useCatch(async (key) => {
    await saveUserThemePreferences(dispatch, user, { palette: key });
    setSelected(key);
    setAnchorEl(null);
  });

  return (
    <>
      <Tooltip title={t('settingsAppearance')}>
        <IconButton color={color} edge="end" onClick={(e) => setAnchorEl(e.currentTarget)}>
          <PaletteIcon />
        </IconButton>
      </Tooltip>
      <Popover
        open={!!anchorEl}
        anchorEl={anchorEl}
        onClose={() => setAnchorEl(null)}
        anchorOrigin={{
          vertical: 'bottom',
          horizontal: 'right',
        }}
        transformOrigin={{
          vertical: 'top',
          horizontal: 'right',
        }}
      >
        <Box className={classes.container}>
          <Typography className={classes.title}>{t('settingsAppearance')}</Typography>
          <Divider style={{ gridColumn: '1 / -1' }} />
          {paletteKeys.map((key) => {
            const palette = PALETTES[key];
            return (
              <ButtonBase key={key} className={classes.option} onClick={() => applyPalette(key)}>
                <Box
                  className={`${classes.swatch} ${selected === key ? classes.swatchSelected : ''}`}
                  style={{
                    background: `linear-gradient(135deg, ${palette.primary.main} 50%, ${palette.secondary.main} 50%)`,
                  }}
                />
                <Typography className={classes.swatchLabel}>{palette.label}</Typography>
              </ButtonBase>
            );
          })}
        </Box>
      </Popover>
    </>
  );
};

export default PaletteSwitcher;

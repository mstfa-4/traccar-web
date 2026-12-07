import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Button,
  ButtonBase,
  Chip,
  Container,
  Divider,
  TextField,
  Typography,
} from '@mui/material';
import SectionCard from './components/SectionCard';
import CardsGrid from './components/CardsGrid';
import { makeStyles } from 'tss-react/mui';
import ExitToAppIcon from '@mui/icons-material/ExitToApp';
import PageLayout from '../common/components/PageLayout';
import SettingsMenu from './components/SettingsMenu';
import PasswordField from '../common/components/PasswordField';
import JalaliDateTimeField from '../common/components/JalaliDateTimeField';
import { useTranslation } from '../common/components/LocalizationProvider';
import { nativePostMessage } from '../common/components/NativeInterface';
import { sessionActions, messagesActions } from '../store';
import { useRestriction } from '../common/util/permissions';
import { saveUserThemePreferences } from '../common/util/themePreferences';
import {
  KEYHAN_DEFAULT_PALETTE,
  KEYHAN_PRESETS,
  getThemeSettings,
} from '../common/theme/palettes';
import { snackBarDurationShortMs } from '../common/util/duration';
import fetchOrThrow from '../common/util/fetchOrThrow';
import { useCatch } from '../reactHelper';
import useSettingsStyles from './common/useSettingsStyles';

const useStyles = makeStyles()((theme) => ({
  swatch: {
    width: 36,
    height: 36,
    borderRadius: '50%',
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
    fontSize: '0.72rem',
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
  paletteGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: theme.spacing(1),
    justifyContent: 'center',
  },
  note: {
    color: theme.palette.text.secondary,
    fontSize: '0.8rem',
  },
  profileRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing(2),
  },
}));

const AccountPage = () => {
  const { classes } = useStyles();
  const settingsClasses = useSettingsStyles();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const t = useTranslation();

  const user = useSelector((state) => state.session.user);
  const readonly = useRestriction('readonly');

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const selectedTheme = getThemeSettings(user?.attributes);

  const notify = (key) =>
    dispatch(
      messagesActions.push({
        message: t(key),
        severity: 'success',
        duration: snackBarDurationShortMs,
      }),
    );

  const handleSaveTheme = useCatch(async (selection) => {
    await saveUserThemePreferences(dispatch, user, { themeSelection: selection });
    notify('accountThemeSaved');
  });

  const passwordValid = password.length >= 4 && password === confirmPassword;

  const handlePasswordChange = useCatch(async () => {
    const response = await fetchOrThrow(`api/users/${user.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...user, password }),
    });
    const updated = await response.json();
    dispatch(sessionActions.updateUser(updated));
    setPassword('');
    setConfirmPassword('');
    notify('accountPasswordChanged');
  });

  const handleLogout = async () => {
    await fetch('api/session', { method: 'DELETE' });
    nativePostMessage('logout');
    navigate('/login');
    dispatch(sessionActions.updateUser(null));
  };

  return (
    <PageLayout menu={<SettingsMenu />} breadcrumbs={['settingsTitle', 'accountTitle']}>
      <Container maxWidth="lg" className={settingsClasses.container}>
        <CardsGrid>
          <SectionCard
            title={
              <>
                <Typography variant="subtitle1">{t('accountProfile')}</Typography>
              </>
            }
          >
            <Box className={classes.profileRow}>
              <Typography variant="body2" color="textSecondary">
                {t('accountProfileHint')}
              </Typography>
              <Chip
                size="small"
                color={user?.administrator ? 'primary' : 'default'}
                label={user?.administrator ? t('userAdmin') : t('accountRegularUser')}
              />
            </Box>
            <TextField value={user?.name || ''} label={t('sharedName')} disabled />
            <TextField value={user?.email || ''} label={t('userEmail')} disabled />
            <TextField value={user?.phone || ''} label={t('sharedPhone')} disabled />
            <JalaliDateTimeField
              label={t('userExpirationTime')}
              type="date"
              value={user?.expirationTime || '2099-01-01'}
              disabled
            />
          </SectionCard>
          <SectionCard
            title={
              <>
                <Typography variant="subtitle1">{t('accountPassword')}</Typography>
              </>
            }
          >
            {readonly && (
              <Typography className={classes.note}>{t('accountPasswordDisabled')}</Typography>
            )}
            <PasswordField
              onChange={(e) => setPassword(e.target.value)}
              value={password}
              label={t('accountNewPassword')}
              disabled={readonly}
            />
            <PasswordField
              onChange={(e) => setConfirmPassword(e.target.value)}
              value={confirmPassword}
              label={t('accountConfirmPassword')}
              disabled={readonly}
              error={confirmPassword.length > 0 && password !== confirmPassword}
              helperText={
                confirmPassword.length > 0 && password !== confirmPassword
                  ? t('accountPasswordMismatch')
                  : undefined
              }
            />
            <Button
              variant="contained"
              color="primary"
              onClick={handlePasswordChange}
              disabled={readonly || !passwordValid}
            >
              {t('accountChangePassword')}
            </Button>
          </SectionCard>
          <SectionCard
            title={
              <>
                <Typography variant="subtitle1">{t('accountTheme')}</Typography>
              </>
            }
          >
            <Typography className={classes.note}>{t('accountThemeNote')}</Typography>
            <Typography variant="body2" color="textSecondary">
              {t('settingsAppearance')}
            </Typography>
            <Box className={classes.paletteGrid}>
              <ButtonBase className={classes.option} onClick={() => handleSaveTheme('default')}>
                <Box
                  className={`${classes.swatch} ${selectedTheme.selection === 'default' ? classes.swatchSelected : ''}`}
                  sx={{
                    background: `linear-gradient(135deg, ${KEYHAN_DEFAULT_PALETTE.page_background} 0 25%, ${KEYHAN_DEFAULT_PALETTE.content_background} 25% 50%, ${KEYHAN_DEFAULT_PALETTE.accent_color} 50% 75%, ${KEYHAN_DEFAULT_PALETTE.sidebar_background} 75% 100%)`,
                  }}
                />
                <Typography className={classes.swatchLabel}>پیش‌فرض سامانه</Typography>
              </ButtonBase>
              {Object.entries(KEYHAN_PRESETS).map(([key, preset]) => (
                <ButtonBase key={key} className={classes.option} onClick={() => handleSaveTheme(key)}>
                  <Box
                    className={`${classes.swatch} ${selectedTheme.selection === key ? classes.swatchSelected : ''}`}
                    sx={{
                      background: `linear-gradient(135deg, ${preset.colors.page_background} 0 25%, ${preset.colors.content_background} 25% 50%, ${preset.colors.accent_color} 50% 75%, ${preset.colors.sidebar_background} 75% 100%)`,
                    }}
                  />
                  <Typography className={classes.swatchLabel}>{preset.name}</Typography>
                </ButtonBase>
              ))}
              {selectedTheme.selection === 'custom' && (
                <ButtonBase className={classes.option} onClick={() => handleSaveTheme('custom')}>
                  <Box
                    className={`${classes.swatch} ${classes.swatchSelected}`}
                    sx={{
                      background: `linear-gradient(135deg, ${selectedTheme.colors.page_background} 0 25%, ${selectedTheme.colors.content_background} 25% 50%, ${selectedTheme.colors.accent_color} 50% 75%, ${selectedTheme.colors.sidebar_background} 75% 100%)`,
                    }}
                  />
                  <Typography className={classes.swatchLabel}>رنگ دلخواه من</Typography>
                </ButtonBase>
              )}
            </Box>
          </SectionCard>
          <div className={settingsClasses.buttons}>
            <Button
              variant="outlined"
              color="error"
              startIcon={<ExitToAppIcon />}
              onClick={handleLogout}
            >
              {t('loginLogout')}
            </Button>
          </div>
        </CardsGrid>
      </Container>
    </PageLayout>
  );
};

export default AccountPage;

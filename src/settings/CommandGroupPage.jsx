import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Typography,
  Container,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  FormControlLabel,
  Checkbox,
  TextField,
} from '@mui/material';
import SectionCard from './components/SectionCard';
import CardsGrid from './components/CardsGrid';
import { useTranslation } from '../common/components/LocalizationProvider';
import PageLayout from '../common/components/PageLayout';
import SettingsMenu from './components/SettingsMenu';
import { useCatch } from '../reactHelper';
import useSettingsStyles from './common/useSettingsStyles';
import fetchOrThrow from '../common/util/fetchOrThrow';
import { messagesActions } from '../store';

const CommandGroupPage = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { classes } = useSettingsStyles();
  const t = useTranslation();

  const { id } = useParams();

  const textEnabled = useSelector((state) => state.session.server.textEnabled);

  const [item, setItem] = useState({ type: 'custom', attributes: {} });

  const handleSend = useCatch(async () => {
    const query = new URLSearchParams({ groupId: id });
    const response = await fetchOrThrow(`api/commands/send?${query.toString()}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(item),
    });
    dispatch(
      messagesActions.push({
        message: t(response.status === 202 ? 'commandQueued' : 'commandSent'),
        severity: 'success',
      }),
    );
    navigate(-1);
  });

  return (
    <PageLayout menu={<SettingsMenu />} breadcrumbs={['settingsTitle', 'deviceCommand']}>
      <Container maxWidth="lg" className={classes.container}>
        <CardsGrid>
          <SectionCard
            title={
              <>
                <Typography variant="subtitle1">{t('sharedRequired')}</Typography>
              </>
            }
          >
            <FormControl fullWidth>
              <InputLabel>{t('sharedType')}</InputLabel>
              <Select label={t('sharedType')} value="custom" disabled>
                <MenuItem value="custom">{t('commandCustom')}</MenuItem>
              </Select>
            </FormControl>
            <TextField
              value={item.attributes?.data || ''}
              onChange={(e) =>
                setItem({ ...item, attributes: { ...item.attributes, data: e.target.value } })
              }
              label={t('commandData')}
            />
            {textEnabled && (
              <FormControlLabel
                control={
                  <Checkbox
                    checked={item.textChannel}
                    onChange={(event) => setItem({ ...item, textChannel: event.target.checked })}
                  />
                }
                label={t('commandSendSms')}
              />
            )}
          </SectionCard>
          <div className={classes.buttons}>
            <Button type="button" color="primary" variant="outlined" onClick={() => navigate(-1)}>
              {t('sharedCancel')}
            </Button>
            <Button
              type="button"
              color="primary"
              variant="contained"
              onClick={handleSend}
              disabled={!item.attributes?.data}
            >
              {t('commandSend')}
            </Button>
          </div>
        </CardsGrid>
      </Container>
    </PageLayout>
  );
};

export default CommandGroupPage;

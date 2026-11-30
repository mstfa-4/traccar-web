import { useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate, useParams } from 'react-router-dom';
import dayjs from 'dayjs';
import { Typography, Container, TextField, Button } from '@mui/material';
import SectionCard from './components/SectionCard';
import CardsGrid from './components/CardsGrid';
import { useTranslation } from '../common/components/LocalizationProvider';
import PageLayout from '../common/components/PageLayout';
import RemoveDialog from '../common/components/RemoveDialog';
import SettingsMenu from './components/SettingsMenu';
import JalaliDateTimeField from '../common/components/JalaliDateTimeField';
import { useAsyncTask, useCatchCallback } from '../reactHelper';
import useSettingsStyles from './common/useSettingsStyles';
import fetchOrThrow from '../common/util/fetchOrThrow';

const SharePage = () => {
  const navigate = useNavigate();
  const { classes } = useSettingsStyles();
  const t = useTranslation();

  const { type, id } = useParams();

  const item = useSelector((state) =>
    type === 'group' ? state.groups.items[id] : state.devices.items[id],
  );

  const [expiration, setExpiration] = useState(() =>
    dayjs().add(1, 'week').locale('en').format('YYYY-MM-DDTHH:mm'),
  );
  const [share, setShare] = useState(null);
  const [loading, setLoading] = useState(true);
  const [removing, setRemoving] = useState(false);
  const link = share ? `${document.baseURI}?token=${share.token}` : '';

  useAsyncTask(
    async ({ signal }) => {
      // setLoading در finally قرار گرفته تا در صورت خطای غیر ۴۰۴ هم دکمه‌های
      // فرم برای همیشه غیرفعال نمانند.
      try {
        const response = await fetch(`api/share/${type}?${type}Id=${id}`, { signal });
        if (response.ok) {
          setShare(await response.json());
        } else if (response.status !== 404) {
          throw new Error(await response.text());
        }
      } finally {
        setLoading(false);
      }
    },
    [id, type],
  );

  const handleShare = useCatchCallback(async () => {
    // dayjs روی ورودی نامعتبر (رشته خالی/تاریخ ناقص) استثنا می‌دهد و
    // toISOString روی Date نامعتبر RangeError می‌دهد؛ مقدار پیش‌فرض یک هفته.
    const parsedExpiration = dayjs(expiration);
    const expirationTime = (
      parsedExpiration.isValid() ? parsedExpiration : dayjs().add(1, 'week')
    ).toISOString();
    const response = await fetchOrThrow(`api/share/${type}`, {
      method: 'POST',
      body: new URLSearchParams(`${type}Id=${id}&expiration=${expirationTime}`),
    });
    setShare(await response.json());
  }, [id, expiration, type]);

  return (
    <PageLayout menu={<SettingsMenu />} breadcrumbs={['sharedShare']}>
      <Container maxWidth="lg" className={classes.container}>
        <CardsGrid>
          <SectionCard
            title={
              <>
                <Typography variant="subtitle1">{t('sharedRequired')}</Typography>
              </>
            }
          >
            <TextField
              value={item?.name || ''}
              label={t(type === 'group' ? 'groupDialog' : 'sharedDevice')}
              disabled
            />
            <JalaliDateTimeField
              label={t('userExpirationTime')}
              type="datetime"
              value={share ? share.expiration : expiration}
              onChange={(value) => {
                setExpiration(value || dayjs().add(1, 'week').format('YYYY-MM-DDTHH:mm'));
              }}
              disabled={loading || !!share}
            />
            {share ? (
              <Button variant="outlined" color="error" onClick={() => setRemoving(true)}>
                {t('sharedRemove')}
              </Button>
            ) : (
              <Button variant="outlined" color="primary" onClick={handleShare} disabled={loading}>
                {t('reportShow')}
              </Button>
            )}
            <TextField
              value={link}
              label={t('sharedLink')}
              slotProps={{ input: { readOnly: true } }}
            />
          </SectionCard>
          <div className={classes.buttons}>
            <Button type="button" color="primary" variant="outlined" onClick={() => navigate(-1)}>
              {t('sharedCancel')}
            </Button>
            <Button
              type="button"
              color="primary"
              variant="contained"
              onClick={() => navigator.clipboard?.writeText(link)}
              disabled={!link}
            >
              {t('sharedCopy')}
            </Button>
          </div>
          <RemoveDialog
            open={removing}
            endpoint={`share/${type}`}
            itemId={id}
            onResult={(removed) => {
              if (removed) setShare(null);
              setRemoving(false);
            }}
          />
        </CardsGrid>
      </Container>
    </PageLayout>
  );
};

export default SharePage;

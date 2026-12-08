import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Container, Button, Skeleton, Typography, TextField } from '@mui/material';
import SectionCard from './SectionCard';
import CardsGrid from './CardsGrid';
import { useCatch, useAsyncTask } from '../../reactHelper';
import { useTranslation } from '../../common/components/LocalizationProvider';
import PageLayout from '../../common/components/PageLayout';
import useSettingsStyles from '../common/useSettingsStyles';
import fetchOrThrow from '../../common/util/fetchOrThrow';
import { useUiPermission } from '../../common/util/uiPermissions';

const EditItemView = ({
  children,
  endpoint,
  item,
  setItem,
  defaultItem,
  validate,
  onItemSaved,
  menu,
  breadcrumbs,
}) => {
  const navigate = useNavigate();
  const { classes } = useSettingsStyles();
  const t = useTranslation();

  const { id } = useParams();
  const currentUserId = useSelector((state) => state.session.user.id);
  const savePermissionByEndpoint = {
    users: id ? (Number(id) !== currentUserId ? 'settings.userEdit' : '__unrestricted') : 'users.create',
    devices: id ? 'device.edit' : 'device.create',
    geofences: id ? 'geofences.edit' : 'geofences.create',
    groups: id ? 'groups.edit' : 'groups.create',
    drivers: id ? 'drivers.edit' : 'drivers.create',
    calendars: id ? 'calendars.edit' : 'calendars.create',
    commands: id ? 'commands.edit' : 'commands.create',
    notifications: id ? 'notifications.edit' : 'notifications.create',
    maintenance: id ? 'maintenance.edit' : 'maintenance.create',
    maintenances: id ? 'maintenance.edit' : 'maintenance.create',
    attributes: id ? 'attributes.edit' : 'attributes.create',
    'attributes/computed': id ? 'attributes.edit' : 'attributes.create',
  };
  const saveAction = savePermissionByEndpoint[endpoint] || '__unrestricted';
  const canSave = useUiPermission(saveAction, 'actions');
  const [saving, setSaving] = useState(false);

  useAsyncTask(
    async ({ signal }) => {
      if (!item) {
        if (id) {
          const response = await fetchOrThrow(`api/${endpoint}/${id}`, { signal });
          setItem(await response.json());
        } else {
          setItem(defaultItem || {});
        }
      }
    },
    [id, item, defaultItem, endpoint, setItem],
  );

  const handleSave = useCatch(async () => {
    let url = `api/${endpoint}`;
    if (id) {
      url += `/${id}`;
    }

    setSaving(true);
    try {
      const response = await fetchOrThrow(url, {
        method: !id ? 'POST' : 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item),
      });

      if (onItemSaved) {
        onItemSaved(await response.json());
      }
      navigate(-1);
    } finally {
      setSaving(false);
    }
  });

  return (
    <PageLayout menu={menu} breadcrumbs={breadcrumbs}>
      {/*
       * عرض کامل فرم و چیدمان شبکه‌ای کارت‌ها (requirement #2): کارت‌های دارای
       * فیلد در چند ستون واکنش‌گرا می‌نشینند و کل عرض container را پر می‌کنند.
       */}
      <Container maxWidth="lg" className={classes.container}>
        {item ? (
          <CardsGrid>{children}</CardsGrid>
        ) : (
          <CardsGrid>
            <SectionCard
              title={
                <>
                  <Typography variant="subtitle1">
                    <Skeleton width="10em" />
                  </Typography>
                </>
              }
            >
              {[...Array(3)].map((_, i) => (
                <Skeleton key={-i} width="100%">
                  <TextField />
                </Skeleton>
              ))}
            </SectionCard>
          </CardsGrid>
        )}
        <div className={classes.buttons}>
          <Button color="primary" variant="outlined" onClick={() => navigate(-1)} disabled={!item}>
            {t('sharedCancel')}
          </Button>
          <Button
            color="primary"
            variant="contained"
            onClick={handleSave}
            disabled={saving || !item || !validate() || !canSave}
          >
            {t('sharedSave')}
          </Button>
        </div>
      </Container>
    </PageLayout>
  );
};

export default EditItemView;

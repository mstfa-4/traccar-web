import { useState } from 'react';
import { useDispatch } from 'react-redux';
import TextField from '@mui/material/TextField';

import { Typography } from '@mui/material';
import SectionCard from './components/SectionCard';
import EditItemView from './components/EditItemView';
import EditAttributesCard from './components/EditAttributesCard';
import SelectField from '../common/components/SelectField';
import { useTranslation } from '../common/components/LocalizationProvider';
import SettingsMenu from './components/SettingsMenu';
import useCommonDeviceAttributes from '../common/attributes/useCommonDeviceAttributes';
import useGroupAttributes from '../common/attributes/useGroupAttributes';
import { useCatch } from '../reactHelper';
import { groupsActions } from '../store';
import fetchOrThrow from '../common/util/fetchOrThrow';

const GroupPage = () => {
  const dispatch = useDispatch();
  const t = useTranslation();

  const commonDeviceAttributes = useCommonDeviceAttributes(t);
  const groupAttributes = useGroupAttributes(t);

  const [item, setItem] = useState();

  const onItemSaved = useCatch(async () => {
    const response = await fetchOrThrow('api/groups');
    dispatch(groupsActions.refresh(await response.json()));
  });

  const validate = () => item && item.name;

  return (
    <EditItemView
      endpoint="groups"
      item={item}
      setItem={setItem}
      validate={validate}
      onItemSaved={onItemSaved}
      menu={<SettingsMenu />}
      breadcrumbs={['settingsTitle', 'groupDialog']}
    >
      {item && (
        <>
          <SectionCard
            title={
              <>
                <Typography variant="subtitle1">{t('sharedRequired')}</Typography>
              </>
            }
          >
            <TextField
              value={item.name || ''}
              onChange={(event) => setItem({ ...item, name: event.target.value })}
              label={t('sharedName')}
            />
          </SectionCard>
          <SectionCard
            title={
              <>
                <Typography variant="subtitle1">{t('sharedExtra')}</Typography>
              </>
            }
          >
            <SelectField
              value={item.groupId}
              onChange={(event) => setItem({ ...item, groupId: Number(event.target.value) })}
              endpoint="api/groups"
              label={t('groupParent')}
            />
          </SectionCard>
          <EditAttributesCard
            attributes={item.attributes}
            setAttributes={(attributes) => setItem({ ...item, attributes })}
            definitions={{ ...commonDeviceAttributes, ...groupAttributes }}
          />
        </>
      )}
    </EditItemView>
  );
};

export default GroupPage;

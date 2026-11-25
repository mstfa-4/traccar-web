import { useState } from 'react';
import { Typography, TextField } from '@mui/material';
import SectionCard from './components/SectionCard';
import EditItemView from './components/EditItemView';
import { useTranslation } from '../common/components/LocalizationProvider';
import BaseCommandView from './components/BaseCommandView';
import SettingsMenu from './components/SettingsMenu';

const CommandPage = () => {
  const t = useTranslation();

  const [item, setItem] = useState();

  const validate = () => item && item.type;

  return (
    <EditItemView
      endpoint="commands"
      item={item}
      setItem={setItem}
      validate={validate}
      menu={<SettingsMenu />}
      breadcrumbs={['settingsTitle', 'sharedSavedCommand']}
    >
      {item && (
        <SectionCard
          title={
            <>
              <Typography variant="subtitle1">{t('sharedRequired')}</Typography>
            </>
          }
        >
          <TextField
            value={item.description || ''}
            onChange={(event) => setItem({ ...item, description: event.target.value })}
            label={t('sharedDescription')}
          />
          <BaseCommandView item={item} setItem={setItem} />
        </SectionCard>
      )}
    </EditItemView>
  );
};

export default CommandPage;

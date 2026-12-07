import { Autocomplete, TextField } from '@mui/material';
import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { messagesActions } from '../../store';
import { useCatchCallback, useAsyncTask } from '../../reactHelper';
import { useTranslation } from './LocalizationProvider';
import fetchOrThrow from '../util/fetchOrThrow';
import { useUiActionAllowed } from '../util/uiPermissions';

const defaultTitleGetter = (item) => item.name;
const SELECT_ALL_OPTION_ID = '__select_all__';

const LinkField = ({
  label,
  endpointAll,
  endpointLinked,
  baseId,
  keyBase,
  keyLink,
  titleGetter = defaultTitleGetter,
  showSelectAll = false,
}) => {
  const t = useTranslation();
  const canManagePermissions = useUiActionAllowed('permissions.manage');
  const dispatch = useDispatch();
  const [active, setActive] = useState(false);
  const [items, setItems] = useState();
  const [linked, setLinked] = useState();

  useAsyncTask(
    async ({ signal }) => {
      if (active) {
        const response = await fetchOrThrow(endpointAll, { signal });
        setItems(await response.json());
      }
    },
    [active, endpointAll],
  );

  useAsyncTask(
    async ({ signal }) => {
      if (active) {
        const response = await fetchOrThrow(endpointLinked, { signal });
        setLinked(await response.json());
      }
    },
    [active, endpointLinked],
  );

  const onChange = useCatchCallback(
    async (value) => {
      // The option list is empty until both requests finish; keep this guard for
      // fast keyboard interaction while the field is still loading.
      if (!items || !linked) {
        return;
      }
      const selectedAll = value.some((it) => it.id === SELECT_ALL_OPTION_ID);
      const nextValue = selectedAll ? items : value;
      const createBody = (linkId) => ({ [keyBase]: baseId, [keyLink]: linkId });
      const oldValue = linked.map((it) => it.id);
      const newValue = nextValue.map((it) => it.id);
      if (!newValue.some((it) => typeof it !== 'number' || it < 0)) {
        const additions = newValue.filter((it) => !oldValue.includes(it));
        const removals = oldValue.filter((it) => !newValue.includes(it));
        const requests = [];
        if (additions.length > 0) {
          requests.push(
            fetchOrThrow('api/permissions/bulk', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(additions.map(createBody)),
            }),
          );
        }
        if (removals.length > 0) {
          requests.push(
            fetchOrThrow('api/permissions/bulk', {
              method: 'DELETE',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(removals.map(createBody)),
            }),
          );
        }
        await Promise.all(requests);
        if (requests.length > 0) {
          dispatch(messagesActions.push({ message: t('sharedSaved'), severity: 'success' }));
        }
        setLinked(nextValue);
      }
    },
    [linked, items, baseId, keyBase, keyLink, dispatch, t],
  );

  if (!canManagePermissions) return null;

  return (
    <Autocomplete
      size="small"
      loading={active && (!items || !linked)}
      isOptionEqualToValue={(i1, i2) => i1.id === i2.id}
      options={
        (linked && items)
          ? [
              ...(showSelectAll
                ? [{ id: SELECT_ALL_OPTION_ID, name: t('sharedSelectAll') }]
                : []),
              ...items,
            ]
          : []
      }
      getOptionLabel={(item) =>
        item.id === SELECT_ALL_OPTION_ID ? t('sharedSelectAll') : titleGetter(item)
      }
      slotProps={{ chip: { size: 'small' } }}
      renderInput={(params) => (
        <TextField
          {...params}
          label={label}
          placeholder={!active ? t('reportShow') : null}
          onFocus={() => setActive(true)}
          slotProps={{
            ...params.slotProps,
            inputLabel: {
              ...params.slotProps?.inputLabel,
              shrink: !active || params.slotProps?.inputLabel?.shrink,
            },
          }}
        />
      )}
      value={(items && linked) || []}
      onChange={(_, value) => onChange(value)}
      multiple
    />
  );
};

export default LinkField;

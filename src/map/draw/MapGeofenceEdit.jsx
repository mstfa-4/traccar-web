import '@mapbox/mapbox-gl-draw/dist/mapbox-gl-draw.css';
import * as maplibregl from 'maplibre-gl';
import MapboxDraw from '@mapbox/mapbox-gl-draw';
import { useEffect, useMemo, useRef, useState } from 'react';
import Tooltip from '@mui/material/Tooltip';

import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '@mui/material/styles';
import { map } from '../core/MapView';
import { findFonts, geofenceToFeature, geometryToArea } from '../core/mapUtil';
import { messagesActions, geofencesActions } from '../../store';
import { useCatchCallback } from '../../reactHelper';
import drawTheme from './theme';
import { useTranslation } from '../../common/components/LocalizationProvider';
import fetchOrThrow from '../../common/util/fetchOrThrow';
import { useUiPermission } from '../../common/util/uiPermissions';

MapboxDraw.constants.classes.CONTROL_BASE = 'maplibregl-ctrl';
MapboxDraw.constants.classes.CONTROL_PREFIX = 'maplibregl-ctrl-';
MapboxDraw.constants.classes.CONTROL_GROUP = 'maplibregl-ctrl-group';

const MapGeofenceEdit = ({ selectedGeofenceId }) => {
  const theme = useTheme();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const t = useTranslation();
  const canCreate = useUiPermission('geofences.create', 'actions');
  const canEdit = useUiPermission('geofences.edit', 'actions');
  const canDelete = useUiPermission('geofences.delete', 'actions');
  const [hintAnchor, setHintAnchor] = useState(null);
  const [hintDismissed, setHintDismissed] = useState(false);

  const draw = useMemo(
    () =>
      new MapboxDraw({
        displayControlsDefault: false,
        controls: {
          polygon: canCreate,
          line_string: canCreate,
          trash: canDelete && canEdit,
        },
        userProperties: true,
        styles: [
          ...drawTheme,
          {
            id: 'gl-draw-title',
            type: 'symbol',
            filter: ['all'],
            layout: {
              'text-field': '{user_name}',
              'text-font': findFonts(map),
              // نوشته نام حصار در ویرایشگر کوچک‌تر شده است (requirement #2)
              'text-size': 10,
            },
            paint: {
              'text-halo-color': 'white',
              'text-halo-width': 1,
            },
          },
        ],
      }),
    [canCreate, canDelete, canEdit],
  );

  const geofences = useSelector((state) => state.geofences.items);

  const refreshGeofences = useCatchCallback(async () => {
    const response = await fetchOrThrow('api/geofences');
    dispatch(geofencesActions.refresh(await response.json()));
  }, [dispatch]);

  useEffect(() => {
    refreshGeofences();

    const canManageGeofences = canCreate || canEdit || canDelete;
    if (canManageGeofences) {
      map.addControl(draw, theme.direction === 'rtl' ? 'top-right' : 'top-left');
      if (!canEdit) draw.changeMode('static');
    }
    setHintAnchor(map.getContainer().querySelector('.mapbox-gl-draw_polygon'));

    const dismissHint = () => setHintDismissed(true);
    map.on('draw.modechange', dismissHint);
    map.on('draw.selectionchange', dismissHint);
    return () => {
      map.off('draw.modechange', dismissHint);
      map.off('draw.selectionchange', dismissHint);
      if (canManageGeofences) map.removeControl(draw);
    };
  }, [refreshGeofences, draw, theme.direction, canCreate, canEdit, canDelete]);

  useEffect(() => {
    if (!canCreate) return undefined;
    const listener = async (event) => {
      const feature = event.features[0];
      const newItem = { name: t('sharedGeofence'), area: geometryToArea(feature.geometry) };
      draw.delete(feature.id);
      try {
        const response = await fetchOrThrow('api/geofences', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newItem),
        });
        const item = await response.json();
        navigate(`/settings/geofence/${item.id}`);
      } catch (error) {
        dispatch(messagesActions.push(error.message));
      }
    };

    map.on('draw.create', listener);
    return () => map.off('draw.create', listener);
  }, [dispatch, navigate, draw, t, canCreate]);

  useEffect(() => {
    if (!canDelete) return undefined;
    const listener = async (event) => {
      const feature = event.features[0];
      try {
        await fetchOrThrow(`api/geofences/${feature.id}`, { method: 'DELETE' });
        refreshGeofences();
      } catch (error) {
        dispatch(messagesActions.push(error.message));
      }
    };

    map.on('draw.delete', listener);
    return () => map.off('draw.delete', listener);
  }, [dispatch, refreshGeofences, canDelete]);

  useEffect(() => {
    if (!canEdit) return undefined;
    const listener = async (event) => {
      const feature = event.features[0];
      const item = Object.values(geofences).find((i) => i.id === feature.id);
      if (item) {
        const updatedItem = { ...item, area: geometryToArea(feature.geometry) };
        try {
          await fetchOrThrow(`api/geofences/${feature.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updatedItem),
          });
          refreshGeofences();
        } catch (error) {
          dispatch(messagesActions.push(error.message));
        }
      }
    };

    map.on('draw.update', listener);
    return () => map.off('draw.update', listener);
  }, [dispatch, geofences, refreshGeofences, canEdit]);

  useEffect(() => {
    draw.deleteAll();
    Object.values(geofences).forEach((geofence) => {
      draw.add(geofenceToFeature(theme, geofence));
    });
  }, [geofences, draw, theme]);

  const fittedGeofenceRef = useRef();

  useEffect(() => {
    if (!selectedGeofenceId) {
      fittedGeofenceRef.current = undefined;
      return;
    }
    if (fittedGeofenceRef.current === selectedGeofenceId) {
      return;
    }
    // اگر حصار انتخاب‌شده هنوز در لایه رسم بارگذاری نشده باشد (مثلاً در اولین
    // رندر یا بعد از تازه‌سازی همگام‌سازی‌شده)، draw.get مقدار undefined
    // برمی‌گرداند؛ قبلاً این حالت باعث خطای «Cannot destructure» می‌شد.
    const feature = draw.get(selectedGeofenceId);
    const coordinates = feature?.geometry?.coordinates;
    if (coordinates?.length) {
      const flat = Array.isArray(coordinates[0][0]) ? coordinates[0] : coordinates;
      const bounds = flat.reduce(
        (bounds, coordinate) => bounds.extend(coordinate),
        new maplibregl.LngLatBounds(flat[0], flat[1]),
      );
      const canvas = map.getCanvas();
      map.fitBounds(bounds, { padding: Math.min(canvas.width, canvas.height) * 0.1 });
      fittedGeofenceRef.current = selectedGeofenceId;
    }
  }, [selectedGeofenceId, draw, geofences]);

  return (
    <Tooltip
      open={Boolean(hintAnchor) && !hintDismissed && !selectedGeofenceId}
      title={t('sharedGeofenceHint')}
      placement={theme.direction === 'rtl' ? 'left' : 'right'}
      arrow
      disableInteractive
      slotProps={{ popper: { anchorEl: hintAnchor } }}
    >
      <span />
    </Tooltip>
  );
};

export default MapGeofenceEdit;

import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  useTheme,
  Menu,
  MenuItem,
  ListItemIcon,
  ListItemText,
  Switch,
  Divider,
} from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import { createRoot } from 'react-dom/client';
import LayersIcon from '@mui/icons-material/Layers';
import TuneIcon from '@mui/icons-material/Tune';
import { map } from '../core/MapView';
import usePersistedState from '../../common/util/usePersistedState';
import { useTranslation } from '../../common/components/LocalizationProvider';
import { canUiPage } from '../../common/util/uiPermissions';

const collectTitles = () => {
  const titles = [];
  map.getStyle()?.layers?.forEach((layer) => {
    const title = layer.metadata?.['traccar:title'];
    if (title && !titles.includes(title)) {
      titles.push(title);
    }
  });
  return titles;
};

const applyVisibility = (hidden) => {
  // مقدار ذخیره‌شده ممکن است آرایه نباشد (نسخه قبلی برنامه یا ویرایش دستی)؛
  // پیش‌تر hidden.includes استثنا می‌داد و نقشه سفید می‌شد.
  const hiddenList = Array.isArray(hidden) ? hidden : [];
  map.getStyle()?.layers?.forEach((layer) => {
    const title = layer.metadata?.['traccar:title'];
    if (title) {
      const visibility = hiddenList.includes(title) ? 'none' : 'visible';
      if ((map.getLayoutProperty(layer.id, 'visibility') || 'visible') !== visibility) {
        map.setLayoutProperty(layer.id, 'visibility', visibility);
      }
    }
  });
};

const useStyles = makeStyles()((theme) => ({
  button: {
    '&&': {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      color: theme.palette.text.primary,
    },
  },
}));

const MapSwitcher = ({ styles, selectedId, onSelect }) => {
  const theme = useTheme();
  const t = useTranslation();
  const navigate = useNavigate();
  const user = useSelector((state) => state.session.user);
  const { classes, cx } = useStyles();
  const [anchorEl, setAnchorEl] = useState(null);

  const [hidden, setHidden] = usePersistedState('hiddenMapLayers', []);
  const [titles, setTitles] = useState(collectTitles);

  const hiddenRef = useRef(hidden);
  hiddenRef.current = hidden;

  useEffect(() => {
    const update = () => {
      setTitles(collectTitles());
      applyVisibility(hiddenRef.current);
    };
    map.on('styledata', update);
    update();
    return () => map.off('styledata', update);
  }, []);

  useEffect(() => applyVisibility(hidden), [hidden]);

  useEffect(() => {
    let element;
    let iconRoot;
    const control = {
      onAdd: () => {
        element = document.createElement('div');
        element.className = 'maplibregl-ctrl maplibregl-ctrl-group';
        const button = document.createElement('button');
        button.type = 'button';
        button.className = cx('maplibregl-ctrl-icon', classes.button);
        button.onclick = () => setAnchorEl(button);
        element.appendChild(button);
        iconRoot = createRoot(button);
        iconRoot.render(<LayersIcon fontSize="small" />);
        return element;
      },
      onRemove: () => {
        queueMicrotask(() => iconRoot.unmount());
        element.remove();
      },
    };
    map.addControl(control, theme.direction === 'rtl' ? 'top-left' : 'top-right');
    return () => map.removeControl(control);
  }, [theme.direction, classes.button, cx]);

  return (
    <Menu
      anchorEl={anchorEl}
      open={Boolean(anchorEl)}
      onClose={() => setAnchorEl(null)}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      transformOrigin={{ vertical: 'top', horizontal: 'right' }}
    >
      {styles.map((style) => (
        <MenuItem
          key={style.id}
          selected={style.id === selectedId}
          onClick={() => {
            onSelect(style.id);
            setAnchorEl(null);
          }}
        >
          {style.title}
        </MenuItem>
      ))}
      {titles.length > 0 && <Divider />}
      {titles.map((title) => (
        <MenuItem
          key={title}
          onClick={() =>
            setHidden((previous) => {
              const previousList = Array.isArray(previous) ? previous : [];
              return previousList.includes(title)
                ? previousList.filter((value) => value !== title)
                : [...previousList, title];
            })
          }
        >
          <ListItemText>{title}</ListItemText>
          <Switch
            edge="end"
            size="small"
            checked={!Array.isArray(hidden) || !hidden.includes(title)}
            onChange={() => {}}
          />
        </MenuItem>
      ))}
      <Divider />
      <MenuItem
        onClick={() => {
          setAnchorEl(null);
          navigate(canUiPage(user, 'settings.maps') ? '/settings/maps' : '/settings/preferences');
        }}
      >
        <ListItemIcon>
          <TuneIcon fontSize="small" />
        </ListItemIcon>
        <ListItemText>{t('sharedPreferences')}</ListItemText>
      </MenuItem>
    </Menu>
  );
};

export default MapSwitcher;

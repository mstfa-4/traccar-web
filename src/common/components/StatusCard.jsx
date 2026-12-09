import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, Link as RouterLink } from 'react-router-dom';
import { Rnd } from 'react-rnd';
import {
  Card,
  CardContent,
  Typography,
  CardActions,
  IconButton,
  Menu,
  MenuItem,
  CardMedia,
  Box,
  Link,
  Tooltip,
} from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import CloseIcon from '@mui/icons-material/Close';
import RouteIcon from '@mui/icons-material/Route';
import SendIcon from '@mui/icons-material/Send';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import PendingIcon from '@mui/icons-material/Pending';

import { useTranslation } from './LocalizationProvider';
import RemoveDialog from './RemoveDialog';
import PositionValue from './PositionValue';
import { useDeviceReadonly, useRestriction } from '../util/permissions';
import { useReportDisabled } from '../util/reportPermissions';
import usePositionAttributes from '../attributes/usePositionAttributes';
import { devicesActions } from '../../store';
import { useCatch, useCatchCallback } from '../../reactHelper';
import { useAttributePreference } from '../util/preferences';
import fetchOrThrow from '../util/fetchOrThrow';
import mediaUrl from '../util/mediaUrl';
import { map, useMapReady } from '../../map/core/MapView';
import { toMapCoordinates } from '../../map/core/mapUtil';

const useStyles = makeStyles()((theme, { desktopPadding }) => ({
  card: {
    pointerEvents: 'auto',
    width: `min(${theme.dimensions.popupMaxWidth}px, calc(100vw - 24px))`,
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: theme.spacing(1, 1, 0, 2),
    color: theme.palette.text.secondary,
  },
  media: {
    height: theme.dimensions.popupImageHeight,
    '& > div': {
      color: theme.palette.common.white,
      mixBlendMode: 'difference',
    },
  },
  content: {
    paddingTop: theme.spacing(1),
    paddingBottom: theme.spacing(1),
    maxHeight: theme.dimensions.cardContentMaxHeight,
    overflow: 'auto',
  },
  /*
   * فیلدهای کارت نقشه به‌جای ردیف‌های تک‌ستونه، در شبکه‌ای واکنش‌گرا و
   * تمام‌عرض کارت نمایش داده می‌شوند (requirement #2).
   */
  attributesGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(135px, 100%), 1fr))',
    gap: theme.spacing(0.5, 0.75),
  },
  attributeItem: {
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(0.125),
    minWidth: 0,
    overflow: 'hidden',
    paddingBlock: theme.spacing(0.25),
  },
  detailsRow: {
    marginTop: theme.spacing(1),
    display: 'flex',
    justifyContent: 'center',
  },
  icon: {
    width: '20px',
    height: '20px',
    filter: 'brightness(0) invert(1)',
  },
  actions: {
    justifyContent: 'space-between',
  },
  root: {
    pointerEvents: 'none',
    position: 'fixed',
    zIndex: 5,
    left: '50%',
    [theme.breakpoints.up('md')]: {
      left: `calc(50% + ${desktopPadding} / 2)`,
      bottom: theme.spacing(3),
    },
    [theme.breakpoints.down('md')]: {
      left: '50%',
      bottom: `calc(${theme.spacing(3)} + ${theme.dimensions.bottomBarHeight}px)`,
    },
    transform: 'translateX(-50%)',
  },
  anchoredRoot: {
    position: 'fixed',
    zIndex: theme.zIndex.modal + 1,
    bottom: 'auto',
    pointerEvents: 'none',
    // The arrow overlaps the card edge by one pixel so no visual gap remains.
    transform: 'translate(-50%, calc(-100% - 10px))',
    '&::after': {
      content: '""',
      position: 'absolute',
      bottom: -11,
      left: 'calc(50% + var(--status-arrow-offset, 0px) - 9px)',
      width: 0,
      height: 0,
      borderLeft: '9px solid transparent',
      borderRight: '9px solid transparent',
      borderTop: `11px solid ${theme.palette.background.paper}`,
      filter: 'drop-shadow(0 2px 1px rgba(0,0,0,.12))',
    },
  },
  anchoredBelow: {
    transform: 'translate(-50%, 10px)',
    '&::after': {
      top: -11,
      bottom: 'auto',
      borderTop: 0,
      borderBottom: `11px solid ${theme.palette.background.paper}`,
    },
  },
  anchoredCard: {
    width: 'min(300px, calc(100vw - 20px))',
    maxHeight: 'min(320px, calc(100dvh - 24px))',
    overflow: 'auto',
    '& .MuiCardHeader-root': { padding: theme.spacing(0.25, 0.5) },
    '& .MuiCardContent-root': { padding: theme.spacing(0.5), '&:last-child': { paddingBottom: theme.spacing(0.5) } },
    '& .MuiCardActions-root': { padding: theme.spacing(0.125, 0.375), minHeight: 30 },
    '& .MuiCardActions-root .MuiIconButton-root': { padding: theme.spacing(0.25) },
    '& .MuiCardActions-root .MuiSvgIcon-root': { fontSize: 19 },
    '& .MuiTypography-body2': { fontSize: '0.72rem', lineHeight: 1.3 },
    '& .MuiTypography-caption': { fontSize: '0.64rem', lineHeight: 1.2 },
    '& .MuiCardMedia-root': { height: 64 },
  },
}));

const StatusRow = ({ name, content }) => {
  const { classes } = useStyles({ desktopPadding: 0 });

  return (
    <Box className={classes.attributeItem}>
      <Typography variant="caption" color="textSecondary" noWrap>
        {name}
      </Typography>
      <Typography variant="body2" color="textSecondary" sx={{ color: 'text.primary' }}>
        {content}
      </Typography>
    </Box>
  );
};

const StatusCard = ({
  deviceId,
  position,
  onClose,
  disableActions,
  desktopPadding = 0,
  anchorToMarker = false,
}) => {
  const { classes, cx } = useStyles({ desktopPadding });
  const mapReady = useMapReady();
  const rootRef = useRef(null);
  const cardRef = useRef(null);
  const [markerAnchor, setMarkerAnchor] = useState(null);
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const t = useTranslation();

  const readonly = useRestriction('readonly');
  const deviceReadonly = useDeviceReadonly();
  const replayDisabled = useReportDisabled('replay');

  const shareDisabled = useSelector((state) => state.session.server?.attributes?.disableShare);
  const user = useSelector((state) => state.session.user);
  const device = useSelector((state) => state.devices.items[deviceId]);

  const deviceImage = device?.attributes?.deviceImage;

  const positionAttributes = usePositionAttributes(t);
  const positionItems = useAttributePreference(
    'positionItems',
    'fixTime,address,speed,totalDistance',
  );

  const navigationAppLink = useAttributePreference('navigationAppLink');
  const navigationAppTitle = useAttributePreference('navigationAppTitle');

  const [anchorEl, setAnchorEl] = useState(null);

  const [removing, setRemoving] = useState(false);

  useEffect(() => {
    if (!anchorToMarker || !mapReady || !position
      || position.latitude == null || position.longitude == null
      || !Number.isFinite(Number(position.latitude))
      || !Number.isFinite(Number(position.longitude))
      || Number(position.latitude) < -90 || Number(position.latitude) > 90
      || Number(position.longitude) < -180 || Number(position.longitude) > 180) {
      setMarkerAnchor(null);
      return undefined;
    }

    const updateAnchor = () => {
      const container = map.getContainer();
      if (!container) return;
      const [longitude, latitude] = toMapCoordinates(
        Number(position.longitude),
        Number(position.latitude),
      );
      const projected = map.project([longitude, latitude]);
      const bounds = container.getBoundingClientRect();
      if (
        !Number.isFinite(projected.x)
        || !Number.isFinite(projected.y)
        || !bounds.width
        || !bounds.height
      ) return;
      const markerX = bounds.left + projected.x;
      const markerY = bounds.top + projected.y;
      const cardRect = cardRef.current?.getBoundingClientRect();
      const cardWidth = cardRect?.width || Math.min(300, window.innerWidth - 20);
      const cardHeight = cardRect?.height || 190;
      const halfWidth = cardWidth / 2;
      const centerX = Math.max(
        halfWidth + 12,
        Math.min(window.innerWidth - halfWidth - 12, markerX),
      );
      const below = markerY - cardHeight - 10 < 12;

      setMarkerAnchor({
        left: centerX,
        top: markerY,
        arrowOffset: markerX - centerX,
        below,
      });
    };

    updateAnchor();
    map.on('move', updateAnchor);
    map.on('resize', updateAnchor);
    map.on('rotate', updateAnchor);
    map.on('pitch', updateAnchor);
    window.addEventListener('resize', updateAnchor);
    window.addEventListener('scroll', updateAnchor, true);

    let resizeObserver;
    if (typeof ResizeObserver !== 'undefined' && rootRef.current) {
      resizeObserver = new ResizeObserver(updateAnchor);
      resizeObserver.observe(rootRef.current);
    }

    return () => {
      map.off('move', updateAnchor);
      map.off('resize', updateAnchor);
      map.off('rotate', updateAnchor);
      map.off('pitch', updateAnchor);
      window.removeEventListener('resize', updateAnchor);
      window.removeEventListener('scroll', updateAnchor, true);
      resizeObserver?.disconnect();
    };
  }, [anchorToMarker, mapReady, position?.id, position?.latitude, position?.longitude]);

  const handleRemove = useCatch(async (removed) => {
    if (removed) {
      const response = await fetchOrThrow('api/devices');
      dispatch(devicesActions.refresh(await response.json()));
    }
    setRemoving(false);
  });

  const handleGeofence = useCatchCallback(async () => {
    const newItem = {
      name: t('sharedGeofence'),
      area: `CIRCLE (${position.latitude} ${position.longitude}, 50)`,
    };
    const response = await fetchOrThrow('api/geofences', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newItem),
    });
    const item = await response.json();
    await fetchOrThrow('api/permissions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceId: position.deviceId, geofenceId: item.id }),
    });
    navigate(`/settings/geofence/${item.id}`);
  }, [navigate, position, t]);

  return (
    <>
      <div
        ref={rootRef}
        className={cx(
          anchorToMarker && classes.anchoredRoot,
          anchorToMarker && markerAnchor?.below && classes.anchoredBelow,
          !anchorToMarker && classes.root,
        )}
        style={anchorToMarker ? {
          left: markerAnchor?.left ?? 0,
          top: markerAnchor?.top ?? 0,
          '--status-arrow-offset': `${markerAnchor?.arrowOffset ?? 0}px`,
          visibility: markerAnchor ? 'visible' : 'hidden',
        } : undefined}
      >
        {device && (
          <Rnd
            default={{ x: 0, y: 0, width: 'auto', height: 'auto' }}
            enableDragging={!anchorToMarker}
            enableResizing={false}
            dragHandleClassName="draggable-header"
            style={{ position: 'relative' }}
          >
            <Card
              ref={cardRef}
              elevation={3}
              className={cx(classes.card, anchorToMarker && classes.anchoredCard)}
            >
              <CardMedia
                className={cx('draggable-header', deviceImage && classes.media)}
                image={mediaUrl(device?.uniqueId, deviceImage)}
              >
                <div className={classes.header}>
                  <Typography variant="body2" color="inherit">
                    {device.name}
                  </Typography>
                  <IconButton size="small" color="inherit" onClick={onClose} onTouchStart={onClose}>
                    <CloseIcon fontSize="small" />
                  </IconButton>
                </div>
              </CardMedia>
              {position && (
                <CardContent className={classes.content}>
                  {/*
                    فیلدهای موقعیت در یک شبکه‌ی واکنش‌گرای تمام‌عرض نمایش داده
                    می‌شوند تا کارت، حالت ستونی/لیستی نداشته باشد (requirement #2).
                  */}
                  <Box className={classes.attributesGrid}>
                    {positionItems
                      .split(',')
                      .filter(
                        (key) =>
                          Object.prototype.hasOwnProperty.call(position, key) ||
                          Object.prototype.hasOwnProperty.call(position.attributes || {}, key),
                      )
                      .map((key) => (
                        <StatusRow
                          key={key}
                          name={positionAttributes[key]?.name || key}
                          content={
                            <PositionValue
                              position={position}
                              property={
                                Object.prototype.hasOwnProperty.call(position, key) ? key : null
                              }
                              attribute={
                                Object.prototype.hasOwnProperty.call(position, key) ? null : key
                              }
                            />
                          }
                        />
                      ))}
                  </Box>
                  <Box className={classes.detailsRow}>
                    <Typography variant="body2">
                      <Link component={RouterLink} to={`/position/${position.id}`}>
                        {t('sharedShowDetails')}
                      </Link>
                    </Typography>
                  </Box>
                </CardContent>
              )}
              <CardActions className={classes.actions} disableSpacing>
                <Tooltip title={t('sharedExtra')}>
                  <IconButton
                    color="secondary"
                    onClick={(e) => setAnchorEl(e.currentTarget)}
                    disabled={!position}
                  >
                    <PendingIcon />
                  </IconButton>
                </Tooltip>
                {!replayDisabled && (
                  <Tooltip title={t('reportReplay')}>
                    <IconButton
                      onClick={() => navigate(`/replay?deviceId=${deviceId}`)}
                      disabled={disableActions || !position}
                    >
                      <RouteIcon />
                    </IconButton>
                  </Tooltip>
                )}
                <Tooltip title={t('commandTitle')}>
                  <IconButton
                    onClick={() => navigate(`/settings/device/${deviceId}/command`)}
                    disabled={disableActions}
                  >
                    <SendIcon />
                  </IconButton>
                </Tooltip>
                <Tooltip title={t('sharedEdit')}>
                  <IconButton
                    onClick={() => navigate(`/settings/device/${deviceId}`)}
                    disabled={disableActions || deviceReadonly}
                  >
                    <EditIcon />
                  </IconButton>
                </Tooltip>
                <Tooltip title={t('sharedRemove')}>
                  <IconButton
                    color="error"
                    onClick={() => setRemoving(true)}
                    disabled={disableActions || deviceReadonly}
                  >
                    <DeleteIcon />
                  </IconButton>
                </Tooltip>
              </CardActions>
            </Card>
          </Rnd>
        )}
      </div>
      {position && (
        <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={() => setAnchorEl(null)}>
          <MenuItem
            onClick={() => navigate(`/stream?deviceId=${deviceId}`)}
            disabled={position.protocol !== 'jt808'}
          >
            {t('linkLiveVideo')}
          </MenuItem>
          {!readonly && <MenuItem onClick={handleGeofence}>{t('sharedCreateGeofence')}</MenuItem>}
          <MenuItem
            component="a"
            target="_blank"
            href={`https://www.google.com/maps/search/?api=1&query=${position.latitude}%2C${position.longitude}`}
          >
            {t('linkGoogleMaps')}
          </MenuItem>
          <MenuItem
            component="a"
            target="_blank"
            href={`https://maps.apple.com/?ll=${position.latitude},${position.longitude}`}
          >
            {t('linkAppleMaps')}
          </MenuItem>
          <MenuItem
            component="a"
            target="_blank"
            href={`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${position.latitude}%2C${position.longitude}&heading=${position.course}`}
          >
            {t('linkStreetView')}
          </MenuItem>
          {navigationAppTitle && navigationAppLink && (
            <MenuItem
              component="a"
              target="_blank"
              href={navigationAppLink
                .replace('{latitude}', position.latitude)
                .replace('{longitude}', position.longitude)}
            >
              {navigationAppTitle}
            </MenuItem>
          )}
          {!shareDisabled && !user.temporary && (
            <MenuItem onClick={() => navigate(`/settings/device/${deviceId}/share`)}>
              <Typography color="secondary">{t('sharedShare')}</Typography>
            </MenuItem>
          )}
        </Menu>
      )}
      <RemoveDialog
        open={removing}
        endpoint="devices"
        itemId={deviceId}
        onResult={(removed) => handleRemove(removed)}
      />
    </>
  );
};

export default StatusCard;

import { useCallback, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { map } from './core/MapView';
import MapMarkers, { useIconScale } from './MapMarkers';
import { formatTime, getDeviceStatusColor } from '../common/util/formatter';
import { resolveDeviceStatus } from '../main/deviceCategories';
import { mapIconKey } from './core/preloadImages';
import { useAttributePreference } from '../common/util/preferences';
import { fromMapCoordinates } from './core/mapUtil';
import useDeviceIcons from './core/useDeviceIcons';

const MapPositionMarkers = ({
  positions,
  onMapClick,
  onMarkerClick,
  showStatus,
  selectedPosition,
  titleField,
  disabled,
  hideTitles,
  replayStatus = false,
}) => {
  const devices = useSelector((state) => state.devices.items);
  const deviceIcons = useDeviceIcons();
  const selectedDeviceId = useSelector((state) => state.devices.selectedId);

  const mapCluster = useAttributePreference('mapCluster', true);
  const directionType = useAttributePreference('mapDirection', 'selected');

  const onMapClickCallback = useCallback(
    (event) => {
      if (!event.defaultPrevented && onMapClick) {
        const [longitude, latitude] = fromMapCoordinates(event.lngLat.lng, event.lngLat.lat);
        onMapClick(latitude, longitude);
      }
    },
    [onMapClick],
  );

  useEffect(() => {
    map.on('click', onMapClickCallback);
    return () => map.off('click', onMapClickCallback);
  }, [onMapClickCallback]);

  const buildMarker = (position) => {
    const device = devices[position.deviceId];
    let showDirection;
    switch (directionType) {
      case 'none':
        showDirection = false;
        break;
      case 'all':
        showDirection = position.course > 0;
        break;
      default:
        showDirection = selectedPosition?.id === position.id && position.course > 0;
        break;
    }
    /*
     * پس‌زمینه‌ی نشانگر (شکل پین) بر اساس وضعیت یکپارچه دستگاه رنگ‌آمیزی می‌شود
     * (بدون پس‌زمینه سفید) و آیکن داخل آن سفید است؛ رنگ‌ها هماهنگ با ستون
     * وضعیت سایدبار (requirement #1):
     *   روشن (درحال حرکت) = سبز (success)، روشن (درجا) = نارنجی (warning)،
     *   خاموش (ارتباط دارد) = قرمز (error)، آفلاین بیش از ۲۴ ساعت = خاکستری (neutral).
     * دستگاه انتخاب‌شده همیشه با نشانگر آبی (info) نمایش داده می‌شود.
     * اگر دستگاه رنگ اختصاصی در attribute داشته باشد، همان اولویت دارد.
     */
    let color = showStatus
      ? position.attributes?.color || getDeviceStatusColor(resolveDeviceStatus(device, position))
      : 'neutral';
    if (replayStatus) {
      const motion = position.attributes?.motion;
      const moving = motion === true || motion === 1
        || ['true', '1'].includes(String(motion).toLowerCase())
        || Number(position.speed) > 0.5;
      const ignition = position.attributes?.ignition;
      const acc = position.attributes?.acc;
      const isOff = (value) => value === false || value === 0
        || ['false', '0', 'off', 'no'].includes(String(value).toLowerCase());
      const ignitionOff = isOff(ignition) || isOff(acc);
      color = moving ? 'success' : ignitionOff ? 'error' : 'warning';
    }
    const selected = device.id === selectedDeviceId;
    // بازپخش باید وضعیت همان رکورد تاریخی را نشان دهد؛ انتخاب‌شدن دستگاه
    // نباید نشانگر را مانند نقشه زنده به رنگ آبی تبدیل کند.
    const colorKey = selected && !replayStatus ? 'info' : color;
    const titles = { name: device.name, fixTime: formatTime(position.fixTime, 'seconds') };
    const customIcon = deviceIcons[device.id];
    return {
      id: position.id,
      deviceId: position.deviceId,
      latitude: position.latitude,
      longitude: position.longitude,
      image: customIcon
        ? `${customIcon}#${colorKey}`
        : `${mapIconKey(device.category)}-${colorKey}`,
      title: titles[titleField || 'name'],
      rotation: position.course,
      direction: showDirection,
    };
  };

  const markers = positions
    .filter((it) => Object.prototype.hasOwnProperty.call(devices, it.deviceId))
    .map(buildMarker);
  const iconScale = useIconScale();
  const markerScale = iconScale / 1.4;

  const onClick = useCallback(
    (properties) => onMarkerClick?.(properties.id, properties.deviceId),
    [onMarkerClick],
  );

  return (
    <>
      {/*
       * در صفحه نقشه (MainPage) نام دستگاه روی نقشه نمایش داده نمی‌شود
       * (requirement #2): با prop حذف عنوان‌ها فقط آیکن رنگ‌شده‌ی وضعیت دیده
       * می‌شود. صفحات گزارش و رویداد با titleField="fixTime" همچنان زمان را
       * نشان می‌دهند (hideTitles پیش‌فرض false است).
       */}
      <MapMarkers
        markers={markers.filter((it) => it.deviceId !== selectedDeviceId)}
        showTitles={!hideTitles}
        direction
        cluster={mapCluster}
        scale={markerScale}
        onClick={onClick}
        disabled={disabled}
      />
      <MapMarkers
        markers={markers.filter((it) => it.deviceId === selectedDeviceId)}
        showTitles={!hideTitles}
        direction
        scale={markerScale}
        onClick={onClick}
        disabled={disabled}
      />
    </>
  );
};

export default MapPositionMarkers;

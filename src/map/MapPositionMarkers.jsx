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
     * وضعیت سایدبار:
     *   روشن (درحال حرکت) = سبز (success)، روشن (درجا) = آبی (info)،
     *   خاموش = خاکستری (neutral)، آفلاین (قطع بیش از ۴۸ ساعت) = قرمز (error).
     * اگر دستگاه رنگ اختصاصی در attribute داشته باشد، همان اولویت دارد.
     * برای دستگاهی که در سایدبار انتخاب شده است، نشانگر به نسخه‌ی سفید
     * (پس‌زمینه سفید و آیکن تیره) تغییر می‌کند تا روی نقشه قابل تشخیص باشد.
     */
    const color = showStatus
      ? position.attributes.color || getDeviceStatusColor(resolveDeviceStatus(device, position))
      : 'neutral';
    const selected = device.id === selectedDeviceId;
    const titles = { name: device.name, fixTime: formatTime(position.fixTime, 'seconds') };
    return {
      id: position.id,
      deviceId: position.deviceId,
      latitude: position.latitude,
      longitude: position.longitude,
      image:
        deviceIcons[device.id] ||
        (selected
          ? `${mapIconKey(device.category)}-selected`
          : `${mapIconKey(device.category)}-${color}`),
      title: titles[titleField || 'name'],
      rotation: position.course,
      direction: showDirection,
    };
  };

  const markers = positions.filter((it) => devices.hasOwnProperty(it.deviceId)).map(buildMarker);

  /*
   * اندازه‌ی نشانگر هر ردیاب روی نقشه به نصف اندازه‌ی فعلی کاهش می‌یابد؛
   * حباب خوشه‌ها با همان مقیاس قبلی باقی می‌ماند.
   */
  const iconScale = useIconScale();
  const markerScale = iconScale / 2;

  const onClick = useCallback(
    (properties) => onMarkerClick?.(properties.id, properties.deviceId),
    [onMarkerClick],
  );

  return (
    <>
      <MapMarkers
        markers={markers.filter((it) => it.deviceId !== selectedDeviceId)}
        showTitles
        direction
        cluster={mapCluster}
        scale={markerScale}
        onClick={onClick}
        disabled={disabled}
      />
      <MapMarkers
        markers={markers.filter((it) => it.deviceId === selectedDeviceId)}
        showTitles
        direction
        scale={markerScale}
        onClick={onClick}
        disabled={disabled}
      />
    </>
  );
};

export default MapPositionMarkers;

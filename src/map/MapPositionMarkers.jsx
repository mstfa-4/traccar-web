import { useCallback, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { map } from './core/MapView';
import MapMarkers from './MapMarkers';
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
     * رنگ نشانگر بر اساس وضعیت یکپارچه دستگاه (requirement #3) هماهنگ با ستون
     * وضعیت سایدبار:
     *   روشن (درحال حرکت) = سبز (success)، روشن (درجا) = آبی (info)،
     *   خاموش = خاکستری (neutral)، آفلاین (قطع بیش از ۴۸ ساعت) = قرمز (error).
     * اگر دستگاه رنگ اختصاصی در attribute داشته باشد، همان اولویت دارد.
     */
    const color = showStatus
      ? position.attributes.color || getDeviceStatusColor(resolveDeviceStatus(device, position))
      : 'neutral';
    const titles = { name: device.name, fixTime: formatTime(position.fixTime, 'seconds') };
    return {
      id: position.id,
      deviceId: position.deviceId,
      latitude: position.latitude,
      longitude: position.longitude,
      image: deviceIcons[device.id] || `${mapIconKey(device.category)}-${color}`,
      title: titles[titleField || 'name'],
      rotation: position.course,
      direction: showDirection,
    };
  };

  const markers = positions.filter((it) => devices.hasOwnProperty(it.deviceId)).map(buildMarker);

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
        onClick={onClick}
        disabled={disabled}
      />
      <MapMarkers
        markers={markers.filter((it) => it.deviceId === selectedDeviceId)}
        showTitles
        direction
        onClick={onClick}
        disabled={disabled}
      />
    </>
  );
};

export default MapPositionMarkers;

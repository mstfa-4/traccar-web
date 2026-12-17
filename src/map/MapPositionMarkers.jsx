import { useCallback, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { map } from './core/MapView';
import MapMarkers, { useIconScale } from './MapMarkers';
import { formatDeviceTime, getDeviceStatusColor } from '../common/util/formatter';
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
  historicalStatus = false,
  selectedPosition,
  titleField,
  disabled,
  hideTitles,
}) => {
  const devices = useSelector((state) => state.devices.items);
  const deviceIcons = useDeviceIcons();
  const selectedDeviceId = useSelector((state) => state.devices.selectedId);

  /*
   * خوشه‌بندی نشانگرها به‌صورت پیش‌فرض برای همه کاربران (از جمله کاربران
   * جدیدی که هنوز این تنظیم را ذخیره نکرده‌اند) خاموش است؛ کاربر در صورت
   * تمایل می‌تواند آن را در صفحه ترجیحات فعال کند.
   */
  const mapCluster = useAttributePreference('mapCluster', false);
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
    const attributes = position.attributes || {};
    const ignitionState = String(
      attributes.ignitionStatus ?? attributes.ignition ?? attributes.engineStatus ?? '',
    ).toLowerCase();
    const engineOff =
      attributes.ignition === false ||
      attributes.engineOn === false ||
      attributes.ignitionStatus === false ||
      ['off', 'false', '0', 'خاموش'].includes(ignitionState);
    const moving = attributes.motion === true || Number(position.speed || 0) > 0.5;
    const historicalColor = engineOff ? 'error' : moving ? 'success' : 'warning';
    const color = historicalStatus
      ? historicalColor
      : showStatus
        ? position.attributes?.color || getDeviceStatusColor(resolveDeviceStatus(device, position))
        : 'neutral';
    const selected = device.id === selectedDeviceId;
    // During replay the marker must retain the color of that historical fix,
    // even when its device is the currently selected device.
    const colorKey = historicalStatus ? color : selected ? 'info' : color;
    /*
     * عنوان هر نشانگر روی نقشه (در گزارش‌ها و بازپخش) زمان نقطه است؛
     * ساعت خود دستگاه است و بدون آفست اضافی نمایش داده می‌شود.
     */
    const titles = { name: device.name, fixTime: formatDeviceTime(position.fixTime, 'seconds') };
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

  const markers = (positions || [])
    .filter(
      (it) =>
        it &&
        it.deviceId != null &&
        Object.prototype.hasOwnProperty.call(devices, it.deviceId) &&
        it.latitude != null &&
        it.longitude != null &&
        Number.isFinite(Number(it.latitude)) &&
        Number.isFinite(Number(it.longitude)) &&
        Number(it.latitude) >= -90 &&
        Number(it.latitude) <= 90 &&
        Number(it.longitude) >= -180 &&
        Number(it.longitude) <= 180,
    )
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

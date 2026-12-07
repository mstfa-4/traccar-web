import { useCallback, useState } from 'react';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useDispatch, useSelector } from 'react-redux';
import MapView from '../map/core/MapView';
import MapSelectedDevice from '../map/main/MapSelectedDevice';
import MapAccuracy from '../map/main/MapAccuracy';
import MapGeofence from '../map/MapGeofence';
import MapCurrentLocation from '../map/MapCurrentLocation';
import PoiMap from '../map/main/PoiMap';
import MapPadding from '../map/MapPadding';
import { devicesActions } from '../store';
import MapDefaultCamera from '../map/main/MapDefaultCamera';
import MapLiveRoutes from '../map/main/MapLiveRoutes';
import MapPositionMarkers from '../map/MapPositionMarkers';
import MapOverlay from '../map/overlay/MapOverlay';
import MapGeocoder from '../map/control/MapGeocoder';
import MapScale from '../map/MapScale';
import MapRuler from '../map/control/MapRuler';
import MapNotification from '../map/control/MapNotification';
import useFeatures from '../common/util/useFeatures';
import { useUiSectionAllowed } from '../common/util/uiPermissions';

const MainMap = ({ filteredPositions, selectedPosition, onEventsClick }) => {
  const theme = useTheme();
  const dispatch = useDispatch();

  const desktop = useMediaQuery(theme.breakpoints.up('md'));

  const eventsAvailable = useSelector((state) => !!state.events.items.length);

  const features = useFeatures();
  const showMapControls = useUiSectionAllowed('map.controls');

  const [rulerActive, setRulerActive] = useState(false);

  const onMarkerClick = useCallback(
    (_, deviceId) => {
      dispatch(devicesActions.selectId(deviceId));
    },
    [dispatch],
  );

  return (
    <>
      <MapView>
        <MapOverlay />
        <MapGeofence />
        <MapAccuracy positions={filteredPositions} />
        <MapLiveRoutes deviceIds={filteredPositions.map((p) => p.deviceId)} />
        <PoiMap />
        <MapPositionMarkers
          positions={filteredPositions}
          onMarkerClick={onMarkerClick}
          selectedPosition={selectedPosition}
          showStatus
          /* نام دستگاه‌ها روی نقشه نمایش داده نمی‌شود (requirement #2) */
          hideTitles
          disabled={rulerActive}
        />
        <MapDefaultCamera filteredPositions={filteredPositions} />
        <MapSelectedDevice />
        {showMapControls && <MapRuler positions={filteredPositions} onActiveChange={setRulerActive} />}
        {showMapControls && !features.disableEvents && (
          <MapNotification enabled={eventsAvailable} onClick={onEventsClick} />
        )}
      </MapView>
      <MapScale />
      {showMapControls && <MapCurrentLocation />}
      {showMapControls && <MapGeocoder />}
      {/*
       * با چیدمان جدید، نوار نقشه (مابقی صفحه پس از سایدبار 25vw) و سایدبار دو پنل مجزای کنار هم هستند
       * و نقشه دیگر زیر سایدبار پنهان نمی‌شود؛ بنابراین فقط یک فاصله کوچک
       * (12 پیکسل) برای دیده شدن لبه‌ها و کنترل‌های سمت آغاز نقشه کافی است.
       */}
      {desktop && !features.disableDeviceList && <MapPadding start={theme.spacing(1.5)} />}
    </>
  );
};

export default MainMap;

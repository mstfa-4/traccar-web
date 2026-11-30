import { useCallback } from 'react';
import { map } from './core/MapView';
import useMapLayer from './core/useMapLayer';
import getSpeedColor from '../common/util/colors';
import { findFonts, toMapCoordinates } from './core/mapUtil';
import MapSpeedLegend from './control/MapSpeedLegend';

const onMouseEnter = () => (map.getCanvas().style.cursor = 'pointer');
const onMouseLeave = () => (map.getCanvas().style.cursor = '');

const MapRoutePoints = ({ positions, onClick, showSpeedControl }) => {
  const onMarkerClick = useCallback(
    (event) => {
      event.preventDefault();
      const feature = event.features[0];
      if (onClick) {
        onClick(feature.properties.id, feature.properties.index);
      }
    },
    [onClick],
  );

  // positions در اولین رندر/گزارش بدون داده می‌تواند undefined باشد.
  const positionList = positions || [];
  const maxSpeed = positionList.reduce((a, p) => Math.max(a, p.speed), -Infinity);
  const minSpeed = positionList.reduce((a, p) => Math.min(a, p.speed), Infinity);

  useMapLayer({
    layers: [
      {
        type: 'symbol',
        paint: {
          'text-color': ['get', 'color'],
        },
        layout: {
          'text-font': findFonts(map),
          // نوشته جهت نقاط مسیر کوچک‌تر شده است (requirement #2)
          'text-size': 10,
          'text-field': '▲',
          'text-allow-overlap': true,
          'text-rotate': ['get', 'rotation'],
        },
        on: {
          mouseenter: onMouseEnter,
          mouseleave: onMouseLeave,
          click: onMarkerClick,
        },
      },
    ],
    layersDeps: [onMarkerClick],
    data: {
      type: 'FeatureCollection',
      features: positionList.map((position, index) => ({
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: toMapCoordinates(position.longitude, position.latitude),
        },
        properties: {
          index,
          id: position.id,
          rotation: position.course,
          color: getSpeedColor(position.speed, minSpeed, maxSpeed),
        },
      })),
    },
    dataDeps: [positions],
  });

  return showSpeedControl ? <MapSpeedLegend positions={positionList} /> : null;
};

export default MapRoutePoints;

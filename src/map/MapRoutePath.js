import { useSelector } from 'react-redux';
import useMapLayer from './core/useMapLayer';
import getSpeedColor from '../common/util/colors';
import { useAttributePreference } from '../common/util/preferences';
import { toMapCoordinates } from './core/mapUtil';

const MapRoutePath = ({ positions }) => {
  const reportColor = useSelector((state) => {
    const position = positions?.find(() => true);
    if (position) {
      const attributes = state.devices.items[position.deviceId]?.attributes;
      if (attributes) {
        const color = attributes['web.reportColor'];
        if (color) {
          return color;
        }
      }
    }
    return null;
  });

  const mapLineWidth = useAttributePreference('mapLineWidth', 2);
  const mapLineOpacity = useAttributePreference('mapLineOpacity', 1);

  // positions در اولین رندر می‌تواند undefined باشد (پیش از پاسخ گزارش).
  const positionList = positions || [];
  const minSpeed = positionList.map((p) => p.speed).reduce((a, b) => Math.min(a, b), Infinity);
  const maxSpeed = positionList.map((p) => p.speed).reduce((a, b) => Math.max(a, b), -Infinity);
  const features = [];
  for (let i = 0; i < positionList.length - 1; i += 1) {
    features.push({
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates: [
          toMapCoordinates(positionList[i].longitude, positionList[i].latitude),
          toMapCoordinates(positionList[i + 1].longitude, positionList[i + 1].latitude),
        ],
      },
      properties: {
        color: reportColor || getSpeedColor(positionList[i + 1].speed, minSpeed, maxSpeed),
        width: mapLineWidth,
        opacity: mapLineOpacity,
      },
    });
  }

  useMapLayer({
    layers: [
      {
        type: 'line',
        layout: {
          'line-join': 'round',
          'line-cap': 'round',
        },
        paint: {
          'line-color': ['get', 'color'],
          'line-width': ['get', 'width'],
          'line-opacity': ['get', 'opacity'],
        },
      },
    ],
    layersDeps: [],
    data: {
      type: 'FeatureCollection',
      features,
    },
    dataDeps: [positions, reportColor, mapLineWidth, mapLineOpacity],
  });

  return null;
};

export default MapRoutePath;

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
  const positionList = (positions || []).filter((position) => (
    position
    && position.longitude != null
    && position.latitude != null
    && Number.isFinite(Number(position.longitude))
    && Number.isFinite(Number(position.latitude))
    && Number(position.longitude) >= -180
    && Number(position.longitude) <= 180
    && Number(position.latitude) >= -90
    && Number(position.latitude) <= 90
  ));
  const speeds = positionList.map((position) => Number(position.speed) || 0);
  const minSpeed = speeds.reduce((a, b) => Math.min(a, b), Infinity);
  const maxSpeed = speeds.reduce((a, b) => Math.max(a, b), -Infinity);
  const features = [];
  for (let i = 0; i < positionList.length - 1; i += 1) {
    features.push({
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates: [
          toMapCoordinates(Number(positionList[i].longitude), Number(positionList[i].latitude)),
          toMapCoordinates(Number(positionList[i + 1].longitude), Number(positionList[i + 1].latitude)),
        ],
      },
      properties: {
        color: reportColor || getSpeedColor(Number(positionList[i + 1].speed) || 0, minSpeed, maxSpeed),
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

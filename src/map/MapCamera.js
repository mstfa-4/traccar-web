import { useEffect } from 'react';
import * as maplibregl from 'maplibre-gl';
import { map, useMapReady } from './core/MapView';
import { toMapCoordinates } from './core/mapUtil';

const MapCamera = ({ latitude, longitude, positions, coordinates }) => {
  const mapReady = useMapReady();

  useEffect(() => {
    if (!mapReady) return undefined;

    let frame;
    let observer;
    let fitted = false;

    const fitCamera = () => {
      map.resize();
      const canvas = map.getCanvas();
      if (!canvas.clientWidth || !canvas.clientHeight) return;

      const sourceCoordinates = coordinates
        ? coordinates.filter((item) => Array.isArray(item) && item.length >= 2)
        : positions?.map((item) => [item?.longitude, item?.latitude]) ?? null;

      if (sourceCoordinates) {
        const validCoordinates = sourceCoordinates.filter(([lng, lat]) => (
          lng != null
          && lat != null
          && Number.isFinite(Number(lng))
          && Number.isFinite(Number(lat))
          && Number(lat) >= -90
          && Number(lat) <= 90
          && Number(lng) >= -180
          && Number(lng) <= 180
        )).map(([lng, lat]) => toMapCoordinates(Number(lng), Number(lat)));

        if (!validCoordinates.length) return;

        if (validCoordinates.length === 1) {
          map.jumpTo({
            center: validCoordinates[0],
            zoom: Math.max(map.getZoom() || 0, 12),
          });
        } else {
          const bounds = validCoordinates.reduce(
            (current, item) => current.extend(item),
            new maplibregl.LngLatBounds(validCoordinates[0], validCoordinates[0]),
          );
          map.fitBounds(bounds, {
            padding: Math.max(24, Math.min(canvas.clientWidth, canvas.clientHeight) * 0.1),
            maxZoom: 16,
            duration: 0,
          });
        }
        fitted = true;
      } else if (
        latitude != null
        && longitude != null
        && Number.isFinite(Number(latitude))
        && Number.isFinite(Number(longitude))
        && Number(latitude) >= -90
        && Number(latitude) <= 90
        && Number(longitude) >= -180
        && Number(longitude) <= 180
      ) {
        map.jumpTo({
          center: toMapCoordinates(Number(longitude), Number(latitude)),
          zoom: Math.max(map.getZoom() || 0, 10),
        });
        fitted = true;
      }
    };

    frame = window.requestAnimationFrame(fitCamera);
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        map.resize();
        if (!fitted) fitCamera();
      });
      observer.observe(map.getContainer());
    }

    return () => {
      window.cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [mapReady, latitude, longitude, positions, coordinates]);

  return null;
};

export default MapCamera;

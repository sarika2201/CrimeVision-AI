import React, { useRef, useState } from 'react';
import { TileLayer } from 'react-leaflet';

const TILE_PROVIDERS = [
  {
    name: 'osm',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  },
  {
    name: 'esri',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri',
  },
] as const;

/**
 * Leaflet TileLayer using keyless OpenStreetMap tiles with an Esri World
 * Street Map fallback if tile requests fail.
 */
export const MapTileLayer: React.FC = () => {
  const [providerIndex, setProviderIndex] = useState(0);
  const errorCountRef = useRef(0);

  const provider = TILE_PROVIDERS[providerIndex];

  return (
    <TileLayer
      key={provider.name}
      attribution={provider.attribution}
      url={provider.url}
      eventHandlers={{
        tileload: () => {
          errorCountRef.current = 0;
        },
        tileerror: () => {
          errorCountRef.current += 1;
          if (errorCountRef.current >= 3 && providerIndex < TILE_PROVIDERS.length - 1) {
            errorCountRef.current = 0;
            setProviderIndex((prev) => Math.min(prev + 1, TILE_PROVIDERS.length - 1));
          }
        },
      }}
    />
  );
};

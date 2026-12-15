import React, { useRef, useState } from 'react';
import { TileLayer } from 'react-leaflet';

const TILE_PROVIDERS = [
  {
    name: 'carto',
    url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    subdomains: 'abcd',
  },
  {
    name: 'osm',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    subdomains: 'abc',
  },
] as const;

/**
 * Leaflet TileLayer with automatic fallback from CartoDB to OpenStreetMap
 * when tile requests fail, requiring no map API key.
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
      subdomains={provider.subdomains}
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

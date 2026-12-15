import React, { useRef, useState } from 'react';
import { TileLayer } from 'react-leaflet';

const TILE_PROVIDERS = [
  {
    name: 'esri-street',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
    attribution:
      'Tiles &copy; Esri &mdash; Source: Esri, DeLorme, NAVTEQ, USGS, Intermap, iPC, NRCAN, Esri Japan, METI, Esri China (Hong Kong), Esri (Thailand), TomTom, 2012',
  },
  {
    name: 'esri-topo',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
    attribution:
      'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ, TomTom, Intermap, iPC, USGS, FAO, NPS, NRCAN, GeoBase, Kadaster NL, Ordnance Survey, Esri Japan, METI, Esri China (Hong Kong), and the GIS User Community',
  },
] as const;

/**
 * Leaflet TileLayer using keyless Esri World Street Map tiles with an
 * Esri World Topo Map fallback if tile requests fail.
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
      updateWhenIdle={true}
      keepBuffer={1}
      eventHandlers={{
        tileload: () => {
          errorCountRef.current = 0;
        },
        tileerror: () => {
          errorCountRef.current += 1;
          if (errorCountRef.current >= 3) {
            errorCountRef.current = 0;
            setProviderIndex((prev) =>
              prev < TILE_PROVIDERS.length - 1 ? prev + 1 : prev
            );
          }
        },
      }}
    />
  );
};

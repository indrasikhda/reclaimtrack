import { useCallback, useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import type { CoordPoint, GeometryType } from '@/types/plot';

export interface PlotPickerMapProps {
  geometryType: GeometryType;
  pointCoord: CoordPoint | null;
  polygonCoords: CoordPoint[];
  onPointChange: (coord: CoordPoint) => void;
  onAddPolygonVertex: (coord: CoordPoint) => void;
}

export default function PlotPickerMap({
  geometryType,
  pointCoord,
  polygonCoords,
  onPointChange,
  onAddPolygonVertex,
}: PlotPickerMapProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const hasFittedInitial = useRef(false);

  const syncDraftToIframe = useCallback(
    (fitToData: boolean) => {
      const win = iframeRef.current?.contentWindow;
      if (!win) {
        return;
      }

      win.postMessage(
        {
          type: 'RECLAIMTRACK_PICKER_SYNC',
          geometryType,
          pointCoord,
          polygonCoords,
          fitToData,
        },
        '*'
      );
    },
    [geometryType, pointCoord, polygonCoords]
  );

  useEffect(() => {
    const shouldFit =
      !hasFittedInitial.current &&
      (Boolean(pointCoord) || polygonCoords.length > 0);
    if (shouldFit) {
      hasFittedInitial.current = true;
    }
    syncDraftToIframe(shouldFit);
  }, [syncDraftToIframe, pointCoord, polygonCoords]);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const handleMessage = (event: MessageEvent) => {
      if (
        event.data &&
        typeof event.data === 'object' &&
        event.data.type === 'RECLAIMTRACK_PICKER_CLICK' &&
        typeof event.data.latitude === 'number' &&
        typeof event.data.longitude === 'number'
      ) {
        const coord: CoordPoint = {
          latitude: event.data.latitude,
          longitude: event.data.longitude,
        };
        if (geometryType === 'Point') {
          onPointChange(coord);
        } else {
          onAddPolygonVertex(coord);
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [geometryType, onPointChange, onAddPolygonVertex]);

  const srcDoc = useMemo(() => {
    return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      cursor: crosshair;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    (function () {
      var osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap'
      });
      var esri = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
        maxZoom: 19,
        attribution: 'Tiles &copy; Esri'
      });

      var map = L.map('map', {
        center: [-7.7956, 110.3695],
        zoom: 13,
        layers: [osm]
      });

      L.control.layers({
        'OpenStreetMap': osm,
        'Esri World Imagery': esri
      }).addTo(map);

      var draftLayer = L.layerGroup().addTo(map);

      map.on('click', function (e) {
        if (window.parent) {
          window.parent.postMessage({
            type: 'RECLAIMTRACK_PICKER_CLICK',
            latitude: e.latlng.lat,
            longitude: e.latlng.lng
          }, '*');
        }
      });

      window.addEventListener('message', function (event) {
        var data = event.data;
        if (!data || data.type !== 'RECLAIMTRACK_PICKER_SYNC') return;

        draftLayer.clearLayers();

        if (data.geometryType === 'Point' && data.pointCoord) {
          var pt = data.pointCoord;
          L.circleMarker([pt.latitude, pt.longitude], {
            radius: 9,
            fillColor: '#1E5631',
            color: '#FFFFFF',
            weight: 2.5,
            fillOpacity: 0.95
          }).addTo(draftLayer);

          if (data.fitToData) {
            map.setView([pt.latitude, pt.longitude], 15);
          }
        } else if (data.geometryType === 'Polygon' && Array.isArray(data.polygonCoords)) {
          var latLngs = data.polygonCoords.map(function (c) {
            return [c.latitude, c.longitude];
          });

          if (latLngs.length >= 3) {
            L.polygon(latLngs, {
              color: '#1E5631',
              weight: 2.5,
              fillColor: '#1E5631',
              fillOpacity: 0.25
            }).addTo(draftLayer);
          } else if (latLngs.length === 2) {
            L.polyline(latLngs, {
              color: '#1E5631',
              weight: 2.5,
              dashArray: '5, 5'
            }).addTo(draftLayer);
          }

          latLngs.forEach(function (ll, idx) {
            L.circleMarker(ll, {
              radius: 6,
              fillColor: '#1E5631',
              color: '#FFFFFF',
              weight: 2,
              fillOpacity: 1
            }).bindTooltip('Titik ' + (idx + 1)).addTo(draftLayer);
          });

          if (data.fitToData && latLngs.length > 0) {
            if (latLngs.length === 1) {
              map.setView(latLngs[0], 15);
            } else {
              map.fitBounds(latLngs, { padding: [35, 35], maxZoom: 16 });
            }
          }
        }
      });
    })();
  </script>
</body>
</html>`;
  }, []);

  return (
    <View style={styles.container}>
      <iframe
        ref={iframeRef}
        title="Peta Digitasi Plot"
        srcDoc={srcDoc}
        style={iframeStyle}
        onLoad={() => syncDraftToIframe(Boolean(pointCoord) || polygonCoords.length > 0)}
      />
    </View>
  );
}

const iframeStyle: React.CSSProperties = {
  width: '100%',
  height: '100%',
  border: 'none',
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
    borderRadius: 12,
    backgroundColor: '#E2E8F0',
  },
});

import { useCallback, useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import type { CoordPoint, GeometryType, Plot } from '@/types/plot';
import {
  formatArea,
  getStatusColor,
  parseCoordinates,
} from '@/utils/crossPlatform';

export interface PlotMapProps {
  plots: Plot[];
  onSelectPlot: (plot: Plot) => void;
  isDigitizing?: boolean;
  digitizeMode?: GeometryType;
  draftPoint?: CoordPoint | null;
  draftPolygon?: CoordPoint[];
  onDigitizeClick?: (coord: CoordPoint) => void;
  focusedPlot?: Plot | null;
  focusTrigger?: number;
}

interface SerializedMapPlot {
  id: string;
  kode_plot: string;
  nama_lokasi: string;
  status: string;
  tinggi_cm: number;
  tutupan_kanopi: number;
  color: string;
  geometry_type: GeometryType;
  point?: { lat: number; lng: number };
  polygon?: [number, number][];
  areaText?: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export default function PlotMap({
  plots,
  onSelectPlot,
  isDigitizing = false,
  digitizeMode = 'Point',
  draftPoint = null,
  draftPolygon = [],
  onDigitizeClick,
  focusedPlot = null,
  focusTrigger = 0,
}: PlotMapProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const hasFittedInitial = useRef(false);

  const serializedPlots = useMemo<SerializedMapPlot[]>(() => {
    const result: SerializedMapPlot[] = [];

    for (const plot of plots) {
      const color = getStatusColor(plot.status);
      if (
        plot.geometry_type === 'Polygon' &&
        Array.isArray(plot.polygon_coords) &&
        plot.polygon_coords.length >= 3
      ) {
        result.push({
          id: plot.id,
          kode_plot: escapeHtml(plot.kode_plot || 'Tanpa Kode'),
          nama_lokasi: escapeHtml(plot.nama_lokasi || '-'),
          status: escapeHtml(plot.status),
          tinggi_cm: plot.tinggi_cm,
          tutupan_kanopi: plot.tutupan_kanopi,
          color,
          geometry_type: 'Polygon',
          polygon: plot.polygon_coords.map((c) => [c.latitude, c.longitude]),
          areaText: escapeHtml(formatArea(plot.area_m2)),
        });
      } else {
        const coords = parseCoordinates(plot.coordinates);
        if (coords) {
          result.push({
            id: plot.id,
            kode_plot: escapeHtml(plot.kode_plot || 'Tanpa Kode'),
            nama_lokasi: escapeHtml(plot.nama_lokasi || '-'),
            status: escapeHtml(plot.status),
            tinggi_cm: plot.tinggi_cm,
            tutupan_kanopi: plot.tutupan_kanopi,
            color,
            geometry_type: 'Point',
            point: { lat: coords.latitude, lng: coords.longitude },
          });
        }
      }
    }

    return result;
  }, [plots]);

  const syncMapToIframe = useCallback(
    (fitBounds: boolean) => {
      const win = iframeRef.current?.contentWindow;
      if (!win) {
        return;
      }

      win.postMessage(
        {
          type: 'RECLAIMTRACK_MAP_SYNC',
          plots: serializedPlots,
          isDigitizing,
          digitizeMode,
          draftPoint,
          draftPolygon,
          fitBounds,
        },
        '*'
      );
    },
    [
      serializedPlots,
      isDigitizing,
      digitizeMode,
      draftPoint,
      draftPolygon,
    ]
  );

  useEffect(() => {
    const shouldFit = !hasFittedInitial.current && serializedPlots.length > 0;
    if (shouldFit) {
      hasFittedInitial.current = true;
    }
    syncMapToIframe(shouldFit);
  }, [syncMapToIframe, serializedPlots.length]);

  useEffect(() => {
    if (!focusTrigger || !focusedPlot) {
      return;
    }
    const win = iframeRef.current?.contentWindow;
    if (!win) {
      return;
    }
    win.postMessage(
      {
        type: 'FOCUS_PLOT',
        plotId: focusedPlot.id,
        geometryType: focusedPlot.geometry_type ?? 'Point',
        coordinates: focusedPlot.coordinates,
        polygonCoords: focusedPlot.polygon_coords ?? [],
      },
      '*'
    );
  }, [focusedPlot, focusTrigger]);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const handleMessage = (event: MessageEvent) => {
      if (!event.data || typeof event.data !== 'object') {
        return;
      }

      if (
        event.data.type === 'RECLAIMTRACK_SELECT_PLOT' &&
        typeof event.data.plotId === 'string' &&
        !isDigitizing
      ) {
        const matched = plots.find((p) => p.id === event.data.plotId);
        if (matched) {
          onSelectPlot(matched);
        }
      } else if (
        event.data.type === 'RECLAIMTRACK_MAP_DIGITIZE_CLICK' &&
        typeof event.data.latitude === 'number' &&
        typeof event.data.longitude === 'number' &&
        isDigitizing &&
        onDigitizeClick
      ) {
        onDigitizeClick({
          latitude: event.data.latitude,
          longitude: event.data.longitude,
        });
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [plots, onSelectPlot, isDigitizing, onDigitizeClick]);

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
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .digitizing-cursor { cursor: crosshair !important; }
    .popup-title { font-weight: 700; font-size: 14px; color: #0F172A; margin-bottom: 2px; }
    .popup-loc { font-size: 12px; color: #475569; margin-bottom: 6px; }
    .popup-badge {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
      color: #FFFFFF;
      margin-bottom: 6px;
    }
    .popup-meta { font-size: 12px; color: #334155; line-height: 1.5; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    (function () {
      var osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors'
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
      }, null, { position: 'topleft' }).addTo(map);

      var plotsLayer = L.layerGroup().addTo(map);
      var draftLayer = L.layerGroup().addTo(map);
      var layerById = {};
      var currentDigitizing = false;

      map.on('click', function (e) {
        if (!currentDigitizing) return;
        if (window.parent) {
          window.parent.postMessage({
            type: 'RECLAIMTRACK_MAP_DIGITIZE_CLICK',
            latitude: e.latlng.lat,
            longitude: e.latlng.lng
          }, '*');
        }
      });

      window.addEventListener('message', function (event) {
        var data = event.data;
        if (!data) return;

        if (data.type === 'FOCUS_PLOT') {
          if (data.geometryType === 'Polygon' && Array.isArray(data.polygonCoords) && data.polygonCoords.length >= 3) {
            var focusBounds = data.polygonCoords.map(function (c) {
              return [c.latitude, c.longitude];
            });
            map.flyToBounds(focusBounds, { padding: [60, 60], maxZoom: 18, duration: 0.7 });
          } else if (typeof data.coordinates === 'string') {
            var parts = data.coordinates.split(',');
            if (parts.length === 2) {
              var fLat = parseFloat(parts[0].trim());
              var fLng = parseFloat(parts[1].trim());
              if (!isNaN(fLat) && !isNaN(fLng)) {
                map.flyTo([fLat, fLng], 18, { duration: 0.7 });
              }
            }
          }
          if (data.plotId && layerById[data.plotId]) {
            layerById[data.plotId].openPopup();
          }
          return;
        }

        if (data.type !== 'RECLAIMTRACK_MAP_SYNC') return;

        currentDigitizing = Boolean(data.isDigitizing);
        var mapEl = document.getElementById('map');
        if (mapEl) {
          if (currentDigitizing) {
            mapEl.classList.add('digitizing-cursor');
          } else {
            mapEl.classList.remove('digitizing-cursor');
          }
        }

        plotsLayer.clearLayers();
        draftLayer.clearLayers();
        layerById = {};

        var bounds = [];
        var list = Array.isArray(data.plots) ? data.plots : [];

        list.forEach(function (pt) {
          var popupHtml =
            '<div class="popup-title">' + pt.kode_plot + '</div>' +
            '<div class="popup-loc">' + pt.nama_lokasi + '</div>' +
            '<span class="popup-badge" style="background:' + pt.color + '">' + pt.status + '</span>' +
            '<div class="popup-meta">' +
              (pt.geometry_type === 'Polygon' && pt.areaText ? 'Luas: <strong>' + pt.areaText + '</strong><br/>' : '') +
              'Tinggi: <strong>' + pt.tinggi_cm + ' cm</strong><br/>' +
              'Kanopi: <strong>' + pt.tutupan_kanopi + '%</strong>' +
            '</div>';

          if (pt.geometry_type === 'Polygon' && Array.isArray(pt.polygon) && pt.polygon.length >= 3) {
            var poly = L.polygon(pt.polygon, {
              color: pt.color,
              weight: 2.5,
              fillColor: pt.color,
              fillOpacity: 0.3
            }).addTo(plotsLayer);

            if (!currentDigitizing) {
              poly.bindPopup(popupHtml);
              layerById[pt.id] = poly;
              poly.on('click', function () {
                if (window.parent) {
                  window.parent.postMessage({ type: 'RECLAIMTRACK_SELECT_PLOT', plotId: pt.id }, '*');
                }
              });
            }

            pt.polygon.forEach(function (coord) { bounds.push(coord); });
          } else if (pt.point) {
            var marker = L.circleMarker([pt.point.lat, pt.point.lng], {
              radius: 9,
              fillColor: pt.color,
              color: '#FFFFFF',
              weight: 2.5,
              opacity: 1,
              fillOpacity: 0.92
            }).addTo(plotsLayer);

            if (!currentDigitizing) {
              marker.bindPopup(popupHtml);
              layerById[pt.id] = marker;
              marker.on('click', function () {
                if (window.parent) {
                  window.parent.postMessage({ type: 'RECLAIMTRACK_SELECT_PLOT', plotId: pt.id }, '*');
                }
              });
            }

            bounds.push([pt.point.lat, pt.point.lng]);
          }
        });

        if (currentDigitizing) {
          if (data.digitizeMode === 'Point' && data.draftPoint) {
            L.circleMarker([data.draftPoint.latitude, data.draftPoint.longitude], {
              radius: 9,
              fillColor: '#1E5631',
              color: '#FFFFFF',
              weight: 2.5,
              fillOpacity: 0.95
            }).addTo(draftLayer);
          } else if (data.digitizeMode === 'Polygon' && Array.isArray(data.draftPolygon)) {
            var draftLatLngs = data.draftPolygon.map(function (c) {
              return [c.latitude, c.longitude];
            });
            if (draftLatLngs.length >= 3) {
              L.polygon(draftLatLngs, {
                color: '#1E5631',
                weight: 2.5,
                fillColor: '#1E5631',
                fillOpacity: 0.25
              }).addTo(draftLayer);
            } else if (draftLatLngs.length === 2) {
              L.polyline(draftLatLngs, {
                color: '#1E5631',
                weight: 2.5,
                dashArray: '5, 5'
              }).addTo(draftLayer);
            }
            draftLatLngs.forEach(function (ll, idx) {
              L.circleMarker(ll, {
                radius: 6,
                fillColor: '#1E5631',
                color: '#FFFFFF',
                weight: 2,
                fillOpacity: 1
              }).bindTooltip('Titik ' + (idx + 1)).addTo(draftLayer);
            });
          }
        }

        if (data.fitBounds && bounds.length > 0) {
          map.fitBounds(bounds, { padding: [50, 50], maxZoom: 16 });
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
        title="Peta Interaktif ReclaimTrack"
        srcDoc={srcDoc}
        style={iframeStyle}
        onLoad={() => syncMapToIframe(serializedPlots.length > 0)}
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
    backgroundColor: '#E2E8F0',
  },
});
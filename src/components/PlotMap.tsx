import { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, {
  Marker,
  Polygon,
  Polyline,
  type MapPressEvent,
  type Region,
} from 'react-native-maps';

import type { CoordPoint, GeometryType, Plot } from '@/types/plot';
import { getStatusColor, parseCoordinates } from '@/utils/crossPlatform';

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

const DEFAULT_REGION: Region = {
  latitude: -7.7956,
  longitude: 110.3695,
  latitudeDelta: 0.08,
  longitudeDelta: 0.08,
};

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
  const mapRef = useRef<MapView | null>(null);
  const prevPlotCountRef = useRef<number>(0);

  const { pointPlots, polygonPlots, allFitCoords } = useMemo(() => {
    const pts: { plot: Plot; coords: CoordPoint }[] = [];
    const polys: { plot: Plot; coords: CoordPoint[] }[] = [];
    const fitCoords: CoordPoint[] = [];

    for (const plot of plots) {
      if (
        plot.geometry_type === 'Polygon' &&
        Array.isArray(plot.polygon_coords) &&
        plot.polygon_coords.length >= 3
      ) {
        polys.push({ plot, coords: plot.polygon_coords });
        fitCoords.push(...plot.polygon_coords);
      } else {
        const coords = parseCoordinates(plot.coordinates);
        if (coords) {
          pts.push({ plot, coords });
          fitCoords.push(coords);
        }
      }
    }

    return { pointPlots: pts, polygonPlots: polys, allFitCoords: fitCoords };
  }, [plots]);

  useEffect(() => {
    if (
      isDigitizing ||
      !mapRef.current ||
      allFitCoords.length === 0 ||
      prevPlotCountRef.current === plots.length
    ) {
      return;
    }

    prevPlotCountRef.current = plots.length;

    if (allFitCoords.length === 1) {
      const { latitude, longitude } = allFitCoords[0];
      mapRef.current.animateToRegion(
        {
          latitude,
          longitude,
          latitudeDelta: 0.015,
          longitudeDelta: 0.015,
        },
        400
      );
      return;
    }

    mapRef.current.fitToCoordinates(allFitCoords, {
      edgePadding: { top: 80, right: 50, bottom: 180, left: 50 },
      animated: true,
    });
  }, [allFitCoords, isDigitizing, plots.length]);

  useEffect(() => {
    if (!focusTrigger || !focusedPlot || !mapRef.current) {
      return;
    }

    if (
      focusedPlot.geometry_type === 'Polygon' &&
      Array.isArray(focusedPlot.polygon_coords) &&
      focusedPlot.polygon_coords.length >= 3
    ) {
      mapRef.current.fitToCoordinates(focusedPlot.polygon_coords, {
        edgePadding: { top: 80, right: 80, bottom: 140, left: 80 },
        animated: true,
      });
      return;
    }

    const coords = parseCoordinates(focusedPlot.coordinates);
    if (coords) {
      mapRef.current.animateToRegion(
        {
          latitude: coords.latitude,
          longitude: coords.longitude,
          latitudeDelta: 0.004,
          longitudeDelta: 0.004,
        },
        500
      );
    }
  }, [focusedPlot, focusTrigger]);

  const handleMapPress = (event: MapPressEvent) => {
    if (!isDigitizing || !onDigitizeClick) {
      return;
    }
    const { latitude, longitude } = event.nativeEvent.coordinate;
    onDigitizeClick({ latitude, longitude });
  };

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={DEFAULT_REGION}
        showsUserLocation
        showsMyLocationButton
        onPress={handleMapPress}
      >
        {pointPlots.map(({ plot, coords }) => (
          <Marker
            key={plot.id}
            coordinate={coords}
            title={isDigitizing ? undefined : plot.kode_plot}
            description={isDigitizing ? undefined : plot.nama_lokasi}
            pinColor={getStatusColor(plot.status)}
            onPress={() => {
              if (!isDigitizing) {
                onSelectPlot(plot);
              }
            }}
          />
        ))}

        {polygonPlots.map(({ plot, coords }) => {
          const color = getStatusColor(plot.status);
          return (
            <Polygon
              key={plot.id}
              coordinates={coords}
              strokeColor={color}
              fillColor={`${color}40`}
              strokeWidth={2.5}
              tappable={!isDigitizing}
              onPress={() => {
                if (!isDigitizing) {
                  onSelectPlot(plot);
                }
              }}
            />
          );
        })}

        {isDigitizing && digitizeMode === 'Point' && draftPoint && (
          <Marker coordinate={draftPoint} pinColor="#1E5631" />
        )}

        {isDigitizing &&
          digitizeMode === 'Polygon' &&
          draftPolygon.length === 2 && (
            <Polyline
              coordinates={draftPolygon}
              strokeColor="#1E5631"
              strokeWidth={2.5}
            />
          )}

        {isDigitizing &&
          digitizeMode === 'Polygon' &&
          draftPolygon.length >= 3 && (
            <Polygon
              coordinates={draftPolygon}
              strokeColor="#1E5631"
              fillColor="rgba(30, 86, 49, 0.25)"
              strokeWidth={2.5}
            />
          )}

        {isDigitizing &&
          digitizeMode === 'Polygon' &&
          draftPolygon.map((vertex, idx) => (
            <Marker
              key={`draft-v-${idx}`}
              coordinate={vertex}
              anchor={{ x: 0.5, y: 0.5 }}
              pinColor="#1E5631"
            />
          ))}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  map: {
    flex: 1,
  },
});

import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, {
  Marker,
  Polygon,
  Polyline,
  type MapPressEvent,
  type Region,
} from 'react-native-maps';

import type { CoordPoint, GeometryType } from '@/types/plot';
import { getPolygonCentroid } from '@/utils/crossPlatform';

export interface PlotPickerMapProps {
  geometryType: GeometryType;
  pointCoord: CoordPoint | null;
  polygonCoords: CoordPoint[];
  onPointChange: (coord: CoordPoint) => void;
  onAddPolygonVertex: (coord: CoordPoint) => void;
}

const DEFAULT_REGION: Region = {
  latitude: -7.7956,
  longitude: 110.3695,
  latitudeDelta: 0.04,
  longitudeDelta: 0.04,
};

export default function PlotPickerMap({
  geometryType,
  pointCoord,
  polygonCoords,
  onPointChange,
  onAddPolygonVertex,
}: PlotPickerMapProps) {
  const mapRef = useRef<MapView | null>(null);
  const hasCenteredInitial = useRef(false);

  useEffect(() => {
    if (hasCenteredInitial.current || !mapRef.current) {
      return;
    }

    if (geometryType === 'Polygon' && polygonCoords.length > 0) {
      hasCenteredInitial.current = true;
      if (polygonCoords.length >= 2) {
        mapRef.current.fitToCoordinates(polygonCoords, {
          edgePadding: { top: 40, right: 40, bottom: 40, left: 40 },
          animated: true,
        });
      } else {
        const centroid = getPolygonCentroid(polygonCoords);
        if (centroid) {
          mapRef.current.animateToRegion(
            {
              ...centroid,
              latitudeDelta: 0.015,
              longitudeDelta: 0.015,
            },
            350
          );
        }
      }
      return;
    }

    if (geometryType === 'Point' && pointCoord) {
      hasCenteredInitial.current = true;
      mapRef.current.animateToRegion(
        {
          ...pointCoord,
          latitudeDelta: 0.015,
          longitudeDelta: 0.015,
        },
        350
      );
    }
  }, [geometryType, pointCoord, polygonCoords]);

  const handlePress = (event: MapPressEvent) => {
    const { latitude, longitude } = event.nativeEvent.coordinate;
    const coord: CoordPoint = { latitude, longitude };

    if (geometryType === 'Point') {
      onPointChange(coord);
    } else {
      onAddPolygonVertex(coord);
    }
  };

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={DEFAULT_REGION}
        onPress={handlePress}
        showsUserLocation
      >
        {geometryType === 'Point' && pointCoord && (
          <Marker coordinate={pointCoord} pinColor="#1E5631" />
        )}

        {geometryType === 'Polygon' && polygonCoords.length === 2 && (
          <Polyline
            coordinates={polygonCoords}
            strokeColor="#1E5631"
            strokeWidth={2.5}
          />
        )}

        {geometryType === 'Polygon' && polygonCoords.length >= 3 && (
          <Polygon
            coordinates={polygonCoords}
            strokeColor="#1E5631"
            fillColor="rgba(30, 86, 49, 0.25)"
            strokeWidth={2.5}
          />
        )}

        {geometryType === 'Polygon' &&
          polygonCoords.map((vertex, index) => (
            <Marker
              key={`vertex-${index}`}
              coordinate={vertex}
              anchor={{ x: 0.5, y: 0.5 }}
              pinColor="#1E5631"
              title={`Titik ${index + 1}`}
            />
          ))}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
    borderRadius: 12,
  },
  map: {
    flex: 1,
  },
});

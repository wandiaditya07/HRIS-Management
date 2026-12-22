// src/components/MapView/MapViewComponent.native.tsx
import React from 'react';
import { StyleSheet } from 'react-native';
import MapView, { Marker, Region } from 'react-native-maps';

// Definisikan tipe data untuk props komponen kita
interface MapViewComponentProps {
  initialRegion: Region;
  userLocation?: { latitude: number; longitude: number };
  officeLocation: { latitude: number; longitude: number; radiusMeters?: number };
}

const MapViewComponent: React.FC<MapViewComponentProps> = ({
  initialRegion,
  userLocation,
  officeLocation,
}) => {
  return (
    <MapView style={styles.map} region={initialRegion}>
      {/* Penanda Lokasi Kantor */}
      <Marker
        coordinate={officeLocation}
        title="Kantor MyHRIS"
        description="Lokasi kantor Anda"
        pinColor="#6F442C"
      />
      {/* Penanda Lokasi Pengguna Saat Ini */}
      {userLocation && (
        <Marker
          coordinate={userLocation}
          title="Lokasi Anda"
          pinColor="#3D7A5A"
        />
      )}
    </MapView>
  );
};

const styles = StyleSheet.create({
  map: {
    ...StyleSheet.absoluteFillObject, // Peta akan mengisi seluruh container
  },
});

export default MapViewComponent;

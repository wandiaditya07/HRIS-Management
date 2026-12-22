import React from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

interface MapViewComponentProps {
  initialRegion: { latitude: number; longitude: number };
  userLocation?: { latitude: number; longitude: number };
  officeLocation: { latitude: number; longitude: number; radiusMeters?: number };
}

// Inline SVG divIcons (avoids broken Metro/Webpack PNG asset objects like "[object Object]")
const officeIcon = L.divIcon({
  className: '',
  html: `<div style="display:flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:50%;background:#6F442C;border:3px solid #FFFDF9;box-shadow:0 3px 10px rgba(44,26,18,0.35);color:#FFFFFF;font-size:15px;font-weight:800;">🏢</div>`,
  iconSize: [34, 34],
  iconAnchor: [17, 17],
  popupAnchor: [0, -17],
});

const userIcon = L.divIcon({
  className: '',
  html: `<div style="width:20px;height:20px;border-radius:50%;background:#3D7A5A;border:3px solid #FFFDF9;box-shadow:0 0 0 6px rgba(61,122,90,0.28),0 2px 6px rgba(44,26,18,0.3);"></div>`,
  iconSize: [20, 20],
  iconAnchor: [10, 10],
  popupAnchor: [0, -12],
});

const MapViewComponent: React.FC<MapViewComponentProps> = ({
  initialRegion,
  userLocation,
  officeLocation,
}) => {
  const userPosition: [number, number] | undefined =
    userLocation && userLocation.latitude !== 0
      ? [userLocation.latitude, userLocation.longitude]
      : undefined;

  const officePosition: [number, number] = [officeLocation.latitude, officeLocation.longitude];
  const centerPosition: [number, number] = userPosition || [initialRegion.latitude, initialRegion.longitude] || officePosition;
  const radius = officeLocation.radiusMeters || 100;

  const AnyMapContainer = MapContainer as React.ComponentType<any>;
  const AnyTileLayer = TileLayer as React.ComponentType<any>;
  const AnyMarker = Marker as React.ComponentType<any>;
  const AnyCircle = Circle as React.ComponentType<any>;

  return (
    <div style={{ height: '100%', width: '100%', minHeight: 260 }}>
      <AnyMapContainer center={centerPosition} zoom={15} style={{ height: '100%', width: '100%' }}>
        <AnyTileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; OpenStreetMap'
        />

        <AnyCircle
          center={officePosition}
          radius={radius}
          pathOptions={{ color: '#6F442C', fillColor: '#B06A3E', fillOpacity: 0.18, weight: 2 }}
        />

        <AnyMarker position={officePosition} icon={officeIcon}>
          <Popup>Kantor MyHRIS (Radius {radius} m)</Popup>
        </AnyMarker>

        {userPosition && (
          <AnyMarker position={userPosition} icon={userIcon}>
            <Popup>Lokasi Anda Saat Ini</Popup>
          </AnyMarker>
        )}
      </AnyMapContainer>
    </div>
  );
};

export default MapViewComponent;

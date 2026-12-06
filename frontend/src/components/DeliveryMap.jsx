import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Bike, Clock, MapPin, Navigation, Store } from 'lucide-react';

function calculateKmDistance(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return (2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1);
}

export default function DeliveryMap({
  trackingMap,
  orderStatus,
  estimatedDeliveryText,
  shippingAddress,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const riderMarkerRef = useRef(null);
  const [pulseStep, setPulseStep] = useState(0);

  useEffect(() => {
    if (orderStatus !== 'OUT_FOR_DELIVERY') return undefined;
    const timer = setInterval(() => {
      setPulseStep((prev) => (prev + 1) % 6);
    }, 3500);
    return () => clearInterval(timer);
  }, [orderStatus]);

  const liveRiderCoords = useMemo(() => {
    if (!trackingMap?.kitchen || !trackingMap?.destination || !trackingMap?.rider) {
      return null;
    }
    const baseLat = Number(trackingMap.rider.lat);
    const baseLng = Number(trackingMap.rider.lng);
    if (orderStatus !== 'OUT_FOR_DELIVERY') {
      return [baseLat, baseLng];
    }
    // Gentle real-time forward nudge along rider -> destination vector
    const nudge = (pulseStep * 0.03);
    const lat = baseLat + (Number(trackingMap.destination.lat) - baseLat) * nudge;
    const lng = baseLng + (Number(trackingMap.destination.lng) - baseLng) * nudge;
    return [Number(lat.toFixed(5)), Number(lng.toFixed(5))];
  }, [trackingMap, orderStatus, pulseStep]);

  const distanceRemaining = useMemo(() => {
    if (!liveRiderCoords || !trackingMap?.destination) return null;
    return calculateKmDistance(
      liveRiderCoords[0],
      liveRiderCoords[1],
      Number(trackingMap.destination.lat),
      Number(trackingMap.destination.lng)
    );
  }, [liveRiderCoords, trackingMap]);

  useEffect(() => {
    if (!containerRef.current || !trackingMap?.kitchen || !trackingMap?.destination || !trackingMap?.rider) {
      return undefined;
    }

    const kitchenCoords = [Number(trackingMap.kitchen.lat), Number(trackingMap.kitchen.lng)];
    const destCoords = [Number(trackingMap.destination.lat), Number(trackingMap.destination.lng)];
    const riderCoords = [Number(trackingMap.rider.lat), Number(trackingMap.rider.lng)];

    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const map = L.map(containerRef.current, {
      zoomControl: true,
      scrollWheelZoom: false,
    });
    mapRef.current = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 18,
    }).addTo(map);

    const kitchenIcon = L.divIcon({
      className: 'mk-map-pin-wrapper',
      html: '<div class="mk-map-pin mk-map-pin-kitchen">KITCHEN</div>',
      iconSize: [74, 28],
      iconAnchor: [37, 14],
    });

    const destIcon = L.divIcon({
      className: 'mk-map-pin-wrapper',
      html: '<div class="mk-map-pin mk-map-pin-dest">DROP</div>',
      iconSize: [58, 28],
      iconAnchor: [29, 14],
    });

    const riderIcon = L.divIcon({
      className: 'mk-map-pin-wrapper',
      html: '<div class="mk-map-pin mk-map-pin-rider">RIDER</div>',
      iconSize: [64, 30],
      iconAnchor: [32, 15],
    });

    L.marker(kitchenCoords, { icon: kitchenIcon })
      .addTo(map)
      .bindPopup(`<strong>${trackingMap.kitchen.name}</strong>`);

    L.marker(destCoords, { icon: destIcon })
      .addTo(map)
      .bindPopup(`<strong>Delivery Drop</strong><br/>${shippingAddress || trackingMap.destination.label}`);

    riderMarkerRef.current = L.marker(riderCoords, { icon: riderIcon })
      .addTo(map)
      .bindPopup(`<strong>${trackingMap.rider.name}</strong><br/>${trackingMap.rider.vehicle}`);

    // Covered path
    L.polyline([kitchenCoords, riderCoords], {
      color: '#1F8E4D',
      weight: 4,
      opacity: 0.9,
    }).addTo(map);

    // Remaining path
    L.polyline([riderCoords, destCoords], {
      color: '#E85021',
      weight: 4,
      dashArray: '8, 8',
      opacity: 0.92,
    }).addTo(map);

    const bounds = L.latLngBounds([kitchenCoords, riderCoords, destCoords]);
    map.fitBounds(bounds, { padding: [42, 42] });

    return () => {
      riderMarkerRef.current = null;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [trackingMap, shippingAddress]);

  useEffect(() => {
    if (riderMarkerRef.current && liveRiderCoords) {
      riderMarkerRef.current.setLatLng(liveRiderCoords);
    }
  }, [liveRiderCoords]);

  if (!trackingMap) return null;

  return (
    <div className="delivery-map-card card">
      <div className="delivery-map-header">
        <div className="delivery-map-live-title">
          <span className="live-dot-pulse" aria-hidden="true" />
          <div>
            <strong>
              {orderStatus === 'DELIVERED'
                ? 'Order Delivered'
                : orderStatus === 'OUT_FOR_DELIVERY'
                  ? 'Rider En Route Live GPS'
                  : 'Dispatch Route Preview'}
            </strong>
            <div className="muted" style={{ fontSize: '0.8rem' }}>
              {trackingMap.rider.progressPct}% route completed
              {distanceRemaining ? ` · ${distanceRemaining} km away` : ''}
            </div>
          </div>
        </div>

        <span className="map-eta-pill">
          <Clock size={14} />
          Est. {estimatedDeliveryText || '20-28 mins'}
        </span>
      </div>

      <div className="delivery-map-canvas" ref={containerRef} aria-label="Live delivery route map" />

      <div className="delivery-map-footer">
        <div className="map-telemetry-box">
          <div className="map-telemetry-icon rider">
            <Bike size={18} />
          </div>
          <div>
            <div className="map-telemetry-label">Delivery Partner</div>
            <strong>{trackingMap.rider.name}</strong>
            <div className="muted" style={{ fontSize: '0.78rem' }}>{trackingMap.rider.vehicle}</div>
          </div>
        </div>

        <div className="map-telemetry-box">
          <div className="map-telemetry-icon kitchen">
            <Store size={18} />
          </div>
          <div>
            <div className="map-telemetry-label">Kitchen Dispatch</div>
            <strong>{trackingMap.kitchen.name}</strong>
            <div className="muted" style={{ fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: 4 }}>
              <MapPin size={12} /> {shippingAddress || trackingMap.destination.label}
            </div>
          </div>
        </div>

        <a
          href={`https://www.google.com/maps/dir/?api=1&origin=${trackingMap.kitchen.lat},${trackingMap.kitchen.lng}&destination=${trackingMap.destination.lat},${trackingMap.destination.lng}`}
          target="_blank"
          rel="noreferrer"
          className="btn btn-dark btn-sm map-gmaps-btn"
        >
          <Navigation size={14} /> Open Route
        </a>
      </div>
    </div>
  );
}

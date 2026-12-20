"use client";

import "leaflet/dist/leaflet.css";

import type { LeafletMouseEvent, Map as LeafletMap, Marker as LeafletMarker } from "leaflet";
import { useEffect, useRef } from "react";

const MATI_CENTER: [number, number] = [6.9536, 126.2167];

interface ReportLocationMapProps {
  latitude: string;
  longitude: string;
  onChange: (latitude: number, longitude: number) => void;
  /** Tailwind sizing classes; defaults to the compact form height. */
  className?: string;
}

/**
 * Leaflet picker for the report form: tap the map or drag the pin to set the
 * exact coordinates. Mirrors the admin rescue map's tiles and pin styling.
 */
export function ReportLocationMap({
  latitude,
  longitude,
  onChange,
  className = "h-[230px]",
}: ReportLocationMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markerRef = useRef<LeafletMarker | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const hasPoint =
    latitude.trim() !== "" &&
    longitude.trim() !== "" &&
    Number.isFinite(Number(latitude)) &&
    Number.isFinite(Number(longitude));

  useEffect(() => {
    let disposed = false;
    let map: LeafletMap | null = null;

    void import("leaflet").then((L) => {
      if (disposed || !containerRef.current) return;

      const start: [number, number] = hasPoint
        ? [Number(latitude), Number(longitude)]
        : MATI_CENTER;

      map = L.map(containerRef.current, {
        center: start,
        zoom: hasPoint ? 16 : 13,
        maxZoom: 19,
        zoomControl: false,
        scrollWheelZoom: true,
        attributionControl: true,
      });
      mapRef.current = map;

      L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
        {
          maxZoom: 19,
          attribution:
            'Tiles &copy; <a href="https://www.esri.com/">Esri</a> &mdash; Esri, HERE, Garmin, OpenStreetMap contributors',
        },
      ).addTo(map);

      L.control.zoom({ position: "bottomright" }).addTo(map);
      L.control.scale({ position: "topright", imperial: false }).addTo(map);

      const icon = L.divIcon({
        className: "",
        html: '<span style="display:block;width:18px;height:18px;border-radius:9999px;background:#1F7A4D;border:3px solid #fff;box-shadow:0 0 0 4px rgba(31,122,77,0.25),0 4px 10px rgba(6,32,20,0.35)"></span>',
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });

      const marker = L.marker(start, { icon, draggable: true, alt: "Report location" }).addTo(map);
      markerRef.current = marker;

      marker.on("dragend", () => {
        const point = marker.getLatLng();
        onChangeRef.current(point.lat, point.lng);
      });

      map.on("click", (event: LeafletMouseEvent) => {
        marker.setLatLng(event.latlng);
        onChangeRef.current(event.latlng.lat, event.latlng.lng);
      });

      requestAnimationFrame(() => map?.invalidateSize());
    });

    return () => {
      disposed = true;
      map?.remove();
      map = null;
      mapRef.current = null;
      markerRef.current = null;
    };
    // Initialize once; external coordinate updates are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker || !hasPoint) return;

    const target: [number, number] = [Number(latitude), Number(longitude)];
    const current = marker.getLatLng();
    if (
      Math.abs(current.lat - target[0]) < 1e-7 &&
      Math.abs(current.lng - target[1]) < 1e-7
    ) {
      return;
    }

    marker.setLatLng(target);
    map.panTo(target);
  }, [latitude, longitude, hasPoint]);

  return (
    <div
      ref={containerRef}
      role="application"
      aria-label="Map for pinning the report location"
      className={`report-map relative isolate z-0 w-full rounded-xl bg-[#eef6ef] ${className}`}
    />
  );
}

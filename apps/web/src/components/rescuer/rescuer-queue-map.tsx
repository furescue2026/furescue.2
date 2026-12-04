"use client";

import "leaflet/dist/leaflet.css";

import type { Map as LeafletMap } from "leaflet";
import { useEffect, useRef } from "react";

interface RescuerQueueMapProps {
  latitude: number;
  longitude: number;
  label: string;
}

/**
 * Small read-only Leaflet preview used on the rescuer queue cards. Panning and
 * scroll zoom are disabled so the page keeps its scroll, while a pulsing pin
 * marks the exact report location.
 */
export function RescuerQueueMap({
  latitude,
  longitude,
  label,
}: RescuerQueueMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let disposed = false;
    let map: LeafletMap | null = null;

    void import("leaflet").then((L) => {
      if (disposed || !containerRef.current) return;

      map = L.map(containerRef.current, {
        center: [latitude, longitude],
        zoom: 16,
        maxZoom: 19,
        zoomControl: false,
        scrollWheelZoom: false,
        dragging: false,
        doubleClickZoom: false,
        boxZoom: false,
        keyboard: false,
        touchZoom: false,
        attributionControl: true,
      });

      L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
        {
          maxZoom: 19,
          attribution:
            'Tiles &copy; <a href="https://www.esri.com/">Esri</a> &mdash; Esri, HERE, Garmin, OpenStreetMap contributors',
        },
      ).addTo(map);

      const icon = L.divIcon({
        className: "",
        html: '<span style="position:relative;display:block;width:18px;height:18px;border-radius:9999px;background:#1F7A4D;border:3px solid #fff;box-shadow:0 0 0 5px rgba(31,122,77,0.22),0 4px 10px rgba(6,32,20,0.35)"></span>',
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });

      L.marker([latitude, longitude], { icon, alt: label }).addTo(map);

      requestAnimationFrame(() => map?.invalidateSize());
    });

    return () => {
      disposed = true;
      map?.remove();
      map = null;
    };
  }, [latitude, longitude, label]);

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label={`Map showing ${label}`}
      className="report-map relative isolate z-0 h-full w-full bg-[#eef6ef]"
    />
  );
}

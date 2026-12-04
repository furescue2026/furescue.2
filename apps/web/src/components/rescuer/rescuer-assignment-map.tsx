"use client";

import "leaflet/dist/leaflet.css";

import type { LayerGroup, Map as LeafletMap } from "leaflet";
import { useEffect, useRef, useState } from "react";

const TILE_URL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}";
const TILE_ATTRIBUTION =
  'Tiles &copy; <a href="https://www.esri.com/">Esri</a> &mdash; Esri, HERE, Garmin, OpenStreetMap contributors';

interface RescuerAssignmentMapProps {
  reportLatitude: number;
  reportLongitude: number;
  reportLabel: string;
  userLatitude: number | null;
  userLongitude: number | null;
}

/**
 * Full-size Leaflet map for the assignment overlay. It pins the report and,
 * once the rescuer shares their location, draws the line and fits both points
 * so the distance is obvious before heading out.
 */
export function RescuerAssignmentMap({
  reportLatitude,
  reportLongitude,
  reportLabel,
  userLatitude,
  userLongitude,
}: RescuerAssignmentMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const leafletRef = useRef<typeof import("leaflet") | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let disposed = false;
    let frame = 0;

    void import("leaflet").then((L) => {
      if (disposed || !containerRef.current) return;

      const map = L.map(containerRef.current, {
        center: [reportLatitude, reportLongitude],
        zoom: 14,
        maxZoom: 19,
        zoomControl: true,
        attributionControl: true,
      });

      L.tileLayer(TILE_URL, {
        maxZoom: 19,
        attribution: TILE_ATTRIBUTION,
      }).addTo(map);

      mapRef.current = map;
      leafletRef.current = L;
      frame = requestAnimationFrame(() => {
        if (!disposed) map.invalidateSize();
      });
      setReady(true);
    });

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      mapRef.current?.remove();
      mapRef.current = null;
      leafletRef.current = null;
    };
  }, [reportLatitude, reportLongitude]);

  useEffect(() => {
    const map = mapRef.current;
    const L = leafletRef.current;
    if (!ready || !map || !L) return;

    const reportIcon = L.divIcon({
      className: "",
      html: '<span style="position:relative;display:block;width:20px;height:20px;border-radius:9999px;background:#B4462F;border:3px solid #fff;box-shadow:0 0 0 6px rgba(180,70,47,0.22),0 4px 10px rgba(6,32,20,0.35)"></span>',
      iconSize: [20, 20],
      iconAnchor: [10, 10],
    });

    const userIcon = L.divIcon({
      className: "",
      html: '<span style="position:relative;display:block;width:18px;height:18px;border-radius:9999px;background:#1F7A4D;border:3px solid #fff;box-shadow:0 0 0 5px rgba(31,122,77,0.22),0 4px 10px rgba(6,32,20,0.35)"></span>',
      iconSize: [18, 18],
      iconAnchor: [9, 9],
    });

    const group: LayerGroup = L.layerGroup().addTo(map);

    L.marker([reportLatitude, reportLongitude], {
      icon: reportIcon,
      alt: reportLabel,
    })
      .bindTooltip(reportLabel, {
        permanent: true,
        direction: "top",
        offset: [0, -12],
        opacity: 1,
        className: "rescue-map-tooltip",
      })
      .addTo(group);

    if (userLatitude != null && userLongitude != null) {
      L.marker([userLatitude, userLongitude], {
        icon: userIcon,
        alt: "Your current location",
      })
        .bindTooltip("Your location", {
          permanent: true,
          direction: "top",
          offset: [0, -12],
          opacity: 1,
          className: "user-location-label",
        })
        .addTo(group);

      L.polyline(
        [
          [reportLatitude, reportLongitude],
          [userLatitude, userLongitude],
        ],
        {
          color: "#1F7A4D",
          weight: 2.5,
          opacity: 0.8,
          dashArray: "6 8",
        },
      ).addTo(group);

      map.fitBounds(
        L.latLngBounds([
          [reportLatitude, reportLongitude],
          [userLatitude, userLongitude],
        ]),
        { padding: [56, 56], maxZoom: 16 },
      );
    } else {
      map.setView([reportLatitude, reportLongitude], 15);
    }

    return () => {
      if (mapRef.current === map) group.remove();
    };
  }, [
    ready,
    reportLatitude,
    reportLongitude,
    reportLabel,
    userLatitude,
    userLongitude,
  ]);

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label={`Map showing ${reportLabel}`}
      className="report-map relative isolate z-0 h-full w-full bg-[#eef6ef]"
    />
  );
}

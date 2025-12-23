import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "./MapView.css";
import { DatedActivity } from "../Itinerary/ItineraryPanel";
import TileManager from "./TileManager";
import axios from "axios";
import type {
  FeatureCollection,
  Feature,
  Polygon,
  LineString,
  GeoJsonProperties,
} from "geojson";
import { weatherDescriptionColors } from "./WeatherColorCode";

mapboxgl.accessToken = import.meta.env.VITE_MAPBOX_TOKEN;

const WEATHER_LAYER_ID = "weather-voronoi";
const REDLINING_LAYER_ID = "redlining-layer";
const ROUTE_LAYER_ID = "route-layer";



type HighlightMode = "none" | "weather" | "redlining";

type Props = {
  markers: DatedActivity[];
  lat: number;
  lng: number;
  highlightMode: HighlightMode;
  onAddPin?: (lat: number, lng: number) => void;
  focusPin?: { lat: number; lng: number };
  routeData?: any; // ADDED PROP
};


export default function MapView({ markers, lat, lng, highlightMode, onAddPin, routeData, focusPin }: Props) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const [mapInstance, setMapInstance] = useState<mapboxgl.Map | null>(null);
  const markerRefs = useRef<mapboxgl.Marker[]>([]);

  // ADDED STATE AND COUNTY BOUNDARY STATE
  const [selectedMarker, setSelectedMarker] = useState<DatedActivity | null>(null); // tracks the pin user clicked on
  const [stateBoundary, setStateBoundary] = useState<any>(null); // tracks the state boundary of the selected marker
  const [countyBoundary, setCountyBoundary] = useState<any>(null); // tracks the county boundary of the selected marker
  const [boundariesVisible, setBoundariesVisible] = useState<boolean>(false); // tracks whether boundaries are visible
  // Remove local routeData state


  // Initialize map instance
  useEffect(() => {
    if (!mapContainer.current) return;

    const map = new mapboxgl.Map({
      container: mapContainer.current,
      // Keep existing style per request; patch problematic filters at runtime
      style: "mapbox://styles/mapbox/streets-v11",
      center: [lng, lat],
      zoom: 12,
    });

    // After the style loads, patch filters that assume numeric 'layer' property
    const patchFilters = () => {
      try {
        const style = map.getStyle();
        const layers = (style?.layers ?? []) as Array<{ id: string; filter?: any }>;

        const wrapNumberGetLayer = (expr: any): { out: any; changed: boolean } => {
          let changed = false;
          const visit = (node: any): any => {
            if (Array.isArray(node)) {
              // Transform ["number", ["get","layer"]] -> ["coalesce", ["number", ["get","layer"]], 0]
              if (
                node.length >= 2 &&
                node[0] === "number" &&
                Array.isArray(node[1]) &&
                node[1][0] === "get" &&
                node[1][1] === "layer"
              ) {
                changed = true;
                return ["coalesce", node.slice(0), 0];
              }
              return node.map(visit);
            }
            return node;
          };
          const out = visit(expr);
          return { out, changed };
        };

        layers.forEach((layer) => {
          if (!layer.filter) return;
          const { out, changed } = wrapNumberGetLayer(layer.filter);
          if (changed) {
            map.setFilter(layer.id, out as any);
          }
        });
      } catch (e) {
        console.error("Failed to patch map style filters", e);
      }
    };

    map.on("load", patchFilters);
    map.on("styledata", patchFilters);

    setMapInstance(map);

    return () => {
      map.remove();
    };
  }, []);

  // Add double-click event listener for dropping pins
  useEffect(() => {
    if (!mapInstance || !onAddPin) return;

    const handleDoubleClick = (e: mapboxgl.MapMouseEvent) => {
      const { lng, lat } = e.lngLat;
      onAddPin(lat, lng);
    };

    mapInstance.on('dblclick', handleDoubleClick);

    return () => {
      mapInstance.off('dblclick', handleDoubleClick);
    };
  }, [mapInstance, onAddPin]);

  // Render markers
  useEffect(() => {
    if (!mapInstance) return;

    markerRefs.current.forEach((marker) => marker.remove());
    markerRefs.current = [];

    markers.forEach((markerData) => {
      const marker = new mapboxgl.Marker()
        .setLngLat([markerData.lng, markerData.lat])
        .setPopup(new mapboxgl.Popup().setText(markerData.name ?? ""))
        .addTo(mapInstance);

      markerRefs.current.push(marker);
    });
  }, [markers, mapInstance]);

  // Fly to a specific pin when requested
  useEffect(() => {
    if (!mapInstance || !focusPin) return;
    try {
      mapInstance.flyTo({ center: [focusPin.lng, focusPin.lat], zoom: 13 });
    } catch (e) {
      console.error("Failed to fly to pin", e);
    }
  }, [focusPin, mapInstance]);

  // ADDED MARKER CLICK HANDLER
  useEffect(() => { // adds a click event listener to each map marker. When a marker is clicked, it sets the selectedMarker state, storing the data of the clicked marker
    if (!mapInstance) return;

    // Add click handlers to markers
    markerRefs.current.forEach((marker, index) => {
      const el = marker.getElement();
      
      // Add click handler without removing our existing functionality
      el.addEventListener('click', () => {
        if (index < markers.length) {
          setSelectedMarker(markers[index]);
        }
      });
    });
  }, [markers, mapInstance]);

  // Render route as polyline
useEffect(() => {
  if (!mapInstance) return;
  
  const ROUTE_SOURCE_ID = 'route-source';
  
  // Remove existing route if present
  if (mapInstance.getLayer(ROUTE_LAYER_ID)) {
    mapInstance.removeLayer(ROUTE_LAYER_ID);
  }
  if (mapInstance.getSource(ROUTE_SOURCE_ID)) {
    mapInstance.removeSource(ROUTE_SOURCE_ID);
  }
  
  // Only add new route if routeData exists
  if (!routeData) {
    console.log("No route data, skipping route display");
    return;
  }
  
  console.log('MapView routeData:', routeData);
  
  // Add new route
  mapInstance.addSource(ROUTE_SOURCE_ID, {
    type: 'geojson',
    data: {
      type: 'Feature',
      properties: {},
      geometry: routeData
    }
  });
  
  mapInstance.addLayer({
    id: ROUTE_LAYER_ID,
    type: 'line',
    source: ROUTE_SOURCE_ID,
    paint: {
      'line-color': '#3b82f6',
      'line-width': 4,
      'line-opacity': 0.8
    }
  });
  
  // Fit map to route bounds
  const coordinates = routeData.coordinates as [number, number][];
  if (Array.isArray(coordinates) && coordinates.length > 0) {
    const bounds = coordinates.reduce(
      (bounds, coord) => bounds.extend(coord as [number, number]),
      new mapboxgl.LngLatBounds(coordinates[0], coordinates[0])
    );
    mapInstance.fitBounds(bounds, { padding: 50 });
  }
}, [mapInstance, routeData]);

    // Fetch and render weather polygons
    const fetchAndRenderWeatherPolygons = async (display: boolean = true) => {
      if (!mapInstance) return;

      try {
        const weatherRes = await axios.post(
          "http://localhost:3001/upload-weather-csv"
        );

        if (weatherRes.status !== 200) {
          throw new Error("Failed to fetch weather polygons.");
        }
        if (!display) {
          return;
        }
        // const polygons = weatherRes.data;
        const polygons = weatherRes.data as {
    id: string;
    name: string;
    latitude: number;
    longitude: number;
    description?: string;
    polygon?: { x: number; y: number }[];
  }[];const geoJson = convertToGeoJSON(polygons);

      if (!mapInstance.getSource("weather")) {
        mapInstance.addSource("weather", {
          type: "geojson",
          data: geoJson,
        });

        mapInstance.addLayer({
          id: WEATHER_LAYER_ID,
          type: "fill",
          source: "weather",
          paint: {
            "fill-color": [
              "match",
              ["get", "weatherDescription"],
              ...Object.entries(weatherDescriptionColors).flat(),
              "#d1d5db",
            ],
            "fill-opacity": 0.4,
            "fill-outline-color": "#000000",
          },
        });
      } else {
        const source = mapInstance.getSource(
          "weather"
        ) as mapboxgl.GeoJSONSource;
        source.setData(geoJson);
      }
    } catch (err) {
      console.error("Error updating weather overlay:", err);
    }
  };
  const fetchAndRenderRedliningPolygons = async (display: boolean = true) => {
    if (!mapInstance) return;

    try {
      const redliningRes = await axios.post(
        "http://localhost:3001/highlight-redlining"
      );

      if (redliningRes.status !== 200) {
        throw new Error("Failed to fetch redlining polygons.");
      }
      if (!display) {
        return;
      }
      // const geoJson: FeatureCollection = redliningRes.data;
      const geoJson = redliningRes.data as FeatureCollection;


      if (!mapInstance.getSource("redlining")) {
        mapInstance.addSource("redlining", {
          type: "geojson",
          data: geoJson,
        });

        mapInstance.addLayer({
          id: REDLINING_LAYER_ID,
          type: "fill",
          source: "redlining",
          paint: {
            "fill-color": [
              "match",
              ["get", "holc_grade"],
              "A",
              "#5bcc04", // Green
              "B",
              "#04b8cc", // Blue
              "C",
              "#e9ed0e", // Yellow
              "D",
              "#d11d1d", // Red
              "H",
              "#000000", // Black
              "#ccc", // Default gray
            ],
            "fill-opacity": 0.2,
          },
        });
      } else {
        const source = mapInstance.getSource(
          "redlining"
        ) as mapboxgl.GeoJSONSource;
        source.setData(geoJson);
      }
    } catch (err) {
      console.error("Error updating redlining overlay:", err);
    }
  };

  useEffect(() => {
    if (!mapInstance) return;

    const removeLayerAndSource = (layerId: string, sourceId: string) => {
      if (mapInstance.getLayer(layerId)) {
        mapInstance.removeLayer(layerId);
      }
      if (mapInstance.getSource(sourceId)) {
        mapInstance.removeSource(sourceId);
      }
    };

    if (highlightMode === "none") {
      removeLayerAndSource(WEATHER_LAYER_ID, "weather");
      removeLayerAndSource(REDLINING_LAYER_ID, "redlining");
      return;
    }

    if (highlightMode === "weather") {
      fetchAndRenderWeatherPolygons();
      removeLayerAndSource(REDLINING_LAYER_ID, "redlining");
    }

    if (highlightMode === "redlining") {
      fetchAndRenderRedliningPolygons();
      removeLayerAndSource(WEATHER_LAYER_ID, "weather");
    }
  }, [highlightMode, mapInstance]);

  // Handle tile updates and trigger weather overlay if needed
  const handleTilesChanged = async (tileKeys: string[]) => {
    console.log("New visible tiles:", tileKeys);

    try {
      const tileRes = await axios.post(
        "http://localhost:3001/update-visible-tiles",
        { tileKeys }
      );

      if (tileRes.status !== 200) {
        throw new Error("Failed to update tiles.");
      }
      //these should be called for search pourposes but their graphs shouldn't be displayed, maybe add a boolean to disable that
      fetchAndRenderWeatherPolygons(false);
      fetchAndRenderRedliningPolygons(false);
    } catch (err) {
      console.error("Error updating tiles or weather overlay:", err);
    }
  };
  

  // ADD BOUNDARY FETCHING EFFECT HERE
  useEffect(() => {
    if (!mapInstance || !selectedMarker) return;

    const fetchBoundaries = async () => {
      try {
        const response = await axios.get(
          `http://localhost:3001/geo/location?lat=${selectedMarker.lat}&lng=${selectedMarker.lng}`
        );
        
        setStateBoundary((response.data as any).state);
        setCountyBoundary((response.data as any).county);
      } catch (err) {
        console.error('Error fetching geo boundaries:', err);
      }
    };

    fetchBoundaries();
  }, [selectedMarker, mapInstance]);

  // ADD BOUNDARY RENDERING EFFECT HERE
  useEffect(() => {
    if (!mapInstance) return;

  // Set boundary visibility state (for UI purpose to display citation)
  setBoundariesVisible(!!(stateBoundary || countyBoundary));

    // Constants for layer IDs
    const STATE_BOUNDARY_LAYER_ID = "state-boundary-layer";
    const COUNTY_BOUNDARY_LAYER_ID = "county-boundary-layer";

    // Helper to add or update a boundary layer
    const addOrUpdateBoundary = (id: string, sourceId: string, data: any, color: string, width: number) => {
      if (!data) {
        if (mapInstance.getLayer(id)) {
          mapInstance.removeLayer(id);
        }
        if (mapInstance.getSource(sourceId)) {
          mapInstance.removeSource(sourceId);
        }
        return;
      }

      if (mapInstance.getSource(sourceId)) {
        const source = mapInstance.getSource(sourceId) as mapboxgl.GeoJSONSource;
        source.setData(data);
      } else {
        mapInstance.addSource(sourceId, {
          type: 'geojson',
          data: data
        });

        mapInstance.addLayer({
          id: id,
          type: 'line',
          source: sourceId,
          paint: {
            'line-color': color,
            'line-width': width,
            'line-opacity': 0.8
          }
        });
      }
    };

    // Add or update state boundary in blue
    addOrUpdateBoundary(
      STATE_BOUNDARY_LAYER_ID,
      'state-boundary',
      stateBoundary,
      '#0080ff', // blue
      3
    );

    // Add or update county boundary
    addOrUpdateBoundary(
      COUNTY_BOUNDARY_LAYER_ID,
      'county-boundary',
      countyBoundary,
      '#ff8000', // orange
      2
    );

  }, [mapInstance, stateBoundary, countyBoundary]);

  return (
    <div ref={mapContainer} className="map-container">
      {mapInstance && (
        <TileManager map={mapInstance} onTilesChanged={handleTilesChanged} />
      )}
      {/* Attribution for boundaries, only show if boundaries are visible */}
      {boundariesVisible && (
        <div className="boundary-attribution">
          Geographic boundary data: U.S. Census Bureau (2010), converted to GeoJSON by Eric Celeste
        </div>
      )}
    </div>
  );
}



function convertToGeoJSON(
  stations: {
    id: string;
    name: string;
    latitude: number;
    longitude: number;
    description?: string;
    polygon?: { x: number; y: number }[];
  }[]
): FeatureCollection<Polygon, GeoJsonProperties> {
  const features: Feature<Polygon, GeoJsonProperties>[] = stations
    .filter((s) => s.polygon && s.polygon.length >= 3)
    .map((station) => {
      const coords = station.polygon!.map((p) => [p.x, p.y]);
      const first = coords[0];
      const last = coords[coords.length - 1];
      if (first[0] !== last[0] || first[1] !== last[1]) {
        coords.push(first); // Ensure closed ring
      }

      return {
        type: "Feature",
        properties: {
          id: station.id,
          name: station.name,
          weatherDescription: station.description ?? "Unknown",
        },
        geometry: {
          type: "Polygon",
          coordinates: [coords],
        },
      };
    });

  return {
    type: "FeatureCollection",
    features,
  };
}

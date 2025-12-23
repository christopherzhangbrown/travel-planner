// backend/src/types/geojson.ts
import { z } from "zod";

// Basic GeoJSON schemas
export const GeoPointSchema = z.tuple([z.number(), z.number()]); // [longitude, latitude] 
export const GeoLineStringSchema = z.array(GeoPointSchema); // Array of points, (all points that form a boundary line)
export const GeoPolygonSchema = z.array(GeoLineStringSchema); // Array of LineStrings (first is outer boundary of given polygon, others are holes ie maybe seperate ring for a lake inside polygon) 
export const GeoMultiPolygonSchema = z.array(GeoPolygonSchema);  // ie in RI, mainland (polygon) and block island (polygon) thus RI is multi-polygon

export const GeoGeometrySchema = z.object({
  type: z.enum(["Point", "LineString", "Polygon", "MultiPolygon"]),
  coordinates: z.union([
    GeoPointSchema,
    GeoLineStringSchema,
    GeoPolygonSchema,
    GeoMultiPolygonSchema
  ])
});

export const GeoFeatureSchema = z.object({
  type: z.literal("Feature"),
  properties: z.record(z.any()),
  geometry: GeoGeometrySchema
});

export const GeoFeatureCollectionSchema = z.object({
  type: z.literal("FeatureCollection"),
  features: z.array(GeoFeatureSchema)
});

export type GeoFeatureCollection = z.infer<typeof GeoFeatureCollectionSchema>;
export type GeoFeature = z.infer<typeof GeoFeatureSchema>;
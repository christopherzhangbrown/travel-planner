import { Express, Request, Response } from "express";
import { activityCache } from "../globalVariables.js";
import {
  fetchActivityDataFromGoogleSheet,
  transformToLonLatMap,
} from "./activityDataFetcher.js";

/**
 * Registers an Express POST endpoint (`/upload-csv`) that fetches,
 * parses, and caches activity data.
 *
 * - Fetches activity data using the provided fetch function
 *   (defaults to Google Sheets CSV).
 * - Transforms parsed rows into a map keyed by latitude/longitude.
 * - Stores the map in the global `activityCache`.
 * - Returns a JSON response indicating success or failure.
 *
 * @param app - The Express application instance.
 * @param fetchCSV - Optional fetch function for retrieving CSV data.
 */
export function registerCSVHandler(
  app: Express,
  fetchCSV = fetchActivityDataFromGoogleSheet
) {
  app.post("/upload-csv", async (req: Request, res: Response) => {
    try {
      const parsedObjects = await fetchCSV(process.env.SPREADSHEET!);
      const map = transformToLonLatMap(parsedObjects);
      activityCache.activityMap = map;

      res.status(200).json({
        success: true,
        message: "CSV uploaded and cached successfully.",
        count: parsedObjects.length,
      });
    } catch (error) {
      // Handle error properly
      res.status(500).json({
        success: false,
        message: "Failed to upload CSV",
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });

  // Add new endpoint to fetch all activity locations for dropdown
  app.get("/activityLocations", async (req: Request, res: Response) => {
    try {
      // Fetch activity data if not already cached
      if (
        !activityCache.activityMap ||
        Object.keys(activityCache.activityMap).length === 0
      ) {
        console.log("Fetching activity data as cache is empty");
        const parsedObjects = await fetchCSV(process.env.SPREADSHEET!);
        const map = transformToLonLatMap(parsedObjects);
        activityCache.activityMap = map;
      }

      // Transform the activity map to an array of locations
      const locations = Object.values(activityCache.activityMap).map(
        (activity) => ({
          name: activity.name,
          lat: activity.lat,
          lng: activity.lng,
        })
      );

      // Ensure we have valid locations before returning
      if (!locations || locations.length === 0) {
        console.warn("No activity locations found in data");
        return res.status(200).json({
          success: true,
          data: [],
          message: "No locations found in the data source",
        });
      }

      console.log(`Returning ${locations.length} locations`);

      // Return the locations array
      res.status(200).json({
        success: true,
        data: locations,
        count: locations.length,
      });
    } catch (error) {
      console.error("Failed to fetch activity locations:", error);
      res.status(500).json({
        success: false,
        message: "Failed to fetch activity locations",
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });
}

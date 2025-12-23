import { Express, Request, Response } from "express";
import { z } from "zod";
import fetch from "node-fetch";

// Proxy request schema for validation
const ACSProxyRequestSchema = z.object({
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  variables: z.string().transform(s => s.split(',')),
  topLevelGranularity: z.enum(["all", "state", "county", "place"]),
  bottomLevelGranularity: z.enum(["all", "state", "county", "place"]),
});

// Granularity hierarchy for validation checks later
const GRANULARITY_HIERARCHY = { all: 0, state: 1, county: 2, place: 3 };

// Express endpoint, get request that will be used to fetch ACS data
export function registerACSProxyHandler(app: Express) {
  app.get("/acs-proxy", async (req: Request, res: Response) => {
    try {
      // Check the request fits our schema
      const validation = ACSProxyRequestSchema.safeParse(req.query);
      if (!validation.success) {
        return res.status(400).json({ error: "Invalid parameters", details: validation.error.errors });
      }
      // Unpack the request data
      const { latitude, longitude, variables, topLevelGranularity, bottomLevelGranularity } = validation.data;

      // Check for granularity hierarchy, i.e. can't look for place data in state data
      if (GRANULARITY_HIERARCHY[topLevelGranularity] >= GRANULARITY_HIERARCHY[bottomLevelGranularity]) {
        return res.status(400).json({
          error: "Invalid granularity hierarchy",
          message: `Top-level granularity (${topLevelGranularity}) must be higher than bottom-level granularity (${bottomLevelGranularity})`
        });
      }

      // Get geographic codes if needed
      let stateCode, countyCode, placeCode;
      if (topLevelGranularity !== "all") {
        const geocoderUrl = `https://geocoding.geo.census.gov/geocoder/geographies/coordinates?x=${longitude}&y=${latitude}&benchmark=Public_AR_Current&vintage=Current_Current&format=json`;
        const geocoderResponse = await fetch(geocoderUrl);
        // Handle when the geocoder fails
        if (!geocoderResponse.ok) {
          return res.status(400).json({ error: "Geocoding failed", message: `API error: ${geocoderResponse.status}` });
        }
        // Unpack the geocoder data and geographic codes
        const geocoderData = await geocoderResponse.json() as any;
        const geographies = geocoderData.result?.geographies;
        if (!geographies?.States?.[0] || !geographies?.Counties?.[0]) {
          return res.status(400).json({ error: "No geographic data found for coordinates" });
        }
        stateCode = geographies.States[0].GEOID.substring(0, 2);
        countyCode = geographies.Counties[0].GEOID.substring(2, 5);
        placeCode = geographies["County Subdivisions"]?.[0]?.GEOID;
      }

      // Now we can build ACS query using the variables and the granularity
      let acsUrl = `https://api.census.gov/data/2023/acs/acs5/subject?get=${variables.join(',')}`;
      // If the top level granularity is all, we can just get the bottom level granularity
      if (topLevelGranularity === "all") {
        acsUrl += `&for=${bottomLevelGranularity}:*`;
        if (bottomLevelGranularity !== "all") {
          acsUrl += "&in=state:*";
        }
        // If the bottom level granularity is not all, we now need to get the state code or county code
      } else {
        acsUrl += `&for=${bottomLevelGranularity}:*`;
        if (topLevelGranularity === "state") {
          acsUrl += `&in=state:${stateCode}`;
        } else if (topLevelGranularity === "county") {
          acsUrl += `&in=county:${countyCode}&in=state:${stateCode}`;
        } else if (topLevelGranularity === "place") {
          acsUrl += `&in=place:${placeCode}&in=state:${stateCode}`;
        }
      }

      // Now we can fetch ACS data from the census api
      const acsResponse = await fetch(acsUrl);
      if (!acsResponse.ok) {
        return res.status(500).json({ error: "ACS API request failed", message: `Status: ${acsResponse.status}` });
      }
      const acsData = await acsResponse.json() as any;
      // Return the data!
      res.status(200).json({
        success: true,
        data: acsData,
        metadata: {
          coordinates: { latitude, longitude },
          variables,
          granularity: { topLevel: topLevelGranularity, bottomLevel: bottomLevelGranularity },
          geographicCodes: topLevelGranularity !== "all" ? { stateCode, countyCode, placeCode } : undefined
        }
      });
      // Handle if the proxy request fails (i.e. ocean coords like 0,0)
    } catch (error) {
      console.error("ACS proxy error:", error);
      res.status(500).json({ 
        error: "Internal server error",
        message: error instanceof Error ? error.message : "Unknown error occurred"
      });
    }
  });
}
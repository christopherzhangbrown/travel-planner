import { Express, Request, Response } from "express";
import { z } from "zod";
import fetch from "node-fetch";
import { findClosestORI } from "./oriMapping.js";

// Define the structure of the FBI API response
interface FBIResponse {
  actuals?: {
    "Male Officers"?: { [year: string]: number };
    "Female Officers"?: { [year: string]: number };
    "Male Civilians"?: { [year: string]: number };
    "Female Civilians"?: { [year: string]: number };
  };
  rates?: {
    "Officers per 1,000 People"?: { [year: string]: number };
  };
}

// State code mapping for FBI API
const STATE_CODES: Record<string, string> = { // Convert the Census Beureau geocode to the FBI state code, needed for the FBI API in granularity=state and granularity=agency requests
  "01": "AL", "02": "AK", "04": "AZ", "05": "AR", "06": "CA", "08": "CO", "09": "CT", "10": "DE",
  "11": "DC", "12": "FL", "13": "GA", "15": "HI", "16": "ID", "17": "IL", "18": "IN", "19": "IA",
  "20": "KS", "21": "KY", "22": "LA", "23": "ME", "24": "MD", "25": "MA", "26": "MI", "27": "MN",
  "28": "MS", "29": "MO", "30": "MT", "31": "NE", "32": "NV", "33": "NH", "34": "NJ", "35": "NM",
  "36": "NY", "37": "NC", "38": "ND", "39": "OH", "40": "OK", "41": "OR", "42": "PA", "44": "RI",
  "45": "SC", "46": "SD", "47": "TN", "48": "TX", "49": "UT", "50": "VT", "51": "VA", "53": "WA",
  "54": "WV", "55": "WI", "56": "WY"
};

// Request schema for validation
const ArrestProxyRequestSchema = z.object({
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  granularity: z.enum(["national", "state", "agency"]),
});

// Define the structure of the geocoding API response
interface GeocodingResponse {
  result?: {
    geographies?: {
      States?: Array<{
        GEOID: string; // ie 36 (repping NY)
      }>;
    };
  };
}

export function registerEmployeeProxyHandler(app: Express) {
  app.get("/employee-proxy", async (req: Request, res: Response) => {
    console.log("GET /employee-proxy endpoint hit");
    try {
      // Validate the user input to fit the schema
      const validation = ArrestProxyRequestSchema.safeParse(req.query);

      if (!validation.success) { // If the input does not contain the neccessary parameters (lon, lat, granularity), return error
        return res.status(400).json({
          error: "Invalid parameters, latitude (-90 to 90), longitude (-180 to 180), and granularity (national, state, agency) are required",
          details: validation.error.errors,
        });
      }

      const { latitude, longitude, granularity } = validation.data;
      const apiKey = process.env.EMPLOYEE_KEY;

      if (!apiKey) {
        return res.status(500).json({
          error: "EMPLOYEE API key not configured",
        });
      }

      let fbiUrl: string;
      let stateCode: string | undefined;
      let oriCode: string | undefined;

      if (granularity === "national") {
        fbiUrl = `https://api.usa.gov/crime/fbi/cde/pe?from=2024&to=2024&api_key=${apiKey}`; // National level endpoint, /pe (state and ORI unnecessary)
      } else if (granularity === "state" || granularity === "agency") {
        const geocoderUrl = `https://geocoding.geo.census.gov/geocoder/geographies/coordinates?x=${longitude}&y=${latitude}&benchmark=Public_AR_Current&vintage=Current_Current&format=json`; // Census Geocoding API
        const geocoderResponse = await fetch(geocoderUrl);
        if (!geocoderResponse.ok) {
          return res.status(400).json({
            error: "Geocoding failed",
            message: `API error: ${geocoderResponse.status}`,
          });
        }
        
        const geocoderData = (await geocoderResponse.json()) as GeocodingResponse;
        const geographies = geocoderData.result?.geographies;

        if (!geographies?.States?.[0]?.GEOID) {
          return res.status(400).json({
            error: "No valid state data found for coordinates, latitude (-90 to 90), longitude (-180 to 180)",
            coordinates: { latitude, longitude },
          });
        }

        const stateGeoId = geographies.States[0].GEOID.substring(0, 2); // extracting the first two characters (2 digits to represent the state)
        stateCode = STATE_CODES[stateGeoId];
        if (!stateCode) {
          return res.status(400).json({
            error: "Invalid state code from coordinates, fetched state code (GeoID) does not map to recognized US state",
          });
        }

        if (granularity === "state") {
          fbiUrl = `https://api.usa.gov/crime/fbi/cde/pe/${stateCode}?from=2024&to=2024&api_key=${apiKey}`;
        } else {
          const closestAgency = await findClosestORI(latitude, longitude);
          if (!closestAgency) {
            return res.status(400).json({
              error: "No agency found for coordinates",
            });
          }
          oriCode = closestAgency.ORI9;
          fbiUrl = `https://api.usa.gov/crime/fbi/cde/pe/${stateCode}/${oriCode}?from=2024&to=2024&api_key=${apiKey}`;
        }
      } else {
        return res.status(400).json({
          error: "Invalid granularity, provided granularity must be one of national, state, or agency",
        });
      }
 // Years to try to get data from
      const years = [2024, 2023, 2022, 2021, 2020, 2019, 2018, 2017, 2016, 2015];
      let fbiData: any = null;
      let lastError: any = null;
      let mostRecentYear: number | null = null;

      // First, try to get the most recent year's data
      for (const year of years) {
        try {
          const currentUrl = fbiUrl.replace(/from=\d{4}&to=\d{4}/, `from=${year}&to=${year}`);
          const fbiResponse = await fetch(currentUrl);
          if (fbiResponse.ok) {
            const data = await fbiResponse.json() as FBIResponse;
            console.log(`Raw response for year ${year}:`, JSON.stringify(data, null, 2));
            if (data?.actuals) { // Check if actuals data exists, if actuals is missing, try the next previous year (lower bound 2015)
              fbiData = data;
              mostRecentYear = year; // Track the most recent year with data
              break; // Stop iterating once valid data is found
            } // 
          } 
        } catch (error) { // in case of fetch or parsing error, try the next previous year (continue to next iteration)
          lastError = error;
          continue;
        }
      }

      // If no data is found (across all years from 2024 to 2015), return an error
      if (!fbiData) {
        return res.status(500).json({
          error: "No data available for any year from 2024 to 2015",
          details: lastError?.message || "No data available for any year",
        });
      }

      // Ensure mostRecentYear is not null before using it as an index
      if (mostRecentYear === null) {
        return res.status(500).json({
          error: "No valid year found for data extraction",
        });
      }

      // Extract relevant data
      const relevantData = { // note actuals field in raw returned JSON contains the Male Officers, Female Officers, Male Civilians, and Female Civilians counts
        totalOfficers:
          (fbiData?.actuals?.["Male Officers"]?.[mostRecentYear] || 0) +
          (fbiData?.actuals?.["Female Officers"]?.[mostRecentYear] || 0),
        totalCivilians:
          (fbiData?.actuals?.["Male Civilians"]?.[mostRecentYear] || 0) +
          (fbiData?.actuals?.["Female Civilians"]?.[mostRecentYear] || 0),
        officersPer1000: fbiData?.rates?.["Officers per 1,000 People"]?.[mostRecentYear] || null,
      };

      // Return the data
      return res.status(200).json({
        success: true,
        data: relevantData,
        granularity,
        stateCode: stateCode || null,
        oriCode: oriCode || null,
        coordinates: { latitude, longitude },
        year: mostRecentYear, // Include the year in the response
      });
    } catch (error) {
      return res.status(500).json({
        error: "Internal server error",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  });
}
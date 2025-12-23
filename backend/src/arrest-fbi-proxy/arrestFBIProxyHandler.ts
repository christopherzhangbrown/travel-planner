import { Express, Request, Response } from "express";
import { z } from "zod";
import fetch from "node-fetch";
import { findClosestORI } from "./oriMapping.js";

// Request schema for validation
const ArrestProxyRequestSchema = z.object({
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  granularity: z.enum(["national", "state", "agency"]),
});

// State code mapping for FBI API
const STATE_CODES: Record<string, string> = {
  "01": "AL", "02": "AK", "04": "AZ", "05": "AR", "06": "CA", "08": "CO", "09": "CT", "10": "DE",
  "11": "DC", "12": "FL", "13": "GA", "15": "HI", "16": "ID", "17": "IL", "18": "IN", "19": "IA",
  "20": "KS", "21": "KY", "22": "LA", "23": "ME", "24": "MD", "25": "MA", "26": "MI", "27": "MN",
  "28": "MS", "29": "MO", "30": "MT", "31": "NE", "32": "NV", "33": "NH", "34": "NJ", "35": "NM",
  "36": "NY", "37": "NC", "38": "ND", "39": "OH", "40": "OK", "41": "OR", "42": "PA", "44": "RI",
  "45": "SC", "46": "SD", "47": "TN", "48": "TX", "49": "UT", "50": "VT", "51": "VA", "53": "WA",
  "54": "WV", "55": "WI", "56": "WY"
};

// Helper function to fill null values with data from previous years
function fillNullValues(baseData: any, fallbackData: any): any {
  if (!baseData || !fallbackData) return baseData;
  const result = JSON.parse(JSON.stringify(baseData));
  // Fill null values in rates
  if (fallbackData.rates && result.rates) {
    for (const [key, value] of Object.entries(fallbackData.rates)) {
      if (value && typeof value === 'object' && result.rates[key]) {
        for (const [year, val] of Object.entries(value)) {
          if (val !== null && result.rates[key].hasOwnProperty(year) && result.rates[key][year] === null) {
            result.rates[key][year] = val;
          }
        }
      }
    }
  }
  // Fill null values in actuals
  if (fallbackData.actuals && result.actuals) {
    for (const [key, value] of Object.entries(fallbackData.actuals)) {
      if (value && typeof value === 'object' && result.actuals[key]) {
        for (const [year, val] of Object.entries(value)) {
          if (val !== null && val !== 0 && result.actuals[key].hasOwnProperty(year) && result.actuals[key][year] === null) {
            result.actuals[key][year] = val;
          }
        }
      }
    }
  }
  // Fill null values in populations
  if (fallbackData.populations && result.populations) {
    for (const [key, value] of Object.entries(fallbackData.populations)) {
      if (value && typeof value === 'object' && result.populations[key]) {
        for (const [year, val] of Object.entries(value)) {
          if (val !== null && val !== 0 && result.populations[key].hasOwnProperty(year) && result.populations[key][year] === null) {
            result.populations[key][year] = val;
          }
        }
      }
    }
  }
  // Fill null tooltips
  if (result.tooltips === null && fallbackData.tooltips !== null) {
    result.tooltips = fallbackData.tooltips;
  }
  return result;
}

// Express Get API endpoint for fetching arrest data
export function registerArrestProxyHandler(app: Express) {
  app.get("/arrest-proxy", async (req: Request, res: Response) => {
    try {
      // Validate the user input to fit the schema
      const validation = ArrestProxyRequestSchema.safeParse(req.query);
      // Invalid request
      if (!validation.success) {
        return res.status(400).json({ 
          error: "Invalid parameters", 
          details: validation.error.errors 
        });
      }
      // Unpack the request
      const { latitude, longitude, granularity } = validation.data;
      // Get the API key
      const apiKey = process.env.FBI_API;
      // Error checking if API key is missing
      if (!apiKey) {
        return res.status(500).json({ 
          error: "FBI API key not configured" 
        });
      }
      // Create what we need to build the URL
      let fbiUrl: string;
      let stateCode: string | undefined;
      let oriCode: string | undefined;

      // Handle different granularities
      if (granularity === "national") {
        // For national data, use the national endpoint
        fbiUrl = `https://api.usa.gov/crime/fbi/cde/arrest/national/all?type=counts&from=01-2024&to=12-2024&api_key=${apiKey}`;
      } else if (granularity === "state") {
        // Convert coords to state code
        const geocoderUrl = `https://geocoding.geo.census.gov/geocoder/geographies/coordinates?x=${longitude}&y=${latitude}&benchmark=Public_AR_Current&vintage=Current_Current&format=json`;
        const geocoderResponse = await fetch(geocoderUrl);
        // If the geocoder fails, return an error
        if (!geocoderResponse.ok) {
          return res.status(400).json({ 
            error: "Geocoding failed", 
            message: `API error: ${geocoderResponse.status}` 
          });
        }
        // Unpack the geocoder data 
        const geocoderData = await geocoderResponse.json() as any;
        const geographies = geocoderData.result?.geographies;
        // If no state data is found, return an error
        if (!geographies?.States?.[0]) {
          return res.status(400).json({ 
            error: "No state data found for coordinates" 
          });
        }
        // Unpack the geocoder data
        const stateGeoId = geographies.States[0].GEOID.substring(0, 2);
        stateCode = STATE_CODES[stateGeoId];
        // If the state code is invalid, return an error
        if (!stateCode) {
          return res.status(400).json({ 
            error: "Invalid state code from coordinates" 
          });
        }
        fbiUrl = `https://api.usa.gov/crime/fbi/cde/arrest/state/${stateCode}/all?type=counts&from=01-2024&to=12-2024&api_key=${apiKey}`;
      } else if (granularity === "agency") {
        // First get state code for agency level
        const geocoderUrl = `https://geocoding.geo.census.gov/geocoder/geographies/coordinates?x=${longitude}&y=${latitude}&benchmark=Public_AR_Current&vintage=Current_Current&format=json`;
        const geocoderResponse = await fetch(geocoderUrl);
        // If the geocoder fails, return an error
        if (!geocoderResponse.ok) {
          return res.status(400).json({ 
            error: "Geocoding failed", 
            message: `API error: ${geocoderResponse.status}` 
          });
        }
        // Unpack the geocoder data
        const geocoderData = await geocoderResponse.json() as any;
        const geographies = geocoderData.result?.geographies;
        // If no state data is found, return an error
        if (!geographies?.States?.[0]) {
          return res.status(400).json({ 
            error: "No state data found for coordinates" 
          });
        }
        const stateGeoId = geographies.States[0].GEOID.substring(0, 2);
        stateCode = STATE_CODES[stateGeoId];
        // If the state code is invalid, return an error
        if (!stateCode) {
          return res.status(400).json({ 
            error: "Invalid state code from coordinates" 
          });
        }
        // Find closest ORI agency using the helper function we built
        const closestAgency = await findClosestORI(latitude, longitude);
        // If no agency is found, return an error
        if (!closestAgency) {
          return res.status(400).json({ 
            error: "No agency found for coordinates",
            debug: { latitude, longitude, stateCode }
          });
        }
        // Unpack the ORI code
        oriCode = closestAgency.ORI9;
        // Use the correct agency endpoint format: /pe/{statecode}/{ori}
        fbiUrl = `https://api.usa.gov/crime/fbi/cde/pe/${stateCode}/${oriCode}?from=2024&to=2024&API_KEY=${apiKey}`;
      } else {
        // Invalid granularity
        return res.status(400).json({ 
          error: "Invalid granularity" 
        });
      }
      // Years to try to get data from
      const years = [2024, 2023, 2022, 2021, 2020, 2019, 2018, 2017, 2016, 2015, 2014, 2013, 2012, 2011];
      let fbiData: any = null;
      let lastError: any = null;
      
      // First, try to get the most recent year's data
      for (const year of years) {
        try {
          let currentUrl: string;
          if (granularity === "agency") {
            currentUrl = fbiUrl.replace(/from=\d{4}&to=\d{4}/, `from=${year}&to=${year}`);
          } else {
            currentUrl = fbiUrl.replace(/from=01-\d{4}&to=12-\d{4}/, `from=01-${year}&to=12-${year}`);
          }
          
          const fbiResponse = await fetch(currentUrl);
          if (fbiResponse.ok) {
            fbiData = await fbiResponse.json();
            if (fbiData) {
              break; // Found some data, use it as base
            }
          }
        } catch (error) {
          lastError = error;
          continue;
        }
      }
      
      // If we have data, try to fill in null values with previous years
      if (fbiData) {
        for (const year of years.slice(1)) { // Skip the first year since it is already used
          try {
            let currentUrl: string;
            if (granularity === "agency") {
              currentUrl = fbiUrl.replace(/from=\d{4}&to=\d{4}/, `from=${year}&to=${year}`);
            } else {
              currentUrl = fbiUrl.replace(/from=01-\d{4}&to=12-\d{4}/, `from=01-${year}&to=12-${year}`);
            }
            const fbiResponse = await fetch(currentUrl);
            if (fbiResponse.ok) {
              const yearData = await fbiResponse.json();
              if (yearData) {
                // Fill in null values with data from this year
                fbiData = fillNullValues(fbiData, yearData);
              }
            }
          } catch (error) {
            continue; // Try next year
          }
        }
      }
      // If no data is found, return an error
      if (!fbiData) {
        return res.status(500).json({ 
          error: "Failed to fetch arrest data from FBI API", 
          details: lastError?.message || "No data available for any year" 
        });
      }
      // Return the data
      return res.status(200).json({
        success: true,
        data: fbiData,
        granularity,
        stateCode: stateCode || null,
        oriCode: oriCode || null,
        coordinates: { latitude, longitude }
      });
      // Unknown error, or you gave it ocean coords like 0,0.
    } catch (error) {
      return res.status(500).json({ 
        error: "Internal server error", 
        details: error instanceof Error ? error.message : "Unknown error" 
      });
    }
  });
}
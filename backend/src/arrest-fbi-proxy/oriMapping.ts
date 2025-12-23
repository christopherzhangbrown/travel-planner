import { z } from "zod";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

// I initially tried to use the parseCSV function from parserUtils.js, but it was not working so 
// just parsed it manually.

// Schema for ORI data
const ORIRowSchema = z.object({
  FSTATE: z.string(),
  FCOUNTY: z.string(),
  FPLACE: z.string(),
  FIPS_ST: z.string(),
  FIPS_COUNTY: z.string(),
  FIPS: z.string(),
  ORI9: z.string(),
  ORI7: z.string(), 
  NAME: z.string(),
  UA: z.string(),
  STTATENAME: z.string(),
  COUNTYNAME: z.string(),
  UANAME: z.string(),
  PARTOF: z.string(),
  AGCYTYPE: z.string(),
  SUBTYPE1: z.string(),
  SUBTYPE2: z.string(),
  GOVID: z.string(),
  LG_NAME: z.string(),
  ADDRESS_NAME: z.string(),
  ADDRESS_STR1: z.string(),
  ADDRESS_STR2: z.string(),
  ADDRESS_CITY: z.string(),
  ADDRESS_STATE: z.string(),
  ADDRESS_ZIP: z.string(),
  REPORT_FLAG: z.string(),
  CSLLEA08_ID: z.string(),
  LEMAS_ID: z.string(),
  U_STATENO: z.string(),
  U_CNTY: z.string(),
  U_POPGRP: z.string(),
  U_TPOP: z.string(),
  LG_POPULATION: z.string(),
  CSLLEA_SUB: z.string(),
  COMMENT: z.string(),
  INTPTLAT: z.string(),
  INTPTLONG: z.string(),
  CONGDIST1: z.string(),
  CONGDIST2_18: z.string(),
  DISTNAME: z.string(),
  SOURCE_CSLLEA2008: z.string(),
  SOURCE_UCR2010: z.string(),
  SOURCE_UCR2011: z.string(),
  SOURCE_UCR2012: z.string(),
  SOURCE_NCIC2012: z.string(),
  SOURCE_VENDOR: z.string(),
});

export type ORIRow = z.infer<typeof ORIRowSchema>;
// Cache for ORI data
let oriDataCache: ORIRow[] | null = null;
// Loads ORI data from CSV file and caches it
async function loadORIData(): Promise<ORIRow[]> {
  // If the data is already cached, return it
  if (oriDataCache) {
    return oriDataCache;
  }
  // If the data is not cached, load it from the CSV file
  try {
    const __filename = fileURLToPath(import.meta.url);
    const __dirname = dirname(__filename);
    const csvPath = join(__dirname, "ori_data", "Law-Enforcement-Agency-Identifiers-Crosswalk-2012.csv");
    const csvContent = readFileSync(csvPath, 'utf-8');
    const lines = csvContent.split('\n');
    // If the CSV file is empty or invalid, return an empty array
    if (lines.length < 2) {
      oriDataCache = [];
      return [];
    }
    // Get headers from first line
    const headers = lines[0].split(',');
    // Parse all data rows
    const oriData: ORIRow[] = [];
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      const values = line.split(',');
      if (values.length < headers.length) continue;
      try {
        const row: any = {};
        headers.forEach((header, index) => {
          row[header.trim()] = values[index]?.trim() || '';
        });
        // Only include rows with valid coordinates
        if (row.INTPTLAT && row.INTPTLONG && 
            row.INTPTLAT !== '' && row.INTPTLONG !== '' &&
            !isNaN(parseFloat(row.INTPTLAT)) && !isNaN(parseFloat(row.INTPTLONG))) {
          oriData.push(row as ORIRow);
        }
      } catch (error) {
        // Skip invalid rows
        continue;
      }
    }
    oriDataCache = oriData;
    return oriData;
  } catch (error) {
    oriDataCache = [];
    return [];
  }
}

// Finds the closest ORI agency to provided coordinates, not super effcient since it iterates through all agencies but works.
export async function findClosestORI(latitude: number, longitude: number): Promise<ORIRow | null> {
  const oriData = await loadORIData();
  if (oriData.length === 0) {
    return null;
  }
  let closestAgency: ORIRow | null = null;
  let minDistance = Infinity;
  let validAgencies = 0;

  for (const agency of oriData) {
    // Skip agencies without coordinates
    if (!agency.INTPTLAT || !agency.INTPTLONG || agency.INTPTLAT === "" || agency.INTPTLONG === "" ||agency.INTPTLAT === " " || agency.INTPTLONG === " ") {
      continue;
    }
    // Try to parse the coordinates
    try {
      const agencyLat = parseFloat(agency.INTPTLAT);
      const agencyLon = parseFloat(agency.INTPTLONG);
      // Skip invalid coordinates
      if (isNaN(agencyLat) || isNaN(agencyLon)) {
        continue;
      }
      // If the coordinates are valid, increment the valid agencies count
      validAgencies++;
      // Calculate distance using Euclidean distance
      const distance = Math.sqrt(Math.pow(latitude - agencyLat, 2) + Math.pow(longitude - agencyLon, 2));
      // If the distance is less than the current minimum distance, update the closest agency
      if (distance < minDistance) {
        minDistance = distance;
        closestAgency = agency;
      }
    } catch (error) {
      // Skip this agency if coordinates are invalid
      continue;
    }
  }
  return closestAgency;
}

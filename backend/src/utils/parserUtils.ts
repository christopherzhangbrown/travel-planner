import { ZodSchema, z } from "zod";
import fs from "fs/promises";
import fetch from "node-fetch";
import csv from "csv-parser";
import { Readable } from "stream";

/**
 * Parses a CSV string into an array of validated objects using a Zod schema.
 *
 * - Fetches the CSV content via the provided `getCSVText` function.
 * - Splits the CSV into lines and maps each row to an object using the header.
 * - Validates each row against the provided Zod schema.
 *
 * @param getCSVText - Async function that returns the CSV text.
 * @param schema - Zod schema used to validate each row.
 * @returns Promise resolving to an array of validated objects.
 */
export async function parseCSV<T>(
  getCSVText: () => Promise<string>,
  schema: ZodSchema<T>
): Promise<T[]> {
  const csvContent = await getCSVText();
  return new Promise((resolve, reject) => {
    const results: any[] = [];
    const stream = Readable.from(csvContent);

    stream
      .pipe(csv())
      .on("data", (row: Record<string, string>) => {
        // Convert string values to appropriate types based on schema
        const processedRow: Record<string, any> = {};

        // Perform type coercion for numeric fields
        Object.entries(row).forEach(([key, value]) => {
          // Try to convert to number if it looks like a number
          if (
            !isNaN(Number(value)) &&
            value !== "" &&
            !value.includes(" ") &&
            key !== "id" && // Often IDs should remain strings
            key !== "name" // Names should remain strings
          ) {
            processedRow[key] = Number(value);
          } else {
            processedRow[key] = value;
          }
        });

        // Handle parsing based on schema type
        let parsed;
        if (schema instanceof z.ZodObject) {
          // For object schemas, pass the processed row object
          parsed = schema.safeParse(processedRow);
        } else if (schema instanceof z.ZodArray) {
          // For array schemas, try to parse the item schema
          const itemSchema = (schema as any)._def.type;
          parsed = itemSchema.safeParse(processedRow);
        } else {
          // For other schemas, try direct parsing
          parsed = schema.safeParse(processedRow);
        }

        if (parsed.success) {
          results.push(parsed.data);
        } else {
          console.warn(
            `Invalid row: ${JSON.stringify(processedRow)}`,
            parsed.error
          );
        }
      })
      .on("end", () => {
        resolve(results);
      })
      .on("error", (err: Error) => {
        reject(err);
      });
  });
}

/**
 * Returns a function that reads CSV content from a local file.
 *
 * @param filePath - Path to the local CSV file.
 * @returns Function that resolves to the CSV text when called.
 */
export const getFromFile = (filePath: string) => () =>
  fs.readFile(filePath, "utf-8");

/**
 * Returns a function that fetches CSV content from a remote API.
 *
 * @param url - URL to fetch the CSV from.
 * @returns Async function that resolves to the CSV text when called.
 * @throws Error if the fetch response is not OK.
 */
export const getFromAPI = (url: string) => async () => {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch from ${url}: ${response.statusText}`);
  }
  return response.text();
};

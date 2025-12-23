import { Express, Request, Response } from "express";
import { parseCSV } from "./basic-parser.js";
console.log("Resolved path:", new URL("./basic-parser.js", import.meta.url).pathname); // Updated debugging line
import { z } from "zod"; // For request validation
import fs from "fs"; 
import path from "path"; // useful for constructing file paths

// Define the schema for validating incoming requests
const ParseCsvRequestSchema = z.object({
  filename: z.string().nonempty("Filename is required"),
});

// Get the current directory, calling it __direname 
const __dirname = path.dirname(decodeURIComponent(new URL(import.meta.url).pathname));

export function registerParseCsvHandler(app: Express) {
  app.get("/getcsv", async (req: Request, res: Response) => {
    console.log("GET /getcsv endpoint hit");

    const timestamp = new Date().toISOString(); // Generate a timestamp for the response

    // Step 1: Validate the request (ex: GET /getcsv?filename=data.csv)
    const validation = ParseCsvRequestSchema.safeParse(req.query); // Validate query parameters sent in by user in the request (the filename) using the ParseCsvRequestSchema defined above our handler
    if (!validation.success) {
      return res.status(400).json({
        error: "Invalid request: The 'filename' parameter is required and must be a non-empty string.",
        details: validation.error.errors, 
        requestParams: req.query,
        timestamp, 
      });
    }

    // If validation succeeds, extract the filename
    const { filename } = validation.data;
    console.log(`Filename received: ${filename}`);

    // Step 2: Validate the file type (only .csv files are allowed)
    if (path.extname(filename).toLowerCase() !== ".csv") {
      return res.status(400).json({
        error: "Invalid file type: Only '.csv' files are supported.",
        details: { 
          providedFilename: filename, 
          suggestion: "Ensure the file has a '.csv' extension." },
          requestParams: req.query,
          timestamp,
      });
    }
    // Step 3: Check if the file exists (in the directory)
    const filePath = path.join(
      __dirname, // Current directory of this file: backend/src/getcsv
      "../../csv_data", // Relative path to the csv_data directory
      filename // The filename provided by the user
    );

    // For debugging: log the constructed file path and verify that it is correct
    console.log(`Constructed file path: ${filePath}`);
    console.log(`Checking if file exists at path: ${filePath}`);
    console.log(`File exists: ${fs.existsSync(filePath)}`);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        error: `File '${filename}' not found.`,
        details: {
          attemptedPath: filePath,
          suggestion: "Ensure the file exists in the 'csv_data' directory and that the filename is correct.",
        },
        requestParams: req.query,
        timestamp,
      });
    }

    // Step 4: Check if the file is empty (ensure that the file actually contains csvs)
    const fileStats = fs.statSync(filePath); // Get file stats
    if (fileStats.size === 0) {
      return res.status(400).json({
        error: "Empty file: The provided CSV file is empty.",
        details: {
          pathToFile: filePath,
          suggestion: "Ensure the file contains data before uploading.",
        },
        requestParams: req.query,
        timestamp,
      });
    }
  // Step 5: Parse the CSV file (if above checks all pass)
  try {
    console.log("Starting CSV parsing...");

    const rows: string[][] = []; // Array to store valid rows
    const errors: any[] = []; // Array to store row-level errors
    const hasHeader = req.query.hasHeader === "true"; // Determine if the file has a header row

    // Use the parseCSV function to process the file
    for await (const result of parseCSV(filePath, undefined, hasHeader)) {
      if (result.error) {
        // Collect row-level errors for reporting
        errors.push({
          rowNumber: result.error.rowNumber, // The line number where the error occurred
          rawLine: result.error.rawLine, // The original line that caused the error
          errorMessage: result.error.zodError?.message || "Unknown error", // The validation error message
          context: result.error.context, // Additional context about the error
        });
        continue; // skip rows with errors
      }
      if (!result.isHeader) {
        rows.push(result.row as string[]); // Add the parsed row to the array
      }
    }

    return res.status(200).json({
      result: "success",
      data: rows,
      errors,
      filename,
      hasHeader,
      requestParams: req.query,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
      // Catch errors during file reading or parsing (catch any other unexpected errors)
  return res.status(500).json({
    result: "error",
    error: "Failed to parse the CSV file.",
    details: {
      message: error instanceof Error ? error.message : "Unknown error occurred.",
      path: filePath,
    },
    requestParams: req.query,
    timestamp: new Date().toISOString(),
  });
}
    res.status(200).json({ message: "Filename validated successfully!", filename });
  });
}
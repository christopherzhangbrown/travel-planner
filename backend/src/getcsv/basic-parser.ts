import * as fs from "fs";
import * as readline from "readline";
import { z, ZodType, ZodError } from "zod";


/**
* Structured error interface for CSV parsing errors.
*/
export interface CSVParseError {
 /** Row number where the error occurred */
 rowNumber: number;
 /** csv line that caused the error */
 rawLine: string;
 /** The parsed values before failing schema validation */
 parsedValues: string[];
 zodError: ZodError;
 /** Additional information about the error */
 context: {
   isHeader: boolean;
   filePath: string;
   expectedSchema?: string;
 };
}


/**
* Parses a single CSV line using regex to handle quoted fields, escaped quotes, and empty fields.
* @param line The CSV line to parse
* @param delimiter The delimiter character to use (default is ',')
* @returns Array of field values with quotes removed and escaped quotes unescaped
*/
function parseCSVLine(line: string, delimiter: string = ','): string[] {
 const fields: string[] = [];
 // Escape special regex characters in delimiter so it can be used safely in regex pattern
 const escapedDelimiter = delimiter.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
 // Create regex pattern with the specified delimiter
 const regex = new RegExp(`(?:^|${escapedDelimiter})(?:"((?:[^"]|"")*)"|([^"${escapedDelimiter}\\r\\n]*))`, 'g');
 let match;
 while ((match = regex.exec(line)) !== null) {
   if (match[1] !== undefined) {
     // Removes outer quotes and unescapes internal quotes
     const quotedValue = match[1].replace(/""/g, '"');
     fields.push(quotedValue);
   } else {
     // For Unquoted field, preserves empty strings and handles newlines properly
     fields.push(match[2] || '');
   }
 }
 return fields;
}


/**
* This is a JSDoc comment. Similar to JavaDoc, it documents a public-facing
* function for others to use. Most modern editors will show the comment when
* mousing over this function name. Try it in run-parser.ts!
*
* File I/O in TypeScript is "asynchronous", meaning that we can't just
* read the file and return its contents. You'll learn more about this
* in class. For now, just leave the "async" and "await" where they are.
* You shouldn't need to alter them.
*
* @param path The path to the file being loaded.
* @param schema Optional Zod schema for validation
* @param hasHeader Whether the CSV has a header row (default: false)
* @param delimiter The delimiter character to use (default is ',')
* @yields Each CSV row as it's processed
*/
export async function* parseCSV<T>(path: string, schema?: ZodType<T>, hasHeader: boolean = false, delimiter: string = ','): AsyncGenerator<{header: string[] | undefined, row: T | string[] | null, isHeader: boolean, error?: CSVParseError}> {
 const fileStream = fs.createReadStream(path);


 const rl = readline.createInterface({input: fileStream, crlfDelay: Infinity});
 let header: string[] | undefined = undefined;
 let isFirstRow = true;
 let rowNumber = 0;
  for await (const line of rl) {
   rowNumber++;
   const values = parseCSVLine(line, delimiter);
   // Handle if there is a header row
   if (isFirstRow && hasHeader) {
     header = values;
     isFirstRow = false;
     yield { header, row: null, isHeader: true };
     continue;
   }
   // Checks for if there is a schema to follow
   if (schema) {
     // Convert array to object if header exists
     const dataToValidate = header && header.length === values.length
 ? values.reduce((obj, value, index) => {
     if (header && header[index] !== undefined) {
       obj[header[index]] = value;
     }
     return obj;
   }, {} as Record<string, string>)
 : values;
     const parsed = schema.safeParse(dataToValidate);
     // If the row is malformed, throw an error
     if (!parsed.success) {
       // Yield error if the row is malformed
       const error: CSVParseError = {rowNumber, rawLine: line, parsedValues: values, zodError: parsed.error,
         context: {
           isHeader: false,
           filePath: path,
           expectedSchema: schema.description || 'No schema provided'
         }
       };
       yield { header, row: null, isHeader: false, error };
       continue; // Continue processing other rows
     }
     yield { header, row: parsed.data, isHeader: false };
   } else {
     // No schema, continue as before
     yield { header, row: values, isHeader: false };
   }
   // After processing any row, set to false
   isFirstRow = false;
 }
}

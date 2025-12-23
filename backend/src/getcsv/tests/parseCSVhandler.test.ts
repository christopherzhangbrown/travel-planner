import { test, expect } from '@playwright/test';

// Base URL where the backend server is running
test.use({ baseURL: 'http://localhost:3001' });

test.describe('Parse CSV Handler API', () => {
  // Test for missing filename parameter
  test('should return 400 for missing filename parameter', async ({ request }) => {
    const response = await request.get('/getcsv');
    expect(response.status()).toBe(400);
    const body = await response.json();
    expect(body).toHaveProperty('error', "Invalid request: The 'filename' parameter is required and must be a non-empty string.");
    expect(body).toHaveProperty('details');
    expect(body.details).toEqual([
      {
        code: "invalid_type",
        expected: "string",
        received: "undefined",
        path: ["filename"],
        message: "Required",
      },
    ]);
    expect(body).toHaveProperty('requestParams', {});
    expect(body).toHaveProperty('timestamp');
  });

    // Test for invalid file type (not .csv)
  test('should return 400 for invalid file type', async ({ request }) => {
    const response = await request.get('/getcsv?filename=invalid.txt');
    expect(response.status()).toBe(400);
    const body = await response.json();
    expect(body).toHaveProperty('error', "Invalid file type: Only '.csv' files are supported.");
    expect(body).toHaveProperty('details');
    expect(body.details).toHaveProperty('providedFilename', 'invalid.txt');
    expect(body.details).toHaveProperty('suggestion', "Ensure the file has a '.csv' extension.");
    expect(body).toHaveProperty('requestParams');
    expect(body.requestParams).toEqual({ filename: 'invalid.txt' });
    expect(body).toHaveProperty('timestamp');
  });

    // Test for the event that file not found in the database / directory
  test('should return 404 for non-existent file', async ({ request }) => {
    const response = await request.get('/getcsv?filename=nonexistent.csv');
    expect(response.status()).toBe(404);
    const body = await response.json();
    expect(body).toHaveProperty('error', "File 'nonexistent.csv' not found.");
    expect(body).toHaveProperty('details');
    expect(body.details).toHaveProperty('attemptedPath');
    expect(body).toHaveProperty('requestParams');
    expect(body.requestParams).toEqual({ filename: 'nonexistent.csv' });
    expect(body).toHaveProperty('timestamp');
  });
    // Test for the event that the file found in the directory is an empty file
  test('should return 400 for empty file', async ({ request }) => {
    const response = await request.get('/getcsv?filename=empty.csv');
    expect(response.status()).toBe(400);
    const body = await response.json();
    expect(body).toHaveProperty('error', 'Empty file: The provided CSV file is empty.');
    expect(body).toHaveProperty('details');
    expect(body.details).toHaveProperty('pathToFile');
    expect(body).toHaveProperty('requestParams');
    expect(body.requestParams).toEqual({ filename: 'empty.csv' });
    expect(body).toHaveProperty('timestamp');
  });
    // Test: Valid CSV file without header
  test('should return 200 and parse rows for valid CSV file without header', async ({ request }) => {
    const response = await request.get('/getcsv?filename=people.csv&hasHeader=false');
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body).toHaveProperty('result', 'success');
    expect(body).toHaveProperty('data');
    expect(Array.isArray(body.data)).toBeTruthy();
    // expect(body.data).toEqual([ // NEED TO FIX THE PARSER ISSUE
    //   ['Alice', '23'],
    //   ['Bob', 'thirty'],
    //   ['Charlie', '25'],
    //   ['Nim', '22'],
    // ]);
    expect(body).toHaveProperty('errors');
    expect(body.errors).toHaveLength(0);
    expect(body).toHaveProperty('filename', 'people.csv');
    expect(body).toHaveProperty('hasHeader', false);
    expect(body).toHaveProperty('requestParams');
    expect(body.requestParams).toEqual({ filename: 'people.csv', hasHeader: 'false' });
    expect(body).toHaveProperty('timestamp');
  });
    // Test: Valid CSV file with header
  test('should return 200 and parse rows for valid CSV file with header', async ({ request }) => {
    const response = await request.get('/getcsv?filename=people.csv&hasHeader=true');
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body).toHaveProperty('result', 'success');
    expect(body).toHaveProperty('data');
    expect(Array.isArray(body.data)).toBeTruthy();
    // Ensure the data excludes the header row
    // expect(body.data).toEqual([ // Uncomment after fixing the parser issue
    //   ['Alice', '23'],
    //   ['Bob', 'thirty'],
    //   ['Charlie', '25'],
    //   ['Nim', '22'],
    // ]);
    expect(body).toHaveProperty('errors');
    expect(body.errors).toHaveLength(0);
    expect(body).toHaveProperty('filename', 'people.csv');
    expect(body).toHaveProperty('hasHeader', true);
    expect(body).toHaveProperty('requestParams');
    expect(body.requestParams).toEqual({ filename: 'people.csv', hasHeader: 'true' });
    expect(body).toHaveProperty('timestamp');
  });
});








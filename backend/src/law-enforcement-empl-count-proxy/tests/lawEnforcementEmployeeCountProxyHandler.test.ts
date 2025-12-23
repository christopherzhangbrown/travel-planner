import { test, expect } from '@playwright/test';

// Base URL where the backend server is running
test.use({ baseURL: 'http://localhost:3001' });

// Base URL where the backend server is running
test.use({ baseURL: 'http://localhost:3001' });

// Test 1 for National Granularity, valid query
test.describe('Law Enforcement Employee Count Proxy API - National Granularity', () => {
  test('should return employee data for valid national query', async ({ request }) => {
    const response = await request.get('/employee-proxy?latitude=40.7128&longitude=-74.0060&granularity=national');
    expect(response.ok()).toBeTruthy(); // Ensure the response status is 200
    const body = await response.json();

    // Validate the response structure
    expect(body).toHaveProperty('success', true);
    expect(body).toHaveProperty('data');
    expect(body.data).toHaveProperty('totalOfficers');
    expect(body.data).toHaveProperty('totalCivilians');
    expect(body.data).toHaveProperty('officersPer1000');
    expect(body).toHaveProperty('granularity', 'national');
    expect(body).toHaveProperty('coordinates');
    expect(body.coordinates).toHaveProperty('latitude', 40.7128);
    expect(body.coordinates).toHaveProperty('longitude', -74.0060);
    // Verify the year field
    expect(body).toHaveProperty('year'); // Note this query returns the year 2021
    expect(body.year).toBeGreaterThanOrEqual(2015); // Ensure the year is within the expected range
    expect(body.year).toBeLessThanOrEqual(2024); // Ensure the year is not in the future
  });
});

// Test 2 for State Granularity, valid query
test.describe('Law Enforcement Employee Count Proxy API - State Granularity', () => {
  test('should return employee data for valid state query', async ({ request }) => {
    const response = await request.get('/employee-proxy?latitude=41.8246&longitude=-71.4142&granularity=state');
    expect(response.ok()).toBeTruthy(); // Ensure the response status is 200
    const body = await response.json();

    // Validate the response structure
    expect(body).toHaveProperty('success', true);
    expect(body).toHaveProperty('data');
    expect(body.data).toHaveProperty('totalOfficers');
    expect(body.data).toHaveProperty('totalCivilians');
    expect(body.data).toHaveProperty('officersPer1000');
    expect(body).toHaveProperty('granularity', 'state');
    expect(body).toHaveProperty('stateCode', 'RI'); // Rhode Island
    expect(body).toHaveProperty('coordinates');
    expect(body.coordinates).toHaveProperty('latitude', 41.8246);
    expect(body.coordinates).toHaveProperty('longitude', -71.4142);
    // Verify the year field
    expect(body).toHaveProperty('year'); // Note this query returns the year 2024
    expect(body.year).toBeGreaterThanOrEqual(2015); // Ensure the year is within the expected range
    expect(body.year).toBeLessThanOrEqual(2024); // Ensure the year is not in the future
  });
});

// Test 3 for Agency Granularity, valid query
test.describe('Law Enforcement Employee Count Proxy API - Agency Granularity', () => {
  test('should return employee data for valid agency query in New York', async ({ request }) => {
    const response = await request.get('/employee-proxy?latitude=40.7128&longitude=-74.0060&granularity=agency');
    expect(response.ok()).toBeTruthy(); // Ensure the response status is 200
    const body = await response.json();

    // Validate the response structure
    expect(body).toHaveProperty('success', true);
    expect(body).toHaveProperty('data');
    expect(body.data).toHaveProperty('totalOfficers');
    expect(body.data).toHaveProperty('totalCivilians');
    expect(body.data).toHaveProperty('officersPer1000');
    expect(body).toHaveProperty('granularity', 'agency');
    expect(body).toHaveProperty('stateCode', 'NY'); // New York
    expect(body).toHaveProperty('oriCode'); // ORI code for the agency
    expect(body.oriCode).toMatch(/^[A-Z]{2}\d{7}$/); // ORI code format
    expect(body).toHaveProperty('coordinates');
    expect(body.coordinates).toHaveProperty('latitude', 40.7128);
    expect(body.coordinates).toHaveProperty('longitude', -74.0060);

    expect(body).toHaveProperty('year'); // Note this query returns the year 2024
    expect(body.year).toBeGreaterThanOrEqual(2015); // Ensure the year is within the expected range
    expect(body.year).toBeLessThanOrEqual(2024); // Ensure the year is not in the future
  });
});

// Test 4 for invalid latitude, you need to provide3 a valid latitude between -90 and 90
test.describe('Law Enforcement Employee Count Proxy API - Error Handling', () => {
  test('should return 400 for invalid latitude', async ({ request }) => {
    const response = await request.get('/employee-proxy?latitude=200&longitude=-74.0060&granularity=state');
    expect(response.status()).toBe(400); // Ensure the response status is 400
    const body = await response.json();
    expect(body).toHaveProperty('error', 'Invalid parameters, latitude (-90 to 90), longitude (-180 to 180), and granularity (national, state, agency) are required');
  });
});

// Test 5 for invalid longitude, you need to provide a valid longitude between -180 and 180
test('should return 400 for invalid longitude', async ({ request }) => {
  const response = await request.get('/employee-proxy?latitude=40.7128&longitude=200&granularity=state');
  expect(response.status()).toBe(400); // Ensure the response status is 400
  const body = await response.json();
  expect(body).toHaveProperty('error', 'Invalid parameters, latitude (-90 to 90), longitude (-180 to 180), and granularity (national, state, agency) are required');
});

// Test 6 for invalid granularity, you need to provide one of the following: national, state, agency
test('should return 400 for missing required parameters', async ({ request }) => {
  const response = await request.get('/employee-proxy?latitude=41.8246&longitude=-71.4142');
  expect(response.status()).toBe(400); // Ensure the response status is 400
  const body = await response.json();
  expect(body).toHaveProperty('error', 'Invalid parameters, latitude (-90 to 90), longitude (-180 to 180), and granularity (national, state, agency) are required');
  expect(body).toHaveProperty('details');
});

// Test 7 for no valid state data found, coordinates were validated by the ArrestProxyRequestSchema but do not map to a valid US state (0, 0), thus no GEOID found
test('should return 400 when no valid state data is found', async ({ request }) => {
  const response = await request.get('/employee-proxy?latitude=0&longitude=0&granularity=state');
  expect(response.status()).toBe(400); // Ensure the response status is 400
  const body = await response.json();

  // Validate the error message
  expect(body).toHaveProperty('error', 'No valid state data found for coordinates, latitude (-90 to 90), longitude (-180 to 180)');
  expect(body).toHaveProperty('coordinates');
  expect(body.coordinates).toHaveProperty('latitude', 0);
  expect(body.coordinates).toHaveProperty('longitude', 0);
});

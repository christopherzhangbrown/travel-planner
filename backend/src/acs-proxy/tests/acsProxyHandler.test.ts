import { test, expect } from '@playwright/test';

// Base URL where the backend server is running
test.use({ baseURL: 'http://localhost:3001' });

test.describe('ACS Proxy API', () => {
    // Test valid state to place query and check if the data is returned
    // Gets all places in Rhode Island
  test('should return ACS data for valid state to place query', async ({ request }) => {
    const response = await request.get('/acs-proxy?latitude=41.8246&longitude=-71.4142&variables=NAME&topLevelGranularity=state&bottomLevelGranularity=place');
    expect(response.ok()).toBeTruthy();
    const body = await response.json();
    expect(body).toHaveProperty('data');
    expect(body).toHaveProperty('metadata');
    expect(body.metadata).toHaveProperty('coordinates');
    expect(body.metadata).toHaveProperty('granularity');
    expect(body.metadata.granularity).toHaveProperty('topLevel', 'state');
    expect(body.metadata.granularity).toHaveProperty('bottomLevel', 'place');
  });

  // Test valid all to county query and check if the data is returned
  // Gets all counties in Rhode Island
  test('should return ACS data for all to county query', async ({ request }) => {
    const response = await request.get('/acs-proxy?latitude=41.8246&longitude=-71.4142&variables=NAME&topLevelGranularity=all&bottomLevelGranularity=county');
    expect(response.ok()).toBeTruthy();
    const body = await response.json();
    expect(body).toHaveProperty('data');
    expect(body.metadata.granularity).toHaveProperty('topLevel', 'all');
    expect(body.metadata.granularity).toHaveProperty('bottomLevel', 'county');
  });

  // Test invalid granularity hierarchy and check if the error is returned, County must be higher than state
  test('should return 400 for invalid granularity hierarchy', async ({ request }) => {
    const response = await request.get('/acs-proxy?latitude=41.8246&longitude=-71.4142&variables=NAME&topLevelGranularity=county&bottomLevelGranularity=state');
    expect(response.status()).toBe(400);
    const body = await response.json();
    expect(body).toHaveProperty('error', 'Invalid granularity hierarchy');
    expect(body.message).toContain('Top-level granularity (county) must be higher than bottom-level granularity (state)');
  });

  // Test invalid granularity hierarchy and check if the error is returned, State must be higher than state
  test('should return 400 for same granularity levels', async ({ request }) => {
    const response = await request.get('/acs-proxy?latitude=41.8246&longitude=-71.4142&variables=NAME&topLevelGranularity=state&bottomLevelGranularity=state');
    expect(response.status()).toBe(400);
    const body = await response.json();
    expect(body).toHaveProperty('error', 'Invalid granularity hierarchy');
  });

  // Test invalid coordinates and check if the error is returned, coordinates in the middle of the oceanare not valid
  test('should return 400 for invalid coordinates (ocean)', async ({ request }) => {
    const response = await request.get('/acs-proxy?latitude=0&longitude=0&variables=NAME&topLevelGranularity=state&bottomLevelGranularity=place');
    expect(response.status()).toBe(400);
    const body = await response.json();
    expect(body).toHaveProperty('error', 'No geographic data found for coordinates');
  });

  // Test missing required parameters and check if the error is returned
  test('should return 400 for missing required parameters', async ({ request }) => {
    const response = await request.get('/acs-proxy?latitude=41.8246&longitude=-71.4142&variables=NAME');
    expect(response.status()).toBe(400);
    const body = await response.json();
    expect(body).toHaveProperty('error', 'Invalid parameters');
    expect(body).toHaveProperty('details');
  });

  // Test invalid granularity values passed in and check if the error is returned
  test('should return 400 for invalid granularity values', async ({ request }) => {
    const response = await request.get('/acs-proxy?latitude=41.8246&longitude=-71.4142&variables=NAME&topLevelGranularity=invalid&bottomLevelGranularity=place');
    expect(response.status()).toBe(400);
    const body = await response.json();
    expect(body).toHaveProperty('error', 'Invalid parameters');
    expect(body).toHaveProperty('details');
  });
});

import { test, expect } from '@playwright/test';

// Base URL where the backend server is running
test.use({ baseURL: 'http://localhost:3001' });

test.describe('Arrest FBI Proxy API', () => {
  // Test valid national level query and check if the data is returned
  // Gets national arrest data
  test('should return arrest data for valid national query', async ({ request }) => {
    const response = await request.get('/arrest-proxy?latitude=40.7128&longitude=-74.0060&granularity=national');
    expect(response.ok()).toBeTruthy();
    const body = await response.json();
    expect(body).toHaveProperty('success', true);
    expect(body).toHaveProperty('data');
    expect(body).toHaveProperty('granularity', 'national');
    expect(body).toHaveProperty('coordinates');
    expect(body.coordinates).toHaveProperty('latitude', 40.7128);
    expect(body.coordinates).toHaveProperty('longitude', -74.0060);
  });

  // Test valid state level query and check if the data is returned
  // Gets all arrests in Rhode Island
  test('should return arrest data for valid state query', async ({ request }) => {
    const response = await request.get('/arrest-proxy?latitude=41.8246&longitude=-71.4142&granularity=state');
    expect(response.ok()).toBeTruthy();
    const body = await response.json();
    expect(body).toHaveProperty('success', true);
    expect(body).toHaveProperty('data');
    expect(body).toHaveProperty('granularity', 'state');
    expect(body).toHaveProperty('stateCode');
    expect(body).toHaveProperty('coordinates');
    expect(body.coordinates).toHaveProperty('latitude', 41.8246);
    expect(body.coordinates).toHaveProperty('longitude', -71.4142);
  });

  // Test valid state level query with different coordinates
  // Gets all arrests in California
  test('should return arrest data for California state query', async ({ request }) => {
    const response = await request.get('/arrest-proxy?latitude=37.7749&longitude=-122.4194&granularity=state');
    expect(response.ok()).toBeTruthy();
    const body = await response.json();
    expect(body).toHaveProperty('success', true);
    expect(body).toHaveProperty('data');
    expect(body).toHaveProperty('granularity', 'state');
    expect(body).toHaveProperty('stateCode');
    expect(body.stateCode).toBe('CA');
  });

  // Test agency level query and check if the data is returned
  // Gets all arrests in Rhode Island
  test('should return arrest data for valid agency query', async ({ request }) => {
    const response = await request.get('/arrest-proxy?latitude=41.8246&longitude=-71.4142&granularity=agency');
    expect(response.ok()).toBeTruthy();
    const body = await response.json();
    expect(body).toHaveProperty('success', true);
    expect(body).toHaveProperty('data');
    expect(body).toHaveProperty('granularity', 'agency');
    expect(body).toHaveProperty('stateCode');
    expect(body).toHaveProperty('oriCode');
    expect(body.oriCode).toMatch(/^[A-Z]{2}\d{7}$/);
    expect(body).toHaveProperty('coordinates');
    expect(body.coordinates).toHaveProperty('latitude', 41.8246);
    expect(body.coordinates).toHaveProperty('longitude', -71.4142);
    expect(body.data).toHaveProperty('rates');
    expect(body.data).toHaveProperty('actuals');
    expect(body.data).toHaveProperty('populations');
  });

  // Test invalid latitude and check if the error is returned
  test('should return 400 for invalid latitude', async ({ request }) => {
    const response = await request.get('/arrest-proxy?latitude=200&longitude=-74.0060&granularity=state');
    expect(response.status()).toBe(400);
    const body = await response.json();
    expect(body).toHaveProperty('error', 'Invalid parameters');
    expect(body).toHaveProperty('details');
  });

  // Test invalid longitude and check if the error is returned
  test('should return 400 for invalid longitude', async ({ request }) => {
    const response = await request.get('/arrest-proxy?latitude=40.7128&longitude=200&granularity=state');
    expect(response.status()).toBe(400);
    const body = await response.json();
    expect(body).toHaveProperty('error', 'Invalid parameters');
    expect(body).toHaveProperty('details');
  });

  // Test invalid granularity and check if the error is returned
  test('should return 400 for invalid granularity', async ({ request }) => {
    const response = await request.get('/arrest-proxy?latitude=40.7128&longitude=-74.0060&granularity=county');
    expect(response.status()).toBe(400);
    const body = await response.json();
    expect(body).toHaveProperty('error', 'Invalid parameters');
    expect(body).toHaveProperty('details');
  });

  // Test missing required parameters and check if the error is returned
  test('should return 400 for missing required parameters', async ({ request }) => {
    const response = await request.get('/arrest-proxy?latitude=41.8246&longitude=-71.4142');
    expect(response.status()).toBe(400);
    const body = await response.json();
    expect(body).toHaveProperty('error', 'Invalid parameters');
    expect(body).toHaveProperty('details');
  });
});

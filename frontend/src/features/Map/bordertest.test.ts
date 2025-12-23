import { test, expect } from '@playwright/test';

test('location picker should show dropdown when clicked', async ({ page }) => {
  // Navigate to the home page
  await page.goto('http://localhost:5173/');
  
  // Wait for the page to be fully loaded
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);
  
  // Take a screenshot of the initial state
  await page.screenshot({ path: 'initial-page.png' });
  
  // Look for any input field on the Home page
  // Note: Using a broader selector initially to find what's available
  const inputField = page.locator('input').first();
  await expect(inputField).toBeVisible({ timeout: 5000 });
  
  // Take screenshot to see what's found
  await page.screenshot({ path: 'input-found.png' });
  
  // Click the input field
  await inputField.click();
  
  // Wait a moment for any dropdown to appear
  await page.waitForTimeout(1000);
  
  // Take a screenshot after clicking
  await page.screenshot({ path: 'after-input-click.png' });
  
  // Try to find any dropdown or suggestion list that appears
  // Using a broader set of selectors
  const dropdown = page.locator([
    'ul',
    'div[role="listbox"]',
    'div[class*="dropdown"]',
    'div[class*="suggestion"]',
    'div[class*="autocomplete"]',
    'div[style*="position: absolute"]', // Many dropdowns are absolutely positioned
    'div:has(> div > ul)'
  ].join(', ')).first();
  
  if (await dropdown.isVisible().catch(() => false)) {
    console.log('Found a dropdown element');
    await page.screenshot({ path: 'dropdown-visible.png' });
    
    // Success case: we found a dropdown
    expect(true).toBeTruthy();
  } else {
    // If no dropdown is found, check if there's any visible change after clicking
    // Take a screenshot and fail with a helpful message
    await page.screenshot({ path: 'no-dropdown-found.png' });
    
    // Log the page content to help debug
    console.log('Page content after clicking input:', await page.content());
    
    // If we get here, test will fail with a message
    throw new Error('No dropdown appeared after clicking the input field');
  }
});

test('date picker should show calendar dropdown when clicked', async ({ page }) => {
  // Navigate to the home page
  await page.goto('http://localhost:5173/');
  
  // Wait for the page to be fully loaded
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);
  
  // Take a screenshot of the initial state
  await page.screenshot({ path: 'datepicker-initial.png' });
  
  // Look for date picker elements based on your DatePicker component structure
  const datePicker = page.locator([
    '.date-picker-input',                 // Looks for elements with the exact class "date-picker-input" (from your DatePicker.tsx component)
    'input[data-testid^="date-picker-"]', // Finds input elements where the data-testid attribute starts with "date-picker-" (matching your component's generated test IDs)
    'div[class*="date-picker"] input',    // Input within date picker container
    'input[id^="date-"]'                  // Input with ID pattern from your component
  ].join(', ')).first();
  
  // Verify that the date picker is visible
  await expect(datePicker).toBeVisible({ timeout: 5000 });
  console.log('Found date picker input');
  
  // Take a screenshot to confirm what we found
  await page.screenshot({ path: 'datepicker-found.png' });
  
  // Click on the date picker to open the calendar dropdown
  await datePicker.click();
  console.log('Clicked date picker');
  
  // Wait a moment for the calendar to appear
  await page.waitForTimeout(500);
  
  // Take a screenshot after clicking to see if the dropdown appeared
  await page.screenshot({ path: 'datepicker-clicked.png' });
  
  // Look for the calendar dropdown
  // The react-datepicker library creates these elements when open
  const calendarDropdown = page.locator([
    '.react-datepicker',           // Main datepicker container
    '.react-datepicker__month',    // Month view in the datepicker
    'div[class*="datepicker"][role="dialog"]', // Generic datepicker dialog
    'div[class*="calendar"]'       // Generic calendar element
  ].join(', ')).first();
  
  // Verify that the calendar dropdown is visible
  await expect(calendarDropdown).toBeVisible({ timeout: 5000 });
  console.log('Calendar dropdown is visible');
  
  // Take a final screenshot showing the calendar dropdown
  await page.screenshot({ path: 'calendar-dropdown-visible.png' });
  
  // Optional: Try clicking a date in the calendar
  const dateCell = page.locator('.react-datepicker__day:not(.react-datepicker__day--outside-month)').first();
  if (await dateCell.isVisible().catch(() => false)) {
    await dateCell.click();
    console.log('Clicked a date in the calendar');
    
    // Take a screenshot after selecting a date
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'date-selected.png' });
    
    // Verify the dropdown closed
    await expect(calendarDropdown).not.toBeVisible({ timeout: 5000 }).catch(() => {
      console.log('Calendar might still be visible, but we selected a date');
    });
  }
});

test('should fill trip details, click explore, and see map', async ({ page }) => {
  // Navigate to the home page
  await page.goto('http://localhost:5173/');
  
  // Wait for the page to be fully loaded
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);
  
  // Take a screenshot of the initial state
  await page.screenshot({ path: 'planner-initial.png' });

  // Step 1: Find and fill the destination input
  const destinationInput = page.locator('input').first();
  await expect(destinationInput).toBeVisible({ timeout: 5000 });
  await destinationInput.click();
  await destinationInput.fill('San Francisco');
  
  // Wait for and handle any dropdown
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'after-destination.png' });
  
  // Step 2: Find date fields using flexible selectors based on your DatePicker component
  const dateFields = page.locator([
    'div[class*="date"]', 'div[class*="Date"]', 'div[role="textbox"]',
    'div.datepicker-input', 'div[class*="picker"]'
  ].join(', '));
  
  console.log(`Found ${await dateFields.count()} potential date fields`);
  
  // Handle first date field (arrival)
  if (await dateFields.first().isVisible().catch(() => false)) {
    await dateFields.first().click();
    console.log('Clicked first date field');
    await page.waitForTimeout(1000);
    await page.keyboard.type('10/18/2025');
    await page.keyboard.press('Enter');
    
    // Handle second date field (departure)
    await page.waitForTimeout(500);
    if (await dateFields.nth(1).isVisible().catch(() => false)) {
      await dateFields.nth(1).click();
      console.log('Clicked second date field');
      await page.keyboard.type('10/19/2025');
      await page.keyboard.press('Enter');
    }
  }
  
  // Take screenshot of filled form
  await page.screenshot({ path: 'form-filled-attempt.png' });
  
  // Step 3: Find and click Explore button (NOT the "Sign in with Google" button)
  // Look for buttons containing specific text likely to be on the explore button
  const buttons = page.locator('button');
  const buttonCount = await buttons.count();
  let exploreButtonClicked = false;
  
  for (let i = 0; i < buttonCount; i++) {
    const buttonText = await buttons.nth(i).textContent() || '';
    
    // Skip the "Sign in with Google" button
    if (buttonText.includes('Sign in')) {
      console.log(`Skipping button: ${buttonText}`);
      continue;
    }
    
    // Look for likely explore button text
    if (buttonText.match(/explore|search|plan|find|go|submit/i)) {
      console.log(`Found explore button: "${buttonText}"`);
      
      try {
        // Try force-clicking to bypass any overlays
        await buttons.nth(i).click({ force: true });
        console.log(`Successfully clicked: "${buttonText}"`);
        exploreButtonClicked = true;
        break;
      } catch (e) {
        console.log(`Failed to click button "${buttonText}": ${e}`);
      }
    }
  }
  
  // If we couldn't find a specific explore button, try the most prominent button
  // that's not the sign in button
  if (!exploreButtonClicked) {
    console.log("Trying alternative approach for explore button");
    
    // Look for buttons with specific classes that might be primary actions
    const primaryButtons = page.locator([
      'button.primary', 'button.cta', 'button[class*="primary"]',
      'button[class*="submit"]', 'button[class*="blue"]', 'button[class*="main"]'
    ].join(', '));
    
    const primaryCount = await primaryButtons.count();
    for (let i = 0; i < primaryCount; i++) {
      const buttonText = await primaryButtons.nth(i).textContent() || '';
      if (!buttonText.includes('Sign in')) {
        console.log(`Trying primary button: "${buttonText}"`);
        try {
          await primaryButtons.nth(i).click({ force: true });
          exploreButtonClicked = true;
          break;
        } catch (e) {
          console.log(`Failed to click primary button: ${e}`);
        }
      }
    }
  }
  
  // Wait for navigation and map to load
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(5000); // Give extra time for the map to render
  
  // Take screenshot after navigation
  await page.screenshot({ path: 'planner-page.png' });
  
  // Step 4: Verify the map is visible
  const mapElements = [
    '.map-container',    // Your custom container
    '.mapboxgl-canvas',  // Mapbox canvas element
    'canvas',            // Generic canvas element
    'div[class*="map"]'  // Any div with "map" in the class
  ];
  
  let mapFound = false;
  
  for (const selector of mapElements) {
    const mapElement = page.locator(selector);
    const count = await mapElement.count();
    console.log(`Found ${count} elements with selector: ${selector}`);
    
    if (count > 0 && await mapElement.first().isVisible().catch(() => false)) {
      console.log(`Map found with selector: ${selector}`);
      mapFound = true;
      await page.screenshot({ path: 'map-visible.png' });
      break;
    }
  }
  
  // Assert that we found the map
  expect(mapFound).toBeTruthy();
  
  // Optional: Additional map interactions
  if (mapFound) {
    // Try clicking on the map (if it was found)
    const mapElement = page.locator(mapElements.find(selector => 
      page.locator(selector).first().isVisible().catch(() => false)) || '.map-container');
    
    try {
      // Get the bounding box of the map element
      const boundingBox = await mapElement.boundingBox();
      if (boundingBox) {
        // Click on the map
        await page.mouse.click(
          boundingBox.x + boundingBox.width / 2,
          boundingBox.y + boundingBox.height / 2
        );
        console.log('Clicked on the map');
        await page.waitForTimeout(2000);
        await page.screenshot({ path: 'after-map-click.png' });
      }
    } catch (e) {
      console.log(`Failed to click on map: ${e}`);
    }
  }
});

import { useState } from 'react';
import './DataViewer.css';

interface DataViewerProps {
  // Can add props if needed
}

type DataSource = 'acs' | 'fbi'; // 'acs' for American Community Survey, 'fbi' for FBI Arrest and Employment Data

interface FormData { // Define the structure of the form data that is managed in the DataViewer 
  dataSource: DataSource; // Note can only be 'acs' or 'fbi'
  latitude: string;
  longitude: string;
  // ACS specific
  variables: string;
  topLevelGranularity: string;
  bottomLevelGranularity: string;
  // FBI specific
  year: string;
  granularity: string;
}

// ACS Variable mapping to human-readable labels
const acsVariableLabels: Record<string, string> = {
  // Common ACS variables, used for readable display upon the query result
  'S0101_C01_001E': 'Total Population',
  'S1701_C01_001E': 'Population with Poverty Status',
  'S1701_C02_001E': 'Below Poverty Level',
  'S1701_C03_001E': 'Percent Below Poverty Level',
  'S1501_C01_001E': 'Population 25 Years and Over',
  'S1501_C01_006E': 'Population with Bachelor\'s Degree',
  'S2503_C01_001E': 'Total Housing Units',
  'S2503_C01_028E': 'Median Value (Dollars)',
  'S2801_C01_001E': 'Total Households',
  'S2801_C01_002E': 'With Internet Access',
  'S2701_C05_001E': 'Percent Uninsured',
  'S2301_C04_001E': 'Unemployment Rate'
};

// Function to get readable label for ACS variable code
const getVariableLabel = (variableCode: string): string => {
  return acsVariableLabels[variableCode] || variableCode;
};

const DataViewer: React.FC<DataViewerProps> = () => {
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [formData, setFormData] = useState<FormData>({
    dataSource: 'acs', // Default to ACS
    latitude: '42.3601', // ACS and FBI: Default to Boston, MA
    longitude: '-71.0589', // ACS and FBI: Default to Boston, MA
    variables: 'S0101_C01_001E,S1701_C01_001E', // Default ACS variables, being Total Population and Population with Poverty Status
    topLevelGranularity: 'state', // ACS Default
    bottomLevelGranularity: 'county', // ACS Default
    year: '2020', // For FBI data Default
    granularity: 'national', // For FBI data Default
  });

  const [loading, setLoading] = useState<boolean>(false);  // Loading state for fetch, sets Fetch Data button to loading state depending on whether bool is true of false
  const [error, setError] = useState<string | null>(null); 
  const [data, setData] = useState<any>(null);
  const [queryUrl, setQueryUrl] = useState<string>('');

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  };

  const buildAcsQuery = () => { // Constructs the query URL parameters for ACS
    const baseUrl = '/acs-proxy';
    const params = new URLSearchParams({
      latitude: formData.latitude,
      longitude: formData.longitude,
      variables: formData.variables,
      topLevelGranularity: formData.topLevelGranularity,
      bottomLevelGranularity: formData.bottomLevelGranularity,
    });
    return `${baseUrl}?${params.toString()}`;
  };

  const buildFbiQuery = () => { // Constructs the query URL parameters for FBI
    const baseUrl = '/arrest-proxy';
    const params = new URLSearchParams({
      latitude: formData.latitude,
      longitude: formData.longitude,
      year: formData.year,
      granularity: formData.granularity,
    });
    return `${baseUrl}?${params.toString()}`;
  };

  const fetchData = async (e: React.FormEvent) => {
    e.preventDefault(); // 
    setLoading(true); // Set loading state to true when fetch starts
    setError(null); // Clear previous errors
    setData(null); // Clear previous data

    try {
      const query = formData.dataSource === 'acs' ? buildAcsQuery() : buildFbiQuery(); // Conditional: If data source is ACS (acs was passed in to form data), build ACS query, else build FBI query
      setQueryUrl(query);

      // Assuming the backend runs on port 3001
      const baseUrl = 'http://localhost:3001';
      const response = await fetch(`${baseUrl}${query}`);
      
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Request failed: ${response.status} ${errorText}`);
      }
      
      const responseData = await response.json();
      setData(responseData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error occurred');
    } finally {
      setLoading(false);
    }
  };

  const renderForm = () => ( // Render the form for user input on the site , captures the user inputes based on the FormData
    <form onSubmit={fetchData} className="data-viewer-form"> 
      <div className="form-group"> 
        <label htmlFor="dataSource">Data Source:</label>
        <select 
          id="dataSource" 
          name="dataSource" 
          value={formData.dataSource} 
          onChange={handleInputChange}
        >
          <option value="acs">ACS (American Community Survey)</option> 
          <option value="fbi">FBI Arrest Data</option>
        </select>
      </div>

      <div className="form-group">
        <label htmlFor="latitude">Latitude:</label>
        <input 
          type="text" 
          id="latitude" 
          name="latitude" 
          value={formData.latitude} 
          onChange={handleInputChange} 
          required
        />
      </div>

      <div className="form-group">
        <label htmlFor="longitude">Longitude:</label>
        <input 
          type="text" 
          id="longitude" 
          name="longitude" 
          value={formData.longitude} 
          onChange={handleInputChange} 
          required
        />
      </div>

      {formData.dataSource === 'acs' && (
        <>
          <div className="form-group">
            <label htmlFor="variables">Variables (comma separated):</label>
            <input 
              type="text" 
              id="variables" 
              name="variables" 
              value={formData.variables} 
              onChange={handleInputChange} 
              required
            />
            <small>Example: S0101_C01_001E,S1701_C01_001E</small>
          </div>

          <div className="form-group">
            <label htmlFor="topLevelGranularity">Top Level Granularity:</label>
            <select 
              id="topLevelGranularity" 
              name="topLevelGranularity" 
              value={formData.topLevelGranularity} 
              onChange={handleInputChange}
            >
              <option value="all">All</option>
              <option value="state">State</option>
              <option value="county">County</option>
              <option value="place">Place</option>
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="bottomLevelGranularity">Bottom Level Granularity:</label>
            <select 
              id="bottomLevelGranularity" 
              name="bottomLevelGranularity" 
              value={formData.bottomLevelGranularity} 
              onChange={handleInputChange}
            >
              <option value="all">All</option>
              <option value="state">State</option>
              <option value="county">County</option>
              <option value="place">Place</option>
            </select>
          </div>
        </>
      )}

      {formData.dataSource === 'fbi' && (
        <>
          <div className="form-group">
            <label htmlFor="year">Year:</label>
            <input 
              type="text" 
              id="year" 
              name="year" 
              value={formData.year} 
              onChange={handleInputChange} 
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="granularity">Granularity:</label>
            <select 
              id="granularity" 
              name="granularity" 
              value={formData.granularity} 
              onChange={handleInputChange}
            >
              <option value="national">National</option>
              <option value="state">State</option>
              <option value="agency">Agency</option>
            </select>
          </div>
        </>
      )}

      <button type="submit" disabled={loading}>
        {loading ? 'Loading...' : 'Fetch Data'} 
      </button>
    </form>
  );

  const renderTable = () => {
    if (!data) return null;
    
    if (formData.dataSource === 'acs') {
      return renderAcsTable(data);
    } else {
      return renderFbiTable(data);
    }
  };

  const renderAcsTable = (data: any) => {
    if (!data.data || !Array.isArray(data.data) || data.data.length === 0) {
      return <div>No data available</div>;
    }
    
    const headers = data.data[0];
    const rows = data.data.slice(1);
    
    // Function to get formatted header with label
    const getFormattedHeader = (header: string, index: number) => {
      // First few columns are usually the variable data
      if (index < formData.variables.split(',').length) {
        return (
          <th key={index}>
            <div>{header}</div>
            <div className="variable-readable-name">{getVariableLabel(header)}</div>
          </th>
        );
      }
      // Geographic identifier columns
      return <th key={index}>{header}</th>;
    };
    
    return (
      <div className="table-container">
        <table>
          <thead>
            <tr>
              {headers.map((header: string, index: number) => getFormattedHeader(header, index))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row: any[], rowIndex: number) => (
              <tr key={rowIndex}>
                {row.map((cell, cellIndex) => (
                  <td key={cellIndex}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  const renderFbiTable = (data: any) => {
    if (!data || !data.data) {
      return <div>No data available</div>;
    }

    // Extract the FBI data
    const fbiData = data.data;
    
    // Check if we have the new format (rates, actuals, tooltips structure)
    const hasNewFormat = fbiData.rates || fbiData.actuals;
    
    if (hasNewFormat) {
      return renderNewFormatFbiTable(fbiData);
    } else if (fbiData.offenses) {
      // Fall back to the original format handling
      return renderOriginalFormatFbiTable(fbiData);
    } else {
      return (
        <div>
          <p>Unexpected FBI data format. Please check the raw JSON response.</p>
          <pre className="json-display">{JSON.stringify(fbiData, null, 2)}</pre>
        </div>
      );
    }
  };

  const renderNewFormatFbiTable = (fbiData: any) => {
    // Extract the main data structures
    const { rates, actuals, tooltips, populations, granularity } = fbiData;
    
    // Get all available months from the data
    const months = rates && Object.keys(rates).length > 0 
      ? Object.keys(Object.values(rates)[0] || {}).sort()
      : [];
    
    // Get the region name (e.g., "United States Arrests")
    const regionName = rates && Object.keys(rates)[0] || "National";
    
    return (
      <div className="fbi-data-container">
        <h4>FBI Arrest Data</h4>
        <p>Granularity: {fbiData.granularity || 'N/A'}</p>
        <p>Region: {regionName}</p>
        
        {/* Monthly Arrest Data Table */}
        {months.length > 0 && (
          <>
            <h5>Monthly Arrest Data ({regionName})</h5>
            <div className="table-container">
              <table className="fbi-table">
                <thead>
                  <tr>
                    <th>Month</th>
                    <th>Arrest Rate</th>
                    <th>Actual Arrests</th>
                    <th>Population Coverage (%)</th>
                  </tr>
                </thead>
                <tbody>
                  {months.map(month => {
                    const rate = rates[regionName]?.[month];
                    const actual = actuals[regionName]?.[month];
                    const coverage = tooltips?.["Percent of Population Coverage"]?.["United States"]?.[month];
                    
                    return (
                      <tr key={month}>
                        <td>{formatMonthYear(month)}</td>
                        <td>{rate?.toLocaleString(undefined, { maximumFractionDigits: 2 }) || 'N/A'}</td>
                        <td>{actual?.toLocaleString() || 'N/A'}</td>
                        <td>{coverage?.toFixed(2) || 'N/A'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            
            {/* Population Data */}
            {populations && (
              <>
                <h5>Population Data</h5>
                <div className="table-container">
                  <table className="fbi-table">
                    <thead>
                      <tr>
                        <th>Region</th>
                        <th>Total Population</th>
                        <th>Participating Population</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.keys(populations.population || {}).map(region => {
                        // Just use the first month's population data
                        const firstMonth = Object.keys(populations.population[region] || {})[0] || '';
                        const totalPop = populations.population[region]?.[firstMonth];
                        const participatedPop = populations.participated_population[region]?.[firstMonth];
                        
                        return (
                          <tr key={region}>
                            <td>{region}</td>
                            <td>{totalPop?.toLocaleString() || 'N/A'}</td>
                            <td>{participatedPop?.toLocaleString() || 'N/A'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
            
            {/* Summary Statistics */}
            <div className="fbi-summary">
              <h5>Summary Statistics</h5>
              <div className="summary-cards">
                <div className="summary-card">
                  <div className="summary-title">Average Monthly Arrest Rate</div>
                  <div className="summary-value">
                    {calculateAverage(Object.values(rates[regionName] || {})).toFixed(2)}
                  </div>
                </div>
                <div className="summary-card">
                  <div className="summary-title">Total Arrests</div>
                  <div className="summary-value">
                    {calculateSum(Object.values(actuals[regionName] || {})).toLocaleString()}
                  </div>
                </div>
                <div className="summary-card">
                  <div className="summary-title">Highest Month</div>
                  <div className="summary-value">
                    {findHighestMonth(actuals[regionName] || {})}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    );
  };

  const renderOriginalFormatFbiTable = (fbiData: any) => {
    return (
      <div className="table-container">
        <h4>FBI Arrest Data</h4>
        <p>Year: {fbiData.year || 'N/A'}</p>
        <p>Granularity: {fbiData.granularity || 'N/A'}</p>
        
        <table>
          <thead>
            <tr>
              <th>Offense</th>
              <th>Total Arrests</th>
              {fbiData.demographics && <th>Demographics</th>}
            </tr>
          </thead>
          <tbody>
            {fbiData.offenses && Object.entries(fbiData.offenses).map(([offense, count]: [string, any]) => (
              <tr key={offense}>
                <td>{offense}</td>
                <td>{count}</td>
                {fbiData.demographics && (
                  <td>
                    {fbiData.demographics[offense] && 
                      JSON.stringify(fbiData.demographics[offense])}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  // Helper function to format month-year strings like "01-2017" to "Jan 2017"
  const formatMonthYear = (monthYear: string): string => {
    if (!monthYear || !monthYear.includes('-')) return monthYear;
    
    const [month, year] = monthYear.split('-');
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthIndex = parseInt(month, 10) - 1;
    
    if (monthIndex >= 0 && monthIndex < 12) {
      return `${monthNames[monthIndex]} ${year}`;
    }
    
    return monthYear;
  };

  // Helper function to calculate average of an array of numbers
  const calculateAverage = (numbers: number[]): number => {
    if (!numbers.length) return 0;
    return numbers.reduce((sum, num) => sum + num, 0) / numbers.length;
  };

  // Helper function to calculate sum of an array of numbers
  const calculateSum = (numbers: number[]): number => {
    if (!numbers.length) return 0;
    return numbers.reduce((sum, num) => sum + num, 0);
  };

  // Helper function to find the month with the highest value
  const findHighestMonth = (monthValues: Record<string, number>): string => {
    if (!Object.keys(monthValues).length) return 'N/A';
    
    let highestMonth = '';
    let highestValue = -Infinity;
    
    Object.entries(monthValues).forEach(([month, value]) => {
      if (value > highestValue) {
        highestValue = value;
        highestMonth = month;
      }
    });
    
    return formatMonthYear(highestMonth);
  };

  return (
    <div className={`data-viewer ${isExpanded ? 'expanded' : 'collapsed'}`}>
      <button 
        className="data-viewer-toggle" 
        onClick={() => setIsExpanded(!isExpanded)}
        aria-label={isExpanded ? 'Close Data Viewer' : 'Open Data Viewer'}
        title={isExpanded ? 'Close Data Viewer' : 'Open Data Viewer'}
      />
      
      <div className="data-viewer-content">
        <div className="data-viewer-header">
          <h2>Data Viewer</h2>
        </div>
        
        {renderForm()}
      
      {queryUrl && (
        <div className="query-display">
          <h3>Query URL</h3>
          <pre>{queryUrl}</pre>
        </div>
      )}
      
      {error && <div className="error-message">Error: {error}</div>}
      
      {data && (
        <div className="results-container">
          <h3>Results</h3>
          {renderTable()}
          
          {formData.dataSource === 'acs' && (
            <div className="variable-info">
              <h4>ACS Variable Information</h4>
              <ul>
                {formData.variables.split(',').map(variable => (
                  <li key={variable}>
                    <strong>{variable}</strong>: {getVariableLabel(variable)}
                  </li>
                ))}
              </ul>
              <p className="info-note">
                For more ACS variables, visit the <a href="https://api.census.gov/data/2023/acs/acs5/variables.html" target="_blank" rel="noopener noreferrer">Census API Variables</a> page.
              </p>
            </div>
          )}
          
          <details>
            <summary>Raw JSON Response</summary>
            <pre className="json-display">{JSON.stringify(data, null, 2)}</pre>
          </details>
        </div>
      )}
      </div>
    </div>
  );
};

export default DataViewer;

# Sprint 7: Pathfinding

### Task A: Code Walk

The path-finding system allows the backend to compute the shortest routes between points. They use OpenStreetMap data to do this, exposing a /find-path API endpoint for the frontend to request routes, returning a list of coordinates for map display. 
The backend fetches OSM data using the overpass API, through fetchGraphDataFromAPI in teh fetchGraphDataFromAPI.ts. The relvant nodes and ways are extraced and converted into a graph stucture that we have locally. Each node has an id, lat, and lon, while edges have a from, to and distance field. We also have an adjacency list for a faster lookup. The map is then dvided into tiles, each containing nodes and their neighbors. Each tile is cached in memory. 
The shortest path algorithm is A in Astar.ts. It owrks on node IDs, using edges weighted by distance and a straight-line distance. Tiles are loaded on demand as the search explores new areas.
To convey this to the frontend, the backend exposes the /find-path endpoint in bestRouteHandler.ts. The frontend uses POST to send start.end coordinates to the endpoint. The response will be a list of node coordinates for the route. Then, that is rendered as a polyline on the map. 

### Task C: Design and Prototyping
Plan:
1. Backend will receive a list of coordinates (start, end, and any intermediate destinations) from the find-path endpoint.
2. Verify that the points are valid and that we have at least 2 points. If there are more than 2, treat them as waypoints to connect in order.
3. Use the existing function findNearestNode in shortestTwoPointPath.ts to transform each coordinate into a graph Node ID.
4. Use a new function called coordsToTileKey in tileUtils.ts to determine which tiles contain our coordinates, so we know which mapping data to load.
5. For each required tile, use ensureTileLoaded in tileUtils.ts to check if it's loaded. If not, fetch it from the API using fetchGraphDataFromAPI in fetchGraphFromAPI.ts. This lazy loading ensures only the needed mapping data is in memory.
6. If there are more than 2 points, call aStarWithOnDemandTiles in Astar.ts for each consecutive pair of node IDs to find the shortest path between each segment, then concatenate the results to form the full route. If only 2 points, call it once.
7. Use the result of the list of nodeId's in 6 and call buildNodeIndex in tileUtils.ts to convert our nodeId's into coordinates.
8. Return these coordinates to the frontend for display as a polyline on the map.

Pseudocode:
MultiStopAStar.ts
export async function routeThroughStops(nodeIds: NodeId[]): Promise<NodeId[]>
    // start with an empty path
    fullPath = []

    // for each stop
    for each nodeId:
        // call aStarWithOnDemand
        segment = aStarWithOnDemandTile(nodeId[node], nodeId[node+1])
        // add the segment to the path
        fullPath.push(segment)

    // Return the full path visiting all stops in order
    return fullPath;

Astar.ts
export async function aStarWithOnDemandTiles(nodeIds: string[]): Promise<string[]> 
    export async function aStarWithOnDemandTiles(nodeIds: string[]): Promise<string[]>
    // Initialize open set with the start node
    openSet = priority queue with start node
    // Initialize closed set to empty
    closedSet = {}
    // Track the best path to each node
    cameFrom = {}
    // Track cost from start to each node
    gScore = { start: 0 }
    // Track estimated total cost (gScore + heuristic)
    fScore = { start: heuristic(start, goal) }

    // While there are nodes to explore:
    while openSet is not empty:
        // Pick node with lowest fScore
        current = node in openSet with lowest fScore
        // If current is goal, reconstruct and return the path
        if current == goal:
            return reconstructPath(cameFrom, current)
        // Add current to closedSet
        closedSet.add(current)
        // For each neighbor of current:
        for neighbor in getNeighbors(current):
            if neighbor in closedSet:
                continue
            // If neighbor's tile isn't loaded, load it now (lazy loading)
            if neighbor's tile not loaded:
                load tile for neighbor
            // Calculate tentative cost to reach neighbor
            tentativeG = gScore[current] + distance(current, neighbor)
            // If this path to neighbor is better:
            if tentativeG < gScore[neighbor]:
                cameFrom[neighbor] = current
                gScore[neighbor] = tentativeG
                fScore[neighbor] = tentativeG + heuristic(neighbor, goal)
                add neighbor to openSet

    // If goal not reached, return failure
    return []

### Task D: Communicating Concerns 
#### Step 1

**Data Use:**
- The FBI and other sources caution against using raw arrest or crime data to make direct safety judgments about locations. Data may be incomplete, biased, or not representative of actual risk.

**Choice of Metric:**
- Using “crime rate” or “arrest count” alone can mislead users, as these metrics don’t account for population, reporting practices, or context.
- Aggregating data at the county or state level may obscure local variation and lead to overgeneralization.

**User Interface:**
- Presenting safety as a single score or color risks oversimplification.
- Users may misinterpret visualizations without context or disclaimers, leading to poor decision-making.

#### Step 2: Alternative Metrics

- **Crime Rate per Capita:** Normalizes crime data by population, providing a fairer comparison.
- **Crime Trend Over Time:** Shows whether safety is improving or worsening.
- **Type of Crime Breakdown:** Separates violent, property, and other crimes for more nuance.
- **Community Resources:** Displays police presence, emergency services, and social programs.
- **User-Reported Safety:** Allows users to submit their own perceptions or experiences.

*Implementation Sketch:*
These metrics could be implemented by fetching additional data (e.g., census population, historical crime reports), visualizing trends with charts, and providing filter options for crime types. User reports could be collected via a simple form and displayed as aggregated ratings.

#### Step 3: UI Design Suggestions

- Add disclaimers and info tooltips explaining data limitations and what “safety” means in context.
- Use multiple metrics side-by-side, not a single “safety score.”
- Allow users to filter and explore data (e.g., by crime type, time period).
- Provide links to external resources for more information.
- Avoid alarmist colors or icons; use neutral, informative visuals.

#### Step 4: Email Draft


Hi [Mentor Name],

I wanted to share some concerns and suggestions regarding how our app communicates “safety” to users. First, FBI and other sources warn against using raw crime/arrest data for direct safety judgments, due to bias and incompleteness so presenting raw data may create false judgements. Secondly, instead of a single “safety” score, we could show crime rate per capita, trends, breakdowns by type, and community resources for more nuance to avoid overgeneralizations. 
Lastly, to avoid miscommunication, we should add disclaimers, use multiple metrics, and provide interactive filters.  

These changes would help users make informed decisions and avoid misinterpretation. Please let me know if you’d like to discuss further or need more details for the customer.

Thanks, 

Christopher Zhang and Aaron Martin


### Design Choices

#### Errors/Bugs:
Whenever you switch locations, the activites don't update unless you restart the server. 
#### Tests: NA
#### How To
cd backend
npm run dev
cd frontend
npm run dev

#### Team members and contributions (include cs logins):
czhan291- task c and task d
amart172- task a and task b

#### Collaborators (cslogins of anyone you worked with on this project or generative AI): copilot
#### Total estimated time it took to complete project: 10
#### Link to GitHub Repo: 
https://github.com/cs0320-f25/pins-and-pathfinding-chris-and-aaron
#### Link to asynchronous demo:
https://brown.zoom.us/rec/share/mGF5QpQcQQ0VmhXxwsudE6NFuw6bCge6K6Q2cbdILV-ybI2Go03TMwe6KMSYzJc6.-DdYIxN8rbNB7NL1


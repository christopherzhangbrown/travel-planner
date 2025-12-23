import { describe, it, expect, beforeEach } from "vitest";
import { aStarWithOnDemandTiles, euclideanHeuristic, haversineHeuristic } from "../Astar.js";
import { graphCache } from "../../globalVariables.js";
import { GraphTile } from "../graphSchema.js";
import { 
  checkPathEndpoints, 
  checkPathConnectivity,
  checkPathAcyclic,
  checkPathProperties, 
  calculatePathCost,
  PathfindingInput 
} from "../pathProperties.js";

describe("A* Pathfinding Algorithm", () => {
  // Set up a simple test graph before each test
  beforeEach(() => {
    // Clear the graph cache
    Object.keys(graphCache).forEach(key => delete graphCache[key]);

    // Create a simple test graph:
    //   A --- B --- C
    //   |     |     |
    //   D --- E --- F
    //   |     |     |
    //   G --- H --- I
    
    const testTile: GraphTile = {
      tileKey: "test_tile",
      nodes: [
        { id: "A", lat: 0.0, lon: 0.0 },
        { id: "B", lat: 0.0, lon: 1.0 },
        { id: "C", lat: 0.0, lon: 2.0 },
        { id: "D", lat: 1.0, lon: 0.0 },
        { id: "E", lat: 1.0, lon: 1.0 },
        { id: "F", lat: 1.0, lon: 2.0 },
        { id: "G", lat: 2.0, lon: 0.0 },
        { id: "H", lat: 2.0, lon: 1.0 },
        { id: "I", lat: 2.0, lon: 2.0 },
      ],
      neighbors: {
        A: [{ id: "B", weight: 100 }, { id: "D", weight: 100 }],
        B: [{ id: "A", weight: 100 }, { id: "C", weight: 100 }, { id: "E", weight: 100 }],
        C: [{ id: "B", weight: 100 }, { id: "F", weight: 100 }],
        D: [{ id: "A", weight: 100 }, { id: "E", weight: 100 }, { id: "G", weight: 100 }],
        E: [{ id: "B", weight: 100 }, { id: "D", weight: 100 }, { id: "F", weight: 100 }, { id: "H", weight: 100 }],
        F: [{ id: "C", weight: 100 }, { id: "E", weight: 100 }, { id: "I", weight: 100 }],
        G: [{ id: "D", weight: 100 }, { id: "H", weight: 100 }],
        H: [{ id: "E", weight: 100 }, { id: "G", weight: 100 }, { id: "I", weight: 100 }],
        I: [{ id: "F", weight: 100 }, { id: "H", weight: 100 }],
      },
    };

    graphCache["test_tile"] = testTile;
  });

  it("should find a path between two connected nodes (PBT)", async () => {
    const path = await aStarWithOnDemandTiles(["A", "I"]);
    
    const input: PathfindingInput = {
      graph: graphCache,
      startNode: "A",
      endNode: "I"
    };
    
    // Property-based checks: all 3 efficiently-checkable properties
    expect(checkPathEndpoints(input, path)).toBe(true);
    expect(checkPathConnectivity(input, path)).toBe(true);
    expect(checkPathAcyclic(input, path)).toBe(true);
    
    // Combined check (includes all 3 properties)
    expect(checkPathProperties(input, path)).toBe(true);
    
    // Hard-coded optimal cost for this specific test case
    const cost = calculatePathCost(graphCache, path);
    expect(cost).toBe(400); // Manually verified: 4 edges × 100 weight
  });

  it("should return the correct path for adjacent nodes (PBT)", async () => {
    const path = await aStarWithOnDemandTiles(["A", "B"]);
    
    const input: PathfindingInput = {
      graph: graphCache,
      startNode: "A",
      endNode: "B"
    };
    
    // Check all 3 efficiently-checkable properties
    expect(checkPathProperties(input, path)).toBe(true);
    
    // For adjacent nodes, we can also check the specific path length
    expect(path.length).toBe(2);
    
    // Hard-coded optimal cost: should be the direct edge weight
    const cost = calculatePathCost(graphCache, path);
    expect(cost).toBe(100); // Manually verified: 1 edge × 100 weight
  });

  it("should find optimal path A to I (PBT)", async () => {
    const path = await aStarWithOnDemandTiles(["A", "I"]);
    
    const input: PathfindingInput = {
      graph: graphCache,
      startNode: "A",
      endNode: "I"
    };
    
    // Check all 3 efficiently-checkable properties
    expect(checkPathProperties(input, path)).toBe(true);
    
    // Hard-coded optimal cost: 4 edges minimum to reach I from A
    const cost = calculatePathCost(graphCache, path);
    expect(cost).toBe(400); // Manually verified: 4 edges × 100 weight
  });

  it("should return empty array if start node doesn't exist", async () => {
    const path = await aStarWithOnDemandTiles(["NONEXISTENT", "A"]);
    
    expect(path).toEqual([]);
  });

  it("should return empty array if goal node doesn't exist", async () => {
    const path = await aStarWithOnDemandTiles(["A", "NONEXISTENT"]);
    
    expect(path).toEqual([]);
  });

  it("should return empty array if less than 2 nodes provided", async () => {
    const path = await aStarWithOnDemandTiles(["A"]);
    
    expect(path).toEqual([]);
  });

  it("should work with custom heuristic function (PBT)", async () => {
    const path = await aStarWithOnDemandTiles(["A", "I"], haversineHeuristic);
    
    const input: PathfindingInput = {
      graph: graphCache,
      startNode: "A",
      endNode: "I"
    };
    
    // All 3 efficiently-checkable properties work regardless of heuristic
    expect(checkPathProperties(input, path)).toBe(true);
    
    // Hard-coded optimal cost should be same regardless of heuristic
    const cost = calculatePathCost(graphCache, path);
    expect(cost).toBe(400); // Manually verified: 4 edges × 100 weight
  });

  it("should handle same start and goal node (PBT)", async () => {
    const path = await aStarWithOnDemandTiles(["E", "E"]);
    
    const input: PathfindingInput = {
      graph: graphCache,
      startNode: "E",
      endNode: "E"
    };
    
    // Check all 3 efficiently-checkable properties - path should be just ["E"]
    expect(checkPathEndpoints(input, path)).toBe(true);
    expect(checkPathConnectivity(input, path)).toBe(true);
    expect(checkPathAcyclic(input, path)).toBe(true);
    
    // Hard-coded optimal cost: no movement required
    const cost = calculatePathCost(graphCache, path);
    expect(cost).toBe(0); // Manually verified: 0 edges
  });

  it("should find path in a disconnected region if one exists", async () => {
    // Add an isolated node
    graphCache["test_tile"].nodes.push({ id: "Z", lat: 5.0, lon: 5.0 });
    graphCache["test_tile"].neighbors["Z"] = [];
    
    const path = await aStarWithOnDemandTiles(["A", "Z"]);
    
    // Should return empty since Z is not connected
    expect(path).toEqual([]);
  });
});

describe("Property-Based Testing for A* (Step 2)", () => {
  // Set up the same test graph
  beforeEach(() => {
    Object.keys(graphCache).forEach(key => delete graphCache[key]);

    const testTile: GraphTile = {
      tileKey: "test_tile",
      nodes: [
        { id: "A", lat: 0.0, lon: 0.0 },
        { id: "B", lat: 0.0, lon: 1.0 },
        { id: "C", lat: 0.0, lon: 2.0 },
        { id: "D", lat: 1.0, lon: 0.0 },
        { id: "E", lat: 1.0, lon: 1.0 },
        { id: "F", lat: 1.0, lon: 2.0 },
        { id: "G", lat: 2.0, lon: 0.0 },
        { id: "H", lat: 2.0, lon: 1.0 },
        { id: "I", lat: 2.0, lon: 2.0 },
      ],
      neighbors: {
        A: [{ id: "B", weight: 100 }, { id: "D", weight: 100 }],
        B: [{ id: "A", weight: 100 }, { id: "C", weight: 100 }, { id: "E", weight: 100 }],
        C: [{ id: "B", weight: 100 }, { id: "F", weight: 100 }],
        D: [{ id: "A", weight: 100 }, { id: "E", weight: 100 }, { id: "G", weight: 100 }],
        E: [{ id: "B", weight: 100 }, { id: "D", weight: 100 }, { id: "F", weight: 100 }, { id: "H", weight: 100 }],
        F: [{ id: "C", weight: 100 }, { id: "E", weight: 100 }, { id: "I", weight: 100 }],
        G: [{ id: "D", weight: 100 }, { id: "H", weight: 100 }],
        H: [{ id: "E", weight: 100 }, { id: "G", weight: 100 }, { id: "I", weight: 100 }],
        I: [{ id: "F", weight: 100 }, { id: "H", weight: 100 }],
      },
    };

    graphCache["test_tile"] = testTile;
  });

  it("Property 1: checkPathEndpoints validates start and end nodes", async () => {
    const path = await aStarWithOnDemandTiles(["A", "I"]);
    
    const input: PathfindingInput = {
      graph: graphCache,
      startNode: "A",
      endNode: "I"
    };
    
    // The path should start at A and end at I
    expect(checkPathEndpoints(input, path)).toBe(true);
    
    // Hard-coded optimal cost
    const cost = calculatePathCost(graphCache, path);
    expect(cost).toBe(400);
  });

  it("Property 1: checkPathEndpoints rejects invalid start", () => {
    // Manually create an invalid path
    const invalidPath = ["B", "C", "F", "I"];
    
    const input: PathfindingInput = {
      graph: graphCache,
      startNode: "A",
      endNode: "I"
    };
    
    // Should fail because path starts at B, not A
    expect(checkPathEndpoints(input, invalidPath)).toBe(false);
  });

  it("Property 1: checkPathEndpoints rejects invalid end", () => {
    const invalidPath = ["A", "B", "C"];
    
    const input: PathfindingInput = {
      graph: graphCache,
      startNode: "A",
      endNode: "I"
    };
    
    // Should fail because path ends at C, not I
    expect(checkPathEndpoints(input, invalidPath)).toBe(false);
  });

  it("Property 2: checkPathConnectivity validates all edges exist", async () => {
    const path = await aStarWithOnDemandTiles(["A", "I"]);
    
    const input: PathfindingInput = {
      graph: graphCache,
      startNode: "A",
      endNode: "I"
    };
    
    // All consecutive nodes in the path should be connected
    expect(checkPathConnectivity(input, path)).toBe(true);
  });

  it("Property 2: checkPathConnectivity rejects disconnected path", () => {
    // Create a path with a non-existent edge
    const invalidPath = ["A", "C"]; // A and C are not directly connected
    
    const input: PathfindingInput = {
      graph: graphCache,
      startNode: "A",
      endNode: "C"
    };
    
    // Should fail because A->C edge doesn't exist
    expect(checkPathConnectivity(input, invalidPath)).toBe(false);
  });

  it("Property 2: checkPathConnectivity handles single-node paths", () => {
    const path = ["E"];
    
    const input: PathfindingInput = {
      graph: graphCache,
      startNode: "E",
      endNode: "E"
    };
    
    // A single-node path is trivially connected
    expect(checkPathConnectivity(input, path)).toBe(true);
  });

  it("Property 3: checkPathAcyclic validates all edges exist", async () => {
    const path = await aStarWithOnDemandTiles(["A", "I"]);
    
    const input: PathfindingInput = {
      graph: graphCache,
      startNode: "A",
      endNode: "I"
    };
    
    // All nodes in the path should be unique (no cycles)
    expect(checkPathAcyclic(input, path)).toBe(true);
  });

  it("Property 3: checkPathAcyclic rejects path with cycle", () => {
    // Create a path with a cycle (A appears twice)
    const invalidPath = ["A", "B", "E", "B", "C"]; // B appears twice
    
    const input: PathfindingInput = {
      graph: graphCache,
      startNode: "A",
      endNode: "C"
    };
    
    // Should fail because path contains a cycle
    expect(checkPathAcyclic(input, invalidPath)).toBe(false);
  });

  it("Property 3: checkPathAcyclic handles single-node paths", () => {
    const path = ["E"];
    
    const input: PathfindingInput = {
      graph: graphCache,
      startNode: "E",
      endNode: "E"
    };
    
    // A single-node path is trivially acyclic
    expect(checkPathAcyclic(input, path)).toBe(true);
  });

  it("Combined properties check for multiple paths", async () => {
    // Test several different start/end combinations with hard-coded optimal costs
    const testCases = [
      { start: "A", end: "B", cost: 100 },  // 1 edge
      { start: "A", end: "E", cost: 200 },  // 2 edges
      { start: "G", end: "I", cost: 200 },  // 2 edges
      { start: "C", end: "G", cost: 400 },  // 4 edges
    ];

    for (const testCase of testCases) {
      const path = await aStarWithOnDemandTiles([testCase.start, testCase.end]);
      
      const input: PathfindingInput = {
        graph: graphCache,
        startNode: testCase.start,
        endNode: testCase.end
      };
      
      // All paths should satisfy all 3 efficiently-checkable properties
      expect(checkPathEndpoints(input, path)).toBe(true);
      expect(checkPathConnectivity(input, path)).toBe(true);
      expect(checkPathAcyclic(input, path)).toBe(true);
      expect(checkPathProperties(input, path)).toBe(true);
      
      // Verify hard-coded optimal cost
      const actualCost = calculatePathCost(graphCache, path);
      expect(actualCost).toBe(testCase.cost);
    }
  });

  it("Helper: calculatePathCost computes correct total", () => {
    // A simple 3-node path: A -> B -> C
    const path = ["A", "B", "C"];
    const cost = calculatePathCost(graphCache, path);
    
    // Should be 200 (2 edges * 100 weight each)
    expect(cost).toBe(200);
  });

  it("Helper: calculatePathCost returns Infinity for invalid path", () => {
    // A path with non-existent edge
    const invalidPath = ["A", "C"];
    const cost = calculatePathCost(graphCache, invalidPath);
    
    // Should return Infinity because A->C doesn't exist
    expect(cost).toBe(Infinity);
  });

  it("Multiple shortest paths: all satisfy properties and have same cost", async () => {
    // In a grid graph, there can be multiple shortest paths with the same cost
    // For example, A to C can go A->B->C (length 3, cost 200)
    // The key insight: while the PATH may vary (relational), the COST doesn't!
    
    const path = await aStarWithOnDemandTiles(["A", "C"]);
    
    const input: PathfindingInput = {
      graph: graphCache,
      startNode: "A",
      endNode: "C"
    };
    
    // Whichever path A* returns, it should satisfy all 3 properties
    expect(checkPathProperties(input, path)).toBe(true);
    
    // Hard-coded optimal cost: all optimal paths have this same cost
    const cost = calculatePathCost(graphCache, path);
    expect(cost).toBe(200); // Manually verified: 2 edges × 100 weight
  });

  it("A* always produces acyclic paths", async () => {
    // Test multiple different queries to ensure no cycles are ever produced
    const queries = [
      ["A", "I"],
      ["G", "C"],
      ["B", "H"],
      ["D", "F"],
    ];
    
    for (const [start, end] of queries) {
      const path = await aStarWithOnDemandTiles([start, end]);
      const input: PathfindingInput = {
        graph: graphCache,
        startNode: start,
        endNode: end
      };
      
      // Every path should be acyclic
      expect(checkPathAcyclic(input, path)).toBe(true);
    }
  });
});

describe("Heuristic Functions", () => {
  const nodeIndex = {
    A: { lat: 0.0, lon: 0.0 },
    B: { lat: 0.0, lon: 1.0 },
    C: { lat: 1.0, lon: 1.0 },
  };

  it("euclideanHeuristic should calculate distance", () => {
    const dist = euclideanHeuristic("A", "B", nodeIndex);
    expect(dist).toBeGreaterThan(0);
    expect(typeof dist).toBe("number");
  });

  it("euclideanHeuristic should return Infinity for missing nodes", () => {
    const dist = euclideanHeuristic("A", "NONEXISTENT", nodeIndex);
    expect(dist).toBe(Infinity);
  });

  it("haversineHeuristic should calculate distance", () => {
    const dist = haversineHeuristic("A", "B", nodeIndex);
    expect(dist).toBeGreaterThan(0);
    expect(typeof dist).toBe("number");
  });

  it("haversineHeuristic should return Infinity for missing nodes", () => {
    const dist = haversineHeuristic("A", "NONEXISTENT", nodeIndex);
    expect(dist).toBe(Infinity);
  });

  it("euclidean and haversine should give similar results for nearby points", () => {
    const eucDist = euclideanHeuristic("A", "B", nodeIndex);
    const havDist = haversineHeuristic("A", "B", nodeIndex);
    
    // They should be in the same ballpark (within an order of magnitude)
    expect(Math.abs(eucDist - havDist) / eucDist).toBeLessThan(2);
  });
});

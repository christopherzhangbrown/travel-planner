import { describe, it, expect, beforeEach } from "vitest";
import { routeThroughStops } from "../multiStopAStar.js";
import { graphCache } from "../../globalVariables.js";
import { GraphTile } from "../graphSchema.js";

describe("Multi-Stop A* Routing", () => {
  beforeEach(() => {
    // Clear the graph cache
    Object.keys(graphCache).forEach(key => delete graphCache[key]);

    // Create a simple linear test graph:
    //   A --- B --- C --- D --- E --- F
    
    const testTile: GraphTile = {
      tileKey: "test_tile",
      nodes: [
        { id: "A", lat: 0.0, lon: 0.0 },
        { id: "B", lat: 0.0, lon: 1.0 },
        { id: "C", lat: 0.0, lon: 2.0 },
        { id: "D", lat: 0.0, lon: 3.0 },
        { id: "E", lat: 0.0, lon: 4.0 },
        { id: "F", lat: 0.0, lon: 5.0 },
      ],
      neighbors: {
        A: [{ id: "B", weight: 100 }],
        B: [{ id: "A", weight: 100 }, { id: "C", weight: 100 }],
        C: [{ id: "B", weight: 100 }, { id: "D", weight: 100 }],
        D: [{ id: "C", weight: 100 }, { id: "E", weight: 100 }],
        E: [{ id: "D", weight: 100 }, { id: "F", weight: 100 }],
        F: [{ id: "E", weight: 100 }],
      },
    };

    graphCache["test_tile"] = testTile;
  });

  it("should handle 2-stop route (basic A* call)", async () => {
    const path = await routeThroughStops(["A", "F"]);
    
    expect(path.length).toBeGreaterThan(0);
    expect(path[0]).toBe("A");
    expect(path[path.length - 1]).toBe("F");
  });

  it("should handle 3-stop route", async () => {
    const path = await routeThroughStops(["A", "C", "F"]);
    
    expect(path.length).toBeGreaterThan(0);
    expect(path[0]).toBe("A");
    expect(path[path.length - 1]).toBe("F");
    
    // Should contain intermediate stop C
    expect(path).toContain("C");
  });

  it("should handle 4-stop route", async () => {
    const path = await routeThroughStops(["A", "B", "D", "F"]);
    
    expect(path.length).toBeGreaterThan(0);
    expect(path[0]).toBe("A");
    expect(path[path.length - 1]).toBe("F");
    
    // Should contain all intermediate stops
    expect(path).toContain("B");
    expect(path).toContain("D");
  });

  it("should return empty array for less than 2 stops", async () => {
    const path = await routeThroughStops(["A"]);
    
    expect(path).toEqual([]);
  });

  it("should handle disconnected stops gracefully", async () => {
    // Add isolated node
    graphCache["test_tile"].nodes.push({ id: "Z", lat: 10.0, lon: 10.0 });
    graphCache["test_tile"].neighbors["Z"] = [];
    
    const path = await routeThroughStops(["A", "Z", "F"]);
    
    // Should fail to find complete path
    expect(path.length).toBeLessThan(3); // Won't reach all stops
  });

  it("should not duplicate nodes at connection points", async () => {
    const path = await routeThroughStops(["A", "C", "F"]);
    
    // Check that node C appears only once (not duplicated at join point)
    const cCount = path.filter(node => node === "C").length;
    expect(cCount).toBe(1);
  });

  it("should maintain correct order of stops", async () => {
    const path = await routeThroughStops(["A", "C", "E"]);
    
    const aIndex = path.indexOf("A");
    const cIndex = path.indexOf("C");
    const eIndex = path.indexOf("E");
    
    expect(aIndex).toBeLessThan(cIndex);
    expect(cIndex).toBeLessThan(eIndex);
  });

  it("should create a continuous path", async () => {
    const path = await routeThroughStops(["A", "C", "F"]);
    
    // Verify each consecutive pair is connected
    for (let i = 0; i < path.length - 1; i++) {
      const current = path[i];
      const next = path[i + 1];
      
      const neighbors = graphCache["test_tile"].neighbors[current];
      const isConnected = neighbors?.some(n => n.id === next);
      
      expect(isConnected).toBe(true);
    }
  });
});

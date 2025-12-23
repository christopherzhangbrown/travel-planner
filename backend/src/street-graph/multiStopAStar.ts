import { aStarWithOnDemandTiles, DistanceMetric } from "./Astar.js";

export type NodeId = string;

/**
 * Plan a route that visits multiple stops in order.
 *
 *   STUDENT NOTES:
 * - You are given an array of node IDs to visit, in order.
 * - You already wrote A* for two points, now think about how to
 *   reuse it to handle many points.
 *
 * @param nodeIds - ordered list of node IDs to route through
 * @param heuristic - optional distance metric for A* (defaults to Euclidean)
 * @returns a full path visiting each stop, as an array of node IDs
 */
export async function routeThroughStops(
  nodeIds: NodeId[],
  heuristic?: DistanceMetric
): Promise<NodeId[]> {
  // Validate input
  if (nodeIds.length < 2) {
    console.warn("routeThroughStops: Need at least 2 stops");
    return [];
  }

  // If only 2 stops, just call A* once
  if (nodeIds.length === 2) {
    return await aStarWithOnDemandTiles(nodeIds, heuristic);
  }

  // For multiple stops, chain A* calls together
  const fullPath: NodeId[] = [];

  for (let i = 0; i < nodeIds.length - 1; i++) {
    const start = nodeIds[i];
    const end = nodeIds[i + 1];

    console.log(`Finding path segment ${i + 1}/${nodeIds.length - 1}: ${start} -> ${end}`);

    // Find path between consecutive stops
    const segment = await aStarWithOnDemandTiles([start, end], heuristic);

    if (segment.length === 0) {
      console.error(`No path found between ${start} and ${end}`);
      // Return what we have so far, or empty if nothing
      return fullPath.length > 0 ? fullPath : [];
    }

    // Add segment to full path
    if (fullPath.length === 0) {
      // First segment: add all nodes
      fullPath.push(...segment);
    } else {
      // Subsequent segments: skip first node (it's the same as the last node of previous segment)
      fullPath.push(...segment.slice(1));
    }
  }

  console.log(`routeThroughStops: Complete path has ${fullPath.length} nodes`);
  return fullPath;
}

/**
 * Generate a stable React Flow edge identifier from source and target node IDs.
 */
export function generateEdgeId(source: string, target: string): string {
  return `edge_${source}_${target}`
}

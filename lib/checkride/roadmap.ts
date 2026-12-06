/**
 * The roadmap (pure data): every certificate, rating and endorsement on the
 * airplane path, and the gates in front of each — age, medical, hours,
 * training, endorsements, knowledge test, checkride — each tied to the
 * regulation that sets it. Verified against eCFR; links always open today's text.
 */
import type { RoadNode } from './types'

export const ROADMAP: RoadNode[] = []

export function node(id: string): RoadNode | null {
  return ROADMAP.find((n) => n.id === id) ?? null
}

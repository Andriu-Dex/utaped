import type { User } from '../shared/api'

export type Capability = 'ELABORATE' | 'REVIEW' | 'VALIDATE' | 'APPROVE'
export const ALL_CAPABILITIES: Capability[] = ['ELABORATE', 'REVIEW', 'VALIDATE', 'APPROVE']
export const CAPABILITY_LABELS: Record<Capability, string> = { ELABORATE: 'Elaborar', REVIEW: 'Revisar', VALIDATE: 'Validar', APPROVE: 'Aprobar' }

/** Accounts created before capabilities existed (or mocked without them) keep every function. */
export function capabilitiesOf(user: User): Capability[] {
  const flags: Record<Capability, boolean | undefined> = { ELABORATE: user.can_elaborate, REVIEW: user.can_review, VALIDATE: user.can_validate, APPROVE: user.can_approve }
  return ALL_CAPABILITIES.filter(capability => flags[capability] !== false)
}

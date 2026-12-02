import type { Account } from '../shared/api'

/** First given name and first surname, falling back to the full display name. */
export function shortName(account: Pick<Account, 'displayName' | 'firstNames' | 'lastNames'>) {
  const first = account.firstNames?.trim().split(/\s+/)[0], last = account.lastNames?.trim().split(/\s+/)[0]
  return first && last ? first + ' ' + last : account.displayName
}

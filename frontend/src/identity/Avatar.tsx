import type { Account } from '../shared/api'
import { shortName } from './accountName'

const palette = ['#175f94', '#0f7f73', '#7a4fb0', '#b45f1a', '#2f6f3e', '#a83f5a']

/** Initials avatar; the color is stable per account so people are recognizable across screens. */
export function Avatar({ account, size = 'regular' }: { account: Pick<Account, 'id' | 'displayName' | 'firstNames' | 'lastNames'>; size?: 'regular' | 'large' }) {
  const initials = shortName(account).split(/\s+/).slice(0, 2).map(word => word[0]?.toUpperCase() ?? '').join('')
  const hash = [...account.id].reduce((sum, character) => (sum * 31 + character.charCodeAt(0)) >>> 0, 7)
  return <span className={'avatar' + (size === 'large' ? ' avatar-large' : '')} style={{ background: palette[hash % palette.length] }} aria-hidden="true">{initials}</span>
}

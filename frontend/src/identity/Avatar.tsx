import type { Account } from '../shared/api'
import { shortName } from './accountName'

const palette = ['#175f94', '#0f7f73', '#7a4fb0', '#b45f1a', '#2f6f3e', '#a83f5a']

/** Initials with a stable color per account, or the photo. Only the signed-in account's photo is served (`/auth/profile/avatar`); other people fall back to initials. */
export function Avatar({ account, size = 'regular' }: { account: Pick<Account, 'id' | 'displayName' | 'firstNames' | 'lastNames' | 'avatarVersion'>; size?: 'regular' | 'large' }) {
  const className = 'avatar' + (size === 'large' ? ' avatar-large' : '')
  if (account.avatarVersion) return <img className={className + ' avatar-photo'} src={'/api/auth/profile/avatar?v=' + account.avatarVersion} alt="" />
  const initials = shortName(account).split(/\s+/).slice(0, 2).map(word => word[0]?.toUpperCase() ?? '').join('')
  const hash = [...account.id].reduce((sum, character) => (sum * 31 + character.charCodeAt(0)) >>> 0, 7)
  return <span className={className} style={{ background: palette[hash % palette.length] }} aria-hidden="true">{initials}</span>
}

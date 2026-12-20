import { invitePath, parseInvite } from './invite.js'

const KEY = 'santabridge.pending-invitation'

function safeInternalPath(value) {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return null
  try {
    const url = new URL(value, window.location.origin)
    if (url.origin !== window.location.origin) return null
    const code = url.pathname === '/join' ? parseInvite(url.hash) : null
    return code ? invitePath(code) : null
  } catch {
    return null
  }
}

export function rememberPendingInvite(value) {
  const input = typeof value === 'string' ? value.trim() : ''
  const path = input.startsWith('/')
    ? safeInternalPath(input)
    : /^[\w-]{32,128}$/.test(input) ? invitePath(input) : null
  if (!path) return false
  try {
    sessionStorage.setItem(KEY, path)
    return true
  } catch {
    return false
  }
}

export function pendingInvitePath() {
  try {
    const value = sessionStorage.getItem(KEY)
    return safeInternalPath(value)
  } catch {
    return null
  }
}

export function clearPendingInvite() {
  try { sessionStorage.removeItem(KEY) } catch { /* Storage may be unavailable. */ }
}

export function safeReturnPath(value, fallback = '/events') {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return fallback
  try {
    const url = new URL(value, window.location.origin)
    if (url.origin !== window.location.origin) return fallback
    if (url.pathname === '/join' && !parseInvite(url.hash)) return fallback
    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return fallback
  }
}

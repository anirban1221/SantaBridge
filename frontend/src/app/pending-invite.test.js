import { afterEach, describe, expect, it } from 'vitest'
import { clearPendingInvite, pendingInvitePath, rememberPendingInvite, safeReturnPath } from './pending-invite.js'

const token = 'a'.repeat(40)

afterEach(() => sessionStorage.clear())

describe('pending invitation context', () => {
  it('survives a page reload in the current tab and can be cleared after joining', () => {
    expect(rememberPendingInvite(`/join#${token}`)).toBe(true)
    expect(sessionStorage.getItem('santabridge.pending-invitation')).toBe(`/join#${token}`)
    expect(pendingInvitePath()).toBe(`/join#${token}`)
    clearPendingInvite()
    expect(pendingInvitePath()).toBeNull()
  })

  it('rejects external redirects and malformed invitation paths', () => {
    expect(rememberPendingInvite('https://example.com/join#' + token)).toBe(false)
    expect(safeReturnPath('//example.com/path')).toBe('/events')
    expect(safeReturnPath('/join#short')).toBe('/events')
  })
})

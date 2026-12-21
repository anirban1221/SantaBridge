import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { getUser } = vi.hoisted(() => ({ getUser: vi.fn() }))
vi.mock('./cognito.js', () => ({ cognitoUserManager: { getUser } }))
vi.mock('./cognito-auth.js', () => ({
  cognitoAuth: {
    fetchAuthSession: vi.fn().mockResolvedValue({
      tokens: { accessToken: { toString: () => 'test-access-token' } },
    }),
  },
}))

import { api } from './api.js'

describe('invitation API client', () => {
  beforeEach(() => {
    getUser.mockResolvedValue({ access_token: 'test-access-token' })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      items: [{
        invitation_id: 'inv_1',
        event_id: 'evt_1',
        created_at: '2026-12-19T12:00:00Z',
        expires_at: '2026-12-26T12:00:00Z',
        status: 'active',
      }],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } })))
  })

  afterEach(() => vi.unstubAllGlobals())

  it('fetches organizer invitation metadata with the Cognito access token', async () => {
    const items = await api.listInvitations('evt_1')
    const [url, options] = fetch.mock.calls[0]

    expect(new URL(url).pathname).toBe('/api/v1/events/evt_1/invitations')
    expect(options.method).toBe('GET')
    expect(options.headers.Authorization).toBe('Bearer test-access-token')
    expect(items[0]).toEqual(expect.objectContaining({
      invitation_id: 'inv_1',
      status: 'active',
    }))
    expect(items[0]).not.toHaveProperty('code')
    expect(items[0]).not.toHaveProperty('code_digest')
  })

  it('does not tell production users to start a local backend when a request fails', async () => {
    fetch.mockRejectedValueOnce(new TypeError('Failed to fetch'))

    await expect(api.myEvents()).rejects.toMatchObject({
      status: 0,
      code: 'network',
      message: 'SantaBridge could not connect. Check your connection and try again.',
    })
  })
})

describe('private contact API client', () => {
  beforeEach(() => {
    getUser.mockResolvedValue({ access_token: 'fallback-access', id_token: 'fallback-id' })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      event_id: 'evt_private', participant_id: 'participant-2', mobile_number: '+919876543210', mobile_verified: false,
    }), { status: 200, headers: { 'Content-Type': 'application/json' } })))
  })

  afterEach(() => vi.unstubAllGlobals())

  it('sends the access token and verified ID token to private contact APIs', async () => {
    await api.getParticipantContact('evt_private', 'participant-2')
    const [, options] = fetch.mock.calls[0]
    expect(options.headers.Authorization).toBe('Bearer test-access-token')
    expect(options.headers['X-Cognito-ID-Token']).toBe('fallback-id')
  })

  it('sends the ID token when retrieving the assigned recipient address', async () => {
    await api.getRecipientDeliveryAddress('evt_private')
    expect(fetch.mock.calls[0][1].headers['X-Cognito-ID-Token']).toBe('fallback-id')
  })

  it('does not call a private endpoint when the ID token is missing', async () => {
    const { cognitoAuth } = await import('./cognito-auth.js')
    getUser.mockResolvedValueOnce({ access_token: 'fallback-access' })
    cognitoAuth.fetchAuthSession.mockResolvedValueOnce({
      tokens: { accessToken: { toString: () => 'test-access-token' } },
    })
    await expect(api.getParticipantContact('evt_private', 'participant-2')).rejects.toMatchObject({
      status: 401,
      code: 'identity_token_required',
    })
    expect(fetch).not.toHaveBeenCalled()
  })

  it('force-refreshes and retries a private request once after an expired-session response', async () => {
    const { cognitoAuth } = await import('./cognito-auth.js')
    cognitoAuth.fetchAuthSession
      .mockResolvedValueOnce({ tokens: {
        accessToken: { toString: () => 'expired-access' },
        idToken: { toString: () => 'expired-id' },
      } })
      .mockResolvedValueOnce({ tokens: {
        accessToken: { toString: () => 'fresh-access' },
        idToken: { toString: () => 'fresh-id' },
      } })
    fetch.mockReset()
    fetch.mockResolvedValueOnce(new Response(JSON.stringify({ detail: 'expired' }), { status: 401 }))
    fetch.mockResolvedValueOnce(new Response(JSON.stringify({ participant_id: 'participant-2', mobile_number: '+919876543210' }), { status: 200 }))

    await expect(api.getParticipantContact('evt_private', 'participant-2')).resolves.toHaveProperty('mobile_number', '+919876543210')
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(fetch.mock.calls[1][1].headers.Authorization).toBe('Bearer fresh-access')
    expect(fetch.mock.calls[1][1].headers['X-Cognito-ID-Token']).toBe('fresh-id')
    expect(cognitoAuth.fetchAuthSession).toHaveBeenLastCalledWith({ forceRefresh: true })
  })
})

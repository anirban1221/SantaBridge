import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

const { api, profile } = vi.hoisted(() => ({
  api: {
    myEvents: vi.fn(),
    getEvent: vi.fn(),
    participants: vi.fn(),
    listInvitations: vi.fn(),
    createInvitation: vi.fn(),
    resolveInvitation: vi.fn(),
    getPreferences: vi.fn(),
    withdraw: vi.fn(),
    join: vi.fn(),
  },
  profile: { userId: 'organizer-sub', name: 'Anirban' },
}))

vi.mock('../app/api.js', () => ({ api }))
vi.mock('../app/identity.js', () => ({
  activeProfile: () => profile.userId ? profile : null,
  heldCode: () => null,
  rememberInvitation: vi.fn(),
  useIdentity: () => ({ profiles: [profile], activeUserId: profile.userId }),
}))
vi.mock('../app/event/Organizer.jsx', () => ({ default: () => null }))
vi.mock('../app/event/Invitations.jsx', () => ({ default: () => null }))
vi.mock('../app/event/Assignment.jsx', () => ({ default: () => null }))
vi.mock('../app/event/Wishlist.jsx', () => ({ default: () => null }))
vi.mock('../app/event/DrawSettings.jsx', () => ({ default: () => null }))
import EventDashboard from './EventDashboard.jsx'
import JoinEvent from './JoinEvent.jsx'

const event = {
  event_id: 'evt-1',
  organizer_id: 'organizer-sub',
  name: 'Winter exchange',
  status: 'open',
  budget: { amount: '1000.00', currency: 'INR' },
  join_deadline: '2099-12-31T23:59:00Z',
  wishlist_deadline: '2099-12-31T23:59:00Z',
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  profile.userId = 'organizer-sub'
})

describe('organizer joining their own event', () => {
  it('opens the invitation preview instead of rendering a blank page', async () => {
    api.myEvents.mockResolvedValue([])
    api.getEvent.mockResolvedValue(event)
    api.participants.mockResolvedValue({ items: [] })
    api.getPreferences.mockResolvedValue({ participant_id: null })
    api.listInvitations.mockResolvedValue([])
    api.createInvitation.mockResolvedValue({ invitation_id: 'inv-1', code: 'a'.repeat(40) })
    api.resolveInvitation.mockResolvedValue({ ...event, active_participant_count: 1 })

    render(
      <MemoryRouter initialEntries={['/events/evt-1']}>
        <Routes>
          <Route path="/events/:eventId" element={<EventDashboard />} />
          <Route path="/join" element={<JoinEvent />} />
        </Routes>
      </MemoryRouter>,
    )

    fireEvent.click(await screen.findByRole('button', { name: /join group/i }))

    expect(await screen.findByText('Winter exchange')).toBeTruthy()
    expect(await screen.findByRole('button', { name: /join group/i })).toBeTruthy()
    expect(api.resolveInvitation).toHaveBeenCalledWith('a'.repeat(40))
  })
})

describe('participant withdrawal', () => {
  it('moves a withdrawn member out of the active event view immediately', async () => {
    profile.userId = 'member-sub'
    api.myEvents.mockResolvedValue([{
      event_id: 'evt-1', name: 'Winter exchange', role: 'member',
      participant_id: 'p-1', participant_status: 'active',
      active_participant_count: 3, join_deadline: event.join_deadline,
      budget: event.budget, status: 'revealed', draw_version: 1,
    }])
    api.getEvent.mockResolvedValue({ ...event, organizer_id: 'owner-sub', status: 'revealed', draw_version: 1 })
    api.participants.mockResolvedValue({ items: [{
      participant_id: 'p-1', display_name: 'Anirban', status: 'active',
    }] })

    render(
      <MemoryRouter initialEntries={['/events/evt-1']}>
        <Routes><Route path="/events/:eventId" element={<EventDashboard />} /></Routes>
      </MemoryRouter>,
    )

    api.withdraw.mockResolvedValue({
      scenario: 'already_revealed', active_participant_count: 2,
      preserved_assignment_count: 1, notification_recipient_ids: ['p-2'],
    })
    fireEvent.click(await screen.findByRole('button', { name: 'Leave the exchange' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Yes, leave' }))

    expect(await screen.findByText(/exchange has been updated/i)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Back to your groups' })).toBeTruthy()
    expect(api.withdraw).toHaveBeenCalledWith('evt-1', 'member-sub', 1)
  })
})

describe('invitation recovery', () => {
  const token = 'b'.repeat(40)

  it('preserves a valid invite before sending a signed-out visitor to authentication', async () => {
    profile.userId = null
    render(<MemoryRouter initialEntries={[`/join#${token}`]}><Routes>
      <Route path="/join" element={<JoinEvent />} />
    </Routes></MemoryRouter>)
    expect((await screen.findByRole('link', { name: 'Continue to sign in' })).getAttribute('href'))
      .toBe(`/login?next=${encodeURIComponent(`/join#${token}`)}`)
    expect(sessionStorage.getItem('santabridge.pending-invitation')).toBe(`/join#${token}`)
  })

  it('revalidates an expired invite and shows the safe unavailable message', async () => {
    profile.userId = 'member-sub'
    api.resolveInvitation.mockRejectedValueOnce({ status: 404 })
    render(<MemoryRouter initialEntries={[`/join#${token}`]}><Routes>
      <Route path="/join" element={<JoinEvent />} />
    </Routes></MemoryRouter>)
    expect(await screen.findByText(/may have expired or been revoked/i)).toBeTruthy()
    expect(api.resolveInvitation).toHaveBeenCalledWith(token)
  })

  it('opens the existing group for a member without submitting another join', async () => {
    profile.userId = 'member-sub'
    api.resolveInvitation.mockResolvedValueOnce({ ...event, active_participant_count: 2 })
    api.myEvents.mockResolvedValueOnce([{
      event_id: 'evt-1', participant_id: 'p-1', participant_status: 'active', display_name: 'Anirban',
    }])
    render(<MemoryRouter initialEntries={[`/join#${token}`]}><Routes>
      <Route path="/join" element={<JoinEvent />} />
      <Route path="/events/:eventId" element={<p>Existing group dashboard</p>} />
    </Routes></MemoryRouter>)
    expect(await screen.findByText('Existing group dashboard')).toBeTruthy()
    expect(api.join).not.toHaveBeenCalled()
    expect(sessionStorage.getItem('santabridge.pending-invitation')).toBeNull()
  })
})

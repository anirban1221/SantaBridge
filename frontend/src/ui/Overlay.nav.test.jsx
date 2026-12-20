import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'

const { identity, profile } = vi.hoisted(() => ({
  identity: { auth: { isAuthenticated: true } },
  profile: { userId: 'cognito-sub', name: 'Anirban' },
}))

vi.mock('../app/identity.js', () => ({
  activeProfile: () => identity.auth.isAuthenticated ? profile : null,
  useIdentity: () => identity,
}))

import { Nav } from './Overlay.jsx'

afterEach(() => {
  cleanup()
  identity.auth.isAuthenticated = true
})

describe('landing navigation', () => {
  it('gives signed-in users a direct link back to My Events', () => {
    render(<MemoryRouter><Nav /></MemoryRouter>)

    expect(screen.getByRole('link', { name: 'My events' }).getAttribute('href')).toBe('/events')
  })

  it('keeps the sign-in link for visitors who are signed out', () => {
    identity.auth.isAuthenticated = false
    render(<MemoryRouter><Nav /></MemoryRouter>)

    expect(screen.getByRole('link', { name: 'Sign in' }).getAttribute('href')).toBe('/login')
  })
})

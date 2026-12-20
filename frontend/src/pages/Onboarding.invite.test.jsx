import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

const { api } = vi.hoisted(() => ({
  api: {
    getMyProfile: vi.fn().mockResolvedValue({ onboarding_required: true, email: 'new@example.com' }),
    saveMyProfile: vi.fn().mockResolvedValue({}),
  },
}))
vi.mock('../app/api.js', () => ({ api }))

import Onboarding from './Onboarding.jsx'

afterEach(() => { cleanup(); sessionStorage.clear(); vi.clearAllMocks() })

describe('onboarding invitation return', () => {
  it('continues to address setup with the saved invite after onboarding', async () => {
    const invite = `/join#${'c'.repeat(40)}`
    sessionStorage.setItem('santabridge.pending-invitation', invite)
    render(<MemoryRouter initialEntries={['/onboarding']}><Routes>
      <Route path="/onboarding" element={<Onboarding />} />
      <Route path="/account/addresses" element={<p>Address setup reached</p>} />
    </Routes></MemoryRouter>)
    fireEvent.change(await screen.findByLabelText('Full name'), { target: { value: 'New Member' } })
    fireEvent.change(screen.getByPlaceholderText('+91 98765 43210'), { target: { value: '+919876543210' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }))
    expect(await screen.findByText('Address setup reached')).toBeTruthy()
    expect(api.saveMyProfile).toHaveBeenCalledWith({ full_name: 'New Member', mobile_number: '+919876543210' })
  })
})

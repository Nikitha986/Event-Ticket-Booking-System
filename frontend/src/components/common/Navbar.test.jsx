
import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import Navbar from './Navbar'

describe('Navbar Component', () => {
  it('should display the application name', () => {
    render(<Navbar />)

    expect(
      screen.getByText('Event Booking')
    ).toBeInTheDocument()
  })

  it('should display navigation links', () => {
    render(<Navbar />)

    expect(screen.getByText('Events')).toBeInTheDocument()
    expect(screen.getByText('My Bookings')).toBeInTheDocument()
    expect(screen.getByText('Login')).toBeInTheDocument()
  })
})


import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi, afterEach } from 'vitest'
import EventCard from './EventCard'

const mockEvent = {
  id: 1,
  name: 'Bangalore Music Festival',
  category: 'Concert',
  venue: 'Palace Grounds',
  date: '2027-01-15T18:00:00',
  ticket_price: 1500,
  available_seats: 100,
}

describe('EventCard Component', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('displays event details', () => {
    render(<EventCard event={mockEvent} onBook={vi.fn()} />)

    expect(screen.getByText('Bangalore Music Festival')).toBeInTheDocument()
    expect(screen.getByText('Concert')).toBeInTheDocument()
    expect(screen.getByText(/Palace Grounds/)).toBeInTheDocument()
  })

  it('displays ticket price and available seats', () => {
    render(<EventCard event={mockEvent} onBook={vi.fn()} />)

    expect(screen.getByText(/1500/)).toBeInTheDocument()
    expect(screen.getByText(/100/)).toBeInTheDocument()
  })

  it('provides a Book Now button', () => {
    render(<EventCard event={mockEvent} onBook={vi.fn()} />)

    expect(
      screen.getByRole('button', { name: /book now/i })
    ).toBeInTheDocument()
  })

  it('disables booking when sold out', () => {
    render(
      <EventCard
        event={{ ...mockEvent, available_seats: 0 }}
        onBook={vi.fn()}
      />
    )

    expect(
      screen.getByRole('button', { name: /book now/i })
    ).toBeDisabled()
  })

  it('calls onBook when Book Now is clicked', async () => {
    const user = userEvent.setup()
    const onBook = vi.fn()

    render(<EventCard event={mockEvent} onBook={onBook} />)

    await user.click(screen.getByRole('button', { name: /book now/i }))

    expect(onBook).toHaveBeenCalledWith(mockEvent)
  })

  it('disables booking when the event has already started', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2027-01-16T10:00:00'))

    const pastEvent = {
      ...mockEvent,
      date: '2027-01-15T18:00:00',
    }

    render(<EventCard event={pastEvent} onBook={vi.fn()} />)

    expect(
      screen.getByRole('button', { name: /book now/i })
    ).toBeDisabled()
  })
})

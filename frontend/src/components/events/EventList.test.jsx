
import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import EventList from './EventList'

const mockEvents = [
  {
    id: 1,
    name: 'Bangalore Music Festival',
    category: 'Concert',
    venue: 'Palace Grounds',
    date: '2027-01-15T18:00:00',
    ticket_price: 1500,
    available_seats: 100,
  },
  {
    id: 2,
    name: 'Tech Conference 2027',
    category: 'Technology',
    venue: 'Bangalore International Exhibition Centre',
    date: '2027-02-10T10:00:00',
    ticket_price: 2000,
    available_seats: 50,
  },
]

describe('EventList Component', () => {
  it('displays all events', () => {
    render(<EventList events={mockEvents} onBook={vi.fn()} />)

    expect(screen.getByText('Bangalore Music Festival')).toBeInTheDocument()
    expect(screen.getByText('Tech Conference 2027')).toBeInTheDocument()
  })

  it('displays an empty message when no events are available', () => {
    render(<EventList events={[]} onBook={vi.fn()} />)

    expect(screen.getByText(/no events available/i)).toBeInTheDocument()
  })

  it('displays the correct number of event cards', () => {
    render(<EventList events={mockEvents} onBook={vi.fn()} />)

    expect(screen.getAllByRole('button', { name: /book now/i })).toHaveLength(2)
  })

  it('passes the booking callback to event cards', async () => {
    const user = (await import('@testing-library/user-event')).default.setup()
    const onBook = vi.fn()

    render(<EventList events={mockEvents} onBook={onBook} />)

    await user.click(screen.getAllByRole('button', { name: /book now/i })[0])

    expect(onBook).toHaveBeenCalledWith(mockEvents[0])
  })
})

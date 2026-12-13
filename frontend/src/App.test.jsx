import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'

const { apiMock } = vi.hoisted(() => ({
  apiMock: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}))

vi.mock('./services/api', () => ({ default: apiMock }))

const events = [
  {
    id: 1,
    event_code: 'MUSIC-01',
    name: 'Live Music',
    category: 'Concert',
    venue: 'City Hall',
    date: '2027-01-15T18:00:00Z',
    ticket_price: 1500,
    available_seats: 10,
  },
  {
    id: 2,
    event_code: 'TECH-01',
    name: 'Tech Summit',
    category: 'Conference',
    venue: 'Convention Center',
    date: '2027-02-15T18:00:00Z',
    ticket_price: 2500,
    available_seats: 0,
  },
]

describe('App', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    localStorage.setItem('token', 'test-token')
    localStorage.setItem('user', JSON.stringify({
      id: 1,
      name: 'Test User',
      role: 'user',
    }))
    apiMock.get.mockImplementation((path) => Promise.resolve({
      data: path === '/api/events' ? events : [],
    }))
  })

  it('requires login before requesting the protected event list', () => {
    localStorage.clear()
    render(<App />)

    expect(screen.getByText('Sign in to browse events')).toBeInTheDocument()
    expect(apiMock.get).not.toHaveBeenCalled()
  })

  it('filters events by search, price range, and event date', async () => {
    render(<App />)
    expect(await screen.findByText('Live Music')).toBeInTheDocument()
    expect(screen.getByText('Tech Summit')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Minimum price'), {
      target: { value: '1000' },
    })
    fireEvent.change(screen.getByLabelText('Maximum price'), {
      target: { value: '2000' },
    })
    fireEvent.change(screen.getByLabelText('Start date'), {
      target: { value: '2027-01-01' },
    })
    fireEvent.change(screen.getByLabelText('End date'), {
      target: { value: '2027-01-31' },
    })
    fireEvent.change(screen.getByLabelText('Search events'), {
      target: { value: 'city hall' },
    })

    await waitFor(() => {
      expect(screen.getByText('Live Music')).toBeInTheDocument()
      expect(screen.queryByText('Tech Summit')).not.toBeInTheDocument()
    })
  })

  it('disables booking for sold-out and already-started events', async () => {
    apiMock.get.mockResolvedValueOnce({
      data: [
        ...events,
        {
          ...events[0],
          id: 3,
          name: 'Past Event',
          date: '2020-01-01T18:00:00Z',
        },
      ],
    })
    render(<App />)

    expect(await screen.findByText('Past Event')).toBeInTheDocument()
    const buttons = screen.getAllByRole('button', { name: 'Book Tickets' })
    expect(buttons[0]).toBeEnabled()
    expect(buttons[1]).toBeDisabled()
    expect(buttons[2]).toBeDisabled()
  })

  it('only offers cancellation before the booked event starts', async () => {
    localStorage.setItem('token', 'test-token')
    localStorage.setItem('user', JSON.stringify({
      id: 1,
      name: 'Test User',
      role: 'user',
    }))
    apiMock.get.mockImplementation((path) => Promise.resolve({
      data: path === '/api/events' ? events : [
        {
          booking_id: 1,
          event: 'Future Event',
          event_date: '2027-02-15T18:00:00Z',
          tickets: 1,
          total_price: 100,
          status: 'confirmed',
        },
        {
          booking_id: 2,
          event: 'Past Event',
          event_date: '2020-01-01T18:00:00Z',
          tickets: 1,
          total_price: 100,
          status: 'confirmed',
        },
      ],
    }))
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'My Bookings' }))

    expect(await screen.findByText('Future Event')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancel Booking' })).toBeInTheDocument()
    expect(screen.getAllByText(/Past Event/)).toHaveLength(1)
    expect(screen.queryAllByRole('button', { name: 'Cancel Booking' })).toHaveLength(1)
  })
})

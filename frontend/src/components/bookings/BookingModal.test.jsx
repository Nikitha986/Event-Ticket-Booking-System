
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi } from 'vitest'
import BookingModal from './BookingModal'

const mockEvent = {
  id: 1,
  name: 'Bangalore Music Festival',
  ticket_price: 1500,
  available_seats: 10,
}

describe('BookingModal Component', () => {
  it('displays event details and ticket price', () => {
    render(
      <BookingModal
        event={mockEvent}
        onClose={vi.fn()}
        onConfirm={vi.fn()}
      />
    )

    expect(screen.getByText('Bangalore Music Festival')).toBeInTheDocument()
    expect(screen.getByText(/Ticket Price: ₹1500/)).toBeInTheDocument()
  })

  it('allows the user to select ticket quantity', async () => {
    const user = userEvent.setup()

    render(
      <BookingModal
        event={mockEvent}
        onClose={vi.fn()}
        onConfirm={vi.fn()}
      />
    )

    const input = screen.getByLabelText(/number of tickets/i)

    await user.clear(input)
    await user.type(input, '3')

    expect(input).toHaveValue(3)
  })

  it('calculates the total price correctly', async () => {
    const user = userEvent.setup()

    render(
      <BookingModal
        event={mockEvent}
        onClose={vi.fn()}
        onConfirm={vi.fn()}
      />
    )

    const input = screen.getByLabelText(/number of tickets/i)

    await user.clear(input)
    await user.type(input, '3')

    expect(screen.getByText(/Total Price: ₹4500/)).toBeInTheDocument()
  })

  it('calls onConfirm with selected ticket quantity', async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn()

    render(
      <BookingModal
        event={mockEvent}
        onClose={vi.fn()}
        onConfirm={onConfirm}
      />
    )

    const input = screen.getByLabelText(/number of tickets/i)

    await user.clear(input)
    await user.type(input, '2')

    await user.click(
      screen.getByRole('button', { name: /confirm booking/i })
    )

    expect(onConfirm).toHaveBeenCalledWith(2)
  })

  it('does not allow booking more tickets than available seats', () => {
    render(
      <BookingModal
        event={{ ...mockEvent, available_seats: 2 }}
        onClose={vi.fn()}
        onConfirm={vi.fn()}
      />
    )

    expect(
      screen.getByLabelText(/number of tickets/i)
    ).toHaveAttribute('max', '2')
  })

  it('calls onClose when cancel is clicked', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()

    render(
      <BookingModal
        event={mockEvent}
        onClose={onClose}
        onConfirm={vi.fn()}
      />
    )

    await user.click(screen.getByRole('button', { name: /cancel/i }))

    expect(onClose).toHaveBeenCalled()
  })
})

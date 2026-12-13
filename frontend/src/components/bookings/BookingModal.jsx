
import { useState } from 'react'

function BookingModal({ event, onClose, onConfirm }) {
  const [quantity, setQuantity] = useState('1')

  if (!event) return null

  const totalPrice = Number(quantity) * event.ticket_price

  const isInvalid =
    !Number.isInteger(Number(quantity)) ||
    Number(quantity) < 1 ||
    Number(quantity) > event.available_seats

  const handleConfirm = () => {
    if (!isInvalid) {
      onConfirm(Number(quantity))
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-lg">

        <h2 className="mb-4 text-2xl font-bold">
          Book Tickets
        </h2>

        <h3 className="text-lg font-semibold">
          {event.name}
        </h3>

        <p className="mt-2 text-gray-600">
          Ticket Price: ₹{event.ticket_price}
        </p>

        <p className="mt-1 text-gray-600">
          Available Seats: {event.available_seats}
        </p>

        <div className="mt-5">
          <label
            htmlFor="ticketQuantity"
            className="mb-2 block font-medium"
          >
            Number of Tickets
          </label>

          <input
            id="ticketQuantity"
            type="number"
            min="1"
            max={event.available_seats}
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-4 py-3"
          />
        </div>

        <div className="mt-5 text-lg font-bold">
          Total Price: ₹{totalPrice}
        </div>

        <div className="mt-6 flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 rounded-lg border border-gray-300 py-3"
          >
            Cancel
          </button>

          <button
            onClick={handleConfirm}
            disabled={isInvalid}
            className="flex-1 rounded-lg bg-blue-600 py-3 text-white disabled:bg-gray-400"
          >
            Confirm Booking
          </button>
        </div>

      </div>
    </div>
  )
}

export default BookingModal

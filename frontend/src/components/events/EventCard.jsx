
function EventCard({ event, onBook }) {
  const hasStarted = new Date(event.date) <= new Date()
  const isSoldOut = event.available_seats <= 0
  const isBookingDisabled = hasStarted || isSoldOut

  return (
    <article className="bg-white rounded-xl shadow-md p-5 border border-gray-200">
      <span className="text-sm font-semibold text-blue-600">
        {event.category}
      </span>

      <h2 className="text-xl font-bold text-gray-900 mt-2">
        {event.name}
      </h2>

      <p className="text-gray-600 mt-2">
        Venue: {event.venue}
      </p>

      <p className="text-gray-600 mt-1">
        Date: {new Date(event.date).toLocaleString()}
      </p>

      <div className="flex justify-between mt-4">
        <p className="font-bold text-lg">
          ₹{event.ticket_price}
        </p>

        <p className="text-sm text-gray-600">
          {event.available_seats} seats available
        </p>
      </div>

      <button
        onClick={() => onBook(event)}
        disabled={isBookingDisabled}
        className="w-full mt-5 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
      >
        Book Now
      </button>
    </article>
  )
}

export default EventCard

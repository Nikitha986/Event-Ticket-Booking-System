
import EventCard from './EventCard'

function EventList({ events = [], onBook }) {
  if (events.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-lg text-gray-500">
          No events available
        </p>
      </div>
    )
  }

  return (
    <section className="max-w-7xl mx-auto px-6 py-8">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {events.map((event) => (
          <EventCard
            key={event.id}
            event={event}
            onBook={onBook}
          />
        ))}
      </div>
    </section>
  )
}

export default EventList

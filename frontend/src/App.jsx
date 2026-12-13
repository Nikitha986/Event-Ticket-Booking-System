
import { useEffect, useMemo, useState } from 'react'
import api from './services/api'

const emptyEvent = {
  event_code: '',
  name: '',
  category: '',
  venue: '',
  date: '',
  ticket_price: '',
  available_seats: '',
}

export default function App() {
  const [events, setEvents] = useState([])
  const [bookings, setBookings] = useState([])
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('user'))
    } catch {
      return null
    }
  })

  const [page, setPage] = useState('events')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [selectedEvent, setSelectedEvent] = useState(null)
  const [quantity, setQuantity] = useState('1')
  const [auth, setAuth] = useState({
    name: '',
    email: '',
    password: '',
  })
  const [eventForm, setEventForm] = useState(emptyEvent)
  const [editingId, setEditingId] = useState(null)

  async function loadEvents() {
    try {
      const response = await api.get('/api/events')
      setEvents(response.data)
      setError('')
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        'Cannot connect to the backend. Check that the backend server is running.'
      )
    }
  }

  async function loadBookings() {
    try {
      const response = await api.get('/api/bookings/me')
      setBookings(response.data)
    } catch (err) {
      setError(err.response?.data?.detail || 'Unable to load bookings.')
    }
  }

  useEffect(() => {
    let active = true
    if (localStorage.getItem('token')) {
      api.get('/api/events')
        .then((response) => {
          if (active) {
            setEvents(response.data)
            setError('')
          }
        })
        .catch((err) => {
          if (active) {
            setError(
              err.response?.data?.detail ||
              'Cannot connect to the backend. Check that the backend server is running.'
            )
          }
        })

      api.get('/api/bookings/me')
        .then((response) => {
          if (active) setBookings(response.data)
        })
        .catch((err) => {
          if (active) {
            setError(err.response?.data?.detail || 'Unable to load bookings.')
          }
        })
    }

    return () => {
      active = false
    }
  }, [])

  const categories = useMemo(
    () => [...new Set(events.map((event) => event.category))],
    [events]
  )

  const filteredEvents = events.filter((event) => {
    const searchable = `${event.name} ${event.category} ${event.venue}`.toLowerCase()
    const eventTime = new Date(event.date).getTime()
    const firstDay = startDate ? new Date(`${startDate}T00:00:00`).getTime() : null
    const lastDay = endDate ? new Date(`${endDate}T23:59:59.999`).getTime() : null
    return (
      searchable.includes(search.toLowerCase()) &&
      (!category || event.category === category) &&
      (!minPrice || Number(event.ticket_price) >= Number(minPrice)) &&
      (!maxPrice || Number(event.ticket_price) <= Number(maxPrice)) &&
      (firstDay === null || eventTime >= firstDay) &&
      (lastDay === null || eventTime <= lastDay)
    )
  })

  async function handleAuth(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    setMessage('')

    try {
      if (page === 'register') {
        await api.post('/api/auth/register', {
          name: auth.name,
          email: auth.email.trim().toLowerCase(),
          password: auth.password,
        })
      }

      const response = await api.post('/api/auth/login', {
        email: auth.email.trim().toLowerCase(),
        password: auth.password,
      })

      const token = response.data.access_token
      const loggedInUser = response.data.user

      if (!token || !loggedInUser) {
        throw new Error('Login response did not contain a token and user.')
      }

      localStorage.setItem('token', token)
      localStorage.setItem('user', JSON.stringify(loggedInUser))

      setUser(loggedInUser)
      setAuth({ name: '', email: '', password: '' })
      setPage('events')
      setMessage('Login successful. Welcome!')

      await loadEvents()
      await loadBookings()
    } catch (err) {
      console.error('Authentication error:', err.response?.data || err)
      setError(
        err.response?.data?.detail ||
        err.message ||
        'Authentication failed.'
      )
    } finally {
      setBusy(false)
    }
  }

  function logout() {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    setUser(null)
    setEvents([])
    setBookings([])
    setPage('events')
    setMessage('You have logged out.')
    setError('')
  }

  async function handleBooking(e) {
    e.preventDefault()

    if (!user) {
      setSelectedEvent(null)
      setPage('login')
      setError('Please log in before booking tickets.')
      return
    }

    const tickets = Number(quantity)

    if (
      !Number.isInteger(tickets) ||
      tickets < 1 ||
      tickets > selectedEvent.available_seats
    ) {
      setError('Please enter a valid number of tickets.')
      return
    }

    setBusy(true)
    setError('')

    try {
      const response = await api.post(
        `/api/events/${selectedEvent.id}/book`,
        { tickets }
      )

      setSelectedEvent(null)
      setQuantity('1')
      setMessage(
        `Booking successful! Booking ID: ${response.data.booking_id}`
      )
      await loadEvents()
      await loadBookings()
    } catch (err) {
      setError(err.response?.data?.detail || 'Booking failed.')
    } finally {
      setBusy(false)
    }
  }

  async function cancelBooking(bookingId) {
    setBusy(true)
    setError('')

    try {
      await api.post(`/api/bookings/${bookingId}/cancel`)
      setMessage('Booking cancelled successfully.')
      await loadBookings()
      await loadEvents()
    } catch (err) {
      setError(err.response?.data?.detail || 'Cancellation failed.')
    } finally {
      setBusy(false)
    }
  }

  function editEvent(event) {
    setEditingId(event.id)
    setEventForm({
      event_code: event.event_code,
      name: event.name,
      category: event.category,
      venue: event.venue,
      date: new Date(event.date).toISOString().slice(0, 16),
      ticket_price: String(event.ticket_price),
      available_seats: String(event.available_seats),
    })
  }

  async function saveEvent(e) {
    e.preventDefault()
    setBusy(true)
    setError('')

    const payload = {
      ...eventForm,
      date: new Date(eventForm.date).toISOString(),
      ticket_price: Number(eventForm.ticket_price),
      available_seats: Number(eventForm.available_seats),
    }

    try {
      if (editingId) {
        await api.put(`/api/events/${editingId}`, payload)
        setMessage('Event updated successfully.')
      } else {
        await api.post('/api/events', payload)
        setMessage('Event created successfully.')
      }

      setEventForm(emptyEvent)
      setEditingId(null)
      await loadEvents()
    } catch (err) {
      setError(err.response?.data?.detail || 'Unable to save event.')
    } finally {
      setBusy(false)
    }
  }

  async function deleteEvent(eventId) {
    if (!window.confirm('Are you sure you want to delete this event?')) {
      return
    }

    try {
      await api.delete(`/api/events/${eventId}`)
      setMessage('Event deleted successfully.')
      await loadEvents()
    } catch (err) {
      setError(err.response?.data?.detail || 'Unable to delete event.')
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <header className="bg-slate-950 text-white shadow-lg">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-5">
          <button
            onClick={() => setPage('events')}
            className="text-2xl font-extrabold"
          >
            Event<span className="text-teal-400">Booking</span>
          </button>

          <nav className="flex flex-wrap items-center gap-4 text-sm font-semibold">
            <button onClick={() => setPage('events')}>Events</button>

            {user && (
              <button onClick={() => {
                setPage('bookings')
                loadBookings()
              }}>
                My Bookings
              </button>
            )}

            {user?.role === 'admin' && (
              <button onClick={() => setPage('admin')}>Admin</button>
            )}

            {!user ? (
              <>
                <button onClick={() => setPage('login')}>Login</button>
                <button
                  onClick={() => setPage('register')}
                  className="rounded-lg bg-teal-400 px-4 py-2 text-slate-950"
                >
                  Register
                </button>
              </>
            ) : (
              <>
                <span>{user.name}</span>
                <button
                  onClick={logout}
                  className="rounded-lg bg-red-600 px-4 py-2"
                >
                  Logout
                </button>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 py-10">
        {message && (
          <div className="mb-5 flex justify-between rounded-lg bg-green-100 p-4 text-green-900">
            {message}
            <button onClick={() => setMessage('')}>✕</button>
          </div>
        )}

        {error && (
          <div className="mb-5 flex justify-between rounded-lg bg-red-100 p-4 text-red-800">
            {error}
            <button onClick={() => setError('')}>✕</button>
          </div>
        )}

        {page === 'events' && (
          <>
            <section className="mb-10 rounded-2xl bg-gradient-to-r from-slate-950 to-blue-900 px-8 py-16 text-white">
              <p className="mb-3 font-bold tracking-widest text-teal-300">
                DISCOVER SOMETHING NEW
              </p>
              <h1 className="text-4xl font-extrabold md:text-5xl">
                Find your next great experience.
              </h1>
              <p className="mt-4 text-slate-300">
                Discover events and book your tickets in a few clicks.
              </p>
            </section>

            {!user ? (
              <div className="rounded-xl border bg-white py-12 text-center">
                <h2 className="text-2xl font-bold">Sign in to browse events</h2>
                <p className="mt-2 text-slate-600">
                  Log in or create an account to see upcoming events and book tickets.
                </p>
                <button
                  onClick={() => setPage('login')}
                  className="mt-5 rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white"
                >
                  Login to browse events
                </button>
              </div>
            ) : (
              <>
                <div className="mb-8 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              <input
                aria-label="Search events"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search events, categories or venues"
                className="rounded-lg border bg-white p-3"
              />

              <select
                aria-label="Filter category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="rounded-lg border bg-white p-3"
              >
                <option value="">All categories</option>
                {categories.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>

              <input
                aria-label="Maximum price"
                type="number"
                min="0"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="Maximum ticket price"
                className="rounded-lg border bg-white p-3"
              />

              <input
                aria-label="Minimum price"
                type="number"
                min="0"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                placeholder="Minimum ticket price"
                className="rounded-lg border bg-white p-3"
              />

              <label className="flex items-center gap-2 rounded-lg border bg-white px-3 text-sm text-slate-600">
                From
                <input
                  aria-label="Start date"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="min-w-0 flex-1 p-2 text-slate-800"
                />
              </label>

              <label className="flex items-center gap-2 rounded-lg border bg-white px-3 text-sm text-slate-600">
                To
                <input
                  aria-label="End date"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="min-w-0 flex-1 p-2 text-slate-800"
                />
              </label>
                </div>

            <div className="mb-6 flex items-end justify-between">
              <div>
                <p className="text-sm font-bold tracking-widest text-teal-700">
                  WHAT'S HAPPENING
                </p>
                <h2 className="text-3xl font-extrabold">Upcoming Events</h2>
              </div>
              <span className="text-sm text-slate-500">
                {filteredEvents.length} events
              </span>
            </div>

            {filteredEvents.length === 0 ? (
              <div className="rounded-xl border border-dashed bg-white py-16 text-center">
                <h3 className="text-xl font-bold">No events available yet</h3>
                <p className="mt-2 text-slate-500">
                  Please check back soon for upcoming events.
                </p>
                {user.role === 'admin' && (
                  <button
                    onClick={() => setPage('admin')}
                    className="mt-5 rounded-lg bg-blue-700 px-5 py-3 text-white"
                  >
                    Create your first event
                  </button>
                )}
              </div>
            ) : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {filteredEvents.map((event) => (
                  <article
                    key={event.id}
                    className="overflow-hidden rounded-xl border bg-white shadow-sm"
                  >
                    <div className="flex h-36 items-center justify-center bg-gradient-to-br from-teal-100 to-blue-200">
                      <span className="text-6xl font-black text-blue-900/50">
                        {event.name.charAt(0).toUpperCase()}
                      </span>
                    </div>

                    <div className="p-6">
                      <span className="text-sm font-bold text-teal-700">
                        {event.category}
                      </span>
                      <h3 className="mt-2 text-xl font-bold">{event.name}</h3>
                      <p className="mt-3 text-sm text-slate-600">
                        Venue: {event.venue}
                      </p>
                      <p className="mt-1 text-sm text-slate-600">
                        {new Date(event.date).toLocaleString()}
                      </p>

                      <div className="mt-5 flex items-center justify-between">
                        <div>
                          <p className="text-xl font-extrabold">
                            ₹{event.ticket_price}
                          </p>
                          <p className="text-xs text-slate-500">
                            {event.available_seats} seats available
                          </p>
                        </div>

                        <button
                          disabled={
                            event.available_seats <= 0 ||
                            new Date(event.date) <= new Date()
                          }
                          onClick={() => {
                            setSelectedEvent(event)
                            setQuantity('1')
                          }}
                          className="rounded-lg bg-blue-700 px-4 py-3 font-semibold text-white disabled:bg-gray-400"
                        >
                          Book Tickets
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
            )}
          </>
        )}

        {(page === 'login' || page === 'register') && (
          <section className="mx-auto max-w-md rounded-2xl border bg-white p-8 shadow-sm">
            <p className="font-bold tracking-widest text-teal-700">
              EVENT BOOKING
            </p>
            <h2 className="mt-2 text-3xl font-extrabold">
              {page === 'login' ? 'Welcome back' : 'Create an account'}
            </h2>
            <p className="mt-2 text-slate-500">
              {page === 'login'
                ? 'Sign in to manage your bookings.'
                : 'Register to discover and book events.'}
            </p>

            <form onSubmit={handleAuth} className="mt-7 space-y-4">
              {page === 'register' && (
                <label className="block text-sm font-semibold">
                  Full name
                  <input
                    required
                    minLength={2}
                    value={auth.name}
                    onChange={(e) => setAuth({ ...auth, name: e.target.value })}
                    className="mt-2 w-full rounded-lg border p-3"
                  />
                </label>
              )}

              <label className="block text-sm font-semibold">
                Email address
                <input
                  required
                  type="email"
                  value={auth.email}
                  onChange={(e) => setAuth({ ...auth, email: e.target.value })}
                  className="mt-2 w-full rounded-lg border p-3"
                />
              </label>

              <label className="block text-sm font-semibold">
                Password
                <input
                  required
                  minLength={8}
                  type="password"
                  value={auth.password}
                  onChange={(e) => setAuth({ ...auth, password: e.target.value })}
                  className="mt-2 w-full rounded-lg border p-3"
                />
              </label>

              <button
                disabled={busy}
                className="w-full rounded-lg bg-blue-700 py-3 font-bold text-white disabled:opacity-50"
              >
                {busy
                  ? 'Please wait...'
                  : page === 'login' ? 'Login' : 'Create Account'}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-slate-600">
              {page === 'login' ? "Don't have an account?" : 'Already registered?'}
              <button
                onClick={() => {
                  setError('')
                  setPage(page === 'login' ? 'register' : 'login')
                }}
                className="ml-2 font-bold text-teal-700"
              >
                {page === 'login' ? 'Register' : 'Login'}
              </button>
            </p>
          </section>
        )}

        {page === 'bookings' && (
          <section>
            <h2 className="mb-6 text-3xl font-extrabold">My Bookings</h2>

            {bookings.length === 0 ? (
              <div className="rounded-xl bg-white p-10 text-center">
                <h3 className="text-xl font-bold">No bookings yet</h3>
                <button
                  onClick={() => setPage('events')}
                  className="mt-5 rounded-lg bg-blue-700 px-5 py-3 text-white"
                >
                  Explore Events
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {bookings.map((booking) => (
                  <article
                    key={booking.booking_id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-white p-6"
                  >
                    <div>
                      <h3 className="text-lg font-bold">{booking.event}</h3>
                      <p className="mt-1 text-slate-600">
                        Tickets: {booking.tickets}
                      </p>
                      <p className="text-slate-600">
                        Total: ₹{booking.total_price}
                      </p>
                      <p className="mt-1 text-sm">
                        Booking #{booking.booking_id} · {booking.status}
                      </p>
                    </div>

                    {booking.status === 'confirmed' &&
                      booking.event_date &&
                      new Date(booking.event_date) > new Date() && (
                      <button
                        disabled={busy}
                        onClick={() => cancelBooking(booking.booking_id)}
                        className="rounded-lg bg-red-600 px-4 py-3 font-semibold text-white"
                      >
                        Cancel Booking
                      </button>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {page === 'admin' && user?.role === 'admin' && (
          <section>
            <h2 className="mb-6 text-3xl font-extrabold">Admin Dashboard</h2>

            <div className="grid items-start gap-8 lg:grid-cols-2">
              <form
                onSubmit={saveEvent}
                className="space-y-4 rounded-xl border bg-white p-6"
              >
                <h3 className="text-xl font-bold">
                  {editingId ? 'Update Event' : 'Create Event'}
                </h3>

                {[
                  ['event_code', 'Event Code'],
                  ['name', 'Event Name'],
                  ['category', 'Category'],
                  ['venue', 'Venue'],
                ].map(([key, label]) => (
                  <label key={key} className="block text-sm font-semibold">
                    {label}
                    <input
                      required
                      value={eventForm[key]}
                      onChange={(e) => setEventForm({
                        ...eventForm,
                        [key]: e.target.value,
                      })}
                      className="mt-1 w-full rounded-lg border p-3"
                    />
                  </label>
                ))}

                <label className="block text-sm font-semibold">
                  Date and Time
                  <input
                    required
                    type="datetime-local"
                    value={eventForm.date}
                    onChange={(e) => setEventForm({
                      ...eventForm,
                      date: e.target.value,
                    })}
                    className="mt-1 w-full rounded-lg border p-3"
                  />
                </label>

                <label className="block text-sm font-semibold">
                  Ticket Price
                  <input
                    required
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={eventForm.ticket_price}
                    onChange={(e) => setEventForm({
                      ...eventForm,
                      ticket_price: e.target.value,
                    })}
                    className="mt-1 w-full rounded-lg border p-3"
                  />
                </label>

                <label className="block text-sm font-semibold">
                  Available Seats
                  <input
                    required
                    type="number"
                    min="0"
                    value={eventForm.available_seats}
                    onChange={(e) => setEventForm({
                      ...eventForm,
                      available_seats: e.target.value,
                    })}
                    className="mt-1 w-full rounded-lg border p-3"
                  />
                </label>

                <button
                  disabled={busy}
                  className="w-full rounded-lg bg-blue-700 py-3 font-bold text-white"
                >
                  {busy ? 'Saving...' : editingId ? 'Update Event' : 'Create Event'}
                </button>

                {editingId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(null)
                      setEventForm(emptyEvent)
                    }}
                    className="w-full rounded-lg border py-3"
                  >
                    Cancel Editing
                  </button>
                )}
              </form>

              <div className="space-y-3">
                <h3 className="text-xl font-bold">Manage Existing Events</h3>

                {events.map((event) => (
                  <article
                    key={event.id}
                    className="rounded-xl border bg-white p-5"
                  >
                    <h4 className="font-bold">{event.name}</h4>
                    <p className="text-sm text-slate-600">
                      {event.event_code} · {event.available_seats} seats
                    </p>
                    <div className="mt-3 flex gap-2">
                      <button
                        onClick={() => editEvent(event)}
                        className="rounded-lg border px-4 py-2"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => deleteEvent(event.id)}
                        className="rounded-lg bg-red-600 px-4 py-2 text-white"
                      >
                        Delete
                      </button>
                      <button
                        onClick={async () => {
                          const seats = window.prompt('How many seats should be added?')
                          if (!seats || !Number.isInteger(Number(seats)) || Number(seats) <= 0) return
                          try {
                            await api.post(
                              `/api/events/${event.id}/add-seats`,
                              { seats: Number(seats) }
                            )
                            setMessage('Seats added successfully.')
                            await loadEvents()
                          } catch (err) {
                            setError(err.response?.data?.detail || 'Could not add seats.')
                          }
                        }}
                        className="rounded-lg border px-4 py-2"
                      >
                        Add Seats
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}
      </main>

      {selectedEvent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setSelectedEvent(null)}
        >
          <form
            onSubmit={handleBooking}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md space-y-4 rounded-2xl bg-white p-7 shadow-xl"
          >
            <button
              type="button"
              onClick={() => setSelectedEvent(null)}
              className="absolute right-5 top-4 text-xl"
            >
              ✕
            </button>

            <h2 className="text-2xl font-extrabold">Book Tickets</h2>
            <h3 className="font-bold">{selectedEvent.name}</h3>
            <p className="text-slate-600">
              Ticket price: ₹{selectedEvent.ticket_price}
            </p>
            <p className="text-slate-600">
              Available seats: {selectedEvent.available_seats}
            </p>

            <label className="block text-sm font-semibold">
              Number of Tickets
              <input
                required
                type="number"
                min="1"
                max={selectedEvent.available_seats}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="mt-2 w-full rounded-lg border p-3"
              />
            </label>

            <div className="flex justify-between border-t pt-4 text-lg font-bold">
              <span>Total Price</span>
              <span>₹{Number(quantity) * selectedEvent.ticket_price}</span>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                className="flex-1 rounded-lg border py-3"
              >
                Close
              </button>
              <button
                disabled={
                  busy ||
                  !Number.isInteger(Number(quantity)) ||
                  Number(quantity) < 1 ||
                  Number(quantity) > selectedEvent.available_seats
                }
                className="flex-1 rounded-lg bg-blue-700 py-3 font-bold text-white disabled:bg-gray-400"
              >
                {busy ? 'Processing...' : 'Confirm Booking'}
              </button>
            </div>
          </form>
        </div>
      )}

      <footer className="mt-16 bg-slate-950 py-7 text-center text-white">
        <p className="font-bold">Event Ticket Booking System</p>
        <p className="mt-1 text-sm text-slate-400">
          Discover events. Book tickets. Make memories.
        </p>
      </footer>
    </div>
  )
}

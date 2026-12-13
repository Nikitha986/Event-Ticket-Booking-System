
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
    <div className="app-shell">
      <header className="site-header">
        <div className="header-inner">
          <button
            onClick={() => setPage('events')}
            className="brand"
          >
            <span className="brand-symbol" aria-hidden="true">✦</span>
            <span>Event<span className="brand-accent">Booking</span></span>
          </button>

          <nav className="nav-links" aria-label="Main navigation">
            <button
              onClick={() => setPage('events')}
              className={page === 'events' ? 'nav-item is-active' : 'nav-item'}
            >
              Events
            </button>

            {user && (
              <button
                onClick={() => {
                  setPage('bookings')
                  loadBookings()
                }}
                className={page === 'bookings' ? 'nav-item is-active' : 'nav-item'}
              >
                My Bookings
              </button>
            )}

            {user?.role === 'admin' && (
              <button
                onClick={() => setPage('admin')}
                className={page === 'admin' ? 'nav-item is-active' : 'nav-item'}
              >
                Admin
              </button>
            )}

            {!user ? (
              <>
                <button
                  onClick={() => setPage('login')}
                  className={page === 'login' ? 'nav-item is-active' : 'nav-item'}
                >
                  Login
                </button>
                <button
                  onClick={() => setPage('register')}
                  className="nav-register"
                >
                  Register
                </button>
              </>
            ) : (
              <>
                <span className="nav-user">{user.name}</span>
                <button
                  onClick={logout}
                  className="button-danger"
                >
                  Logout
                </button>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="page-wrap">
        {message && (
          <div className="notice notice-success" role="status">
            {message}
            <button className="notice-close" onClick={() => setMessage('')} aria-label="Dismiss message">×</button>
          </div>
        )}

        {error && (
          <div className="notice notice-error" role="alert">
            {error}
            <button className="notice-close" onClick={() => setError('')} aria-label="Dismiss error">×</button>
          </div>
        )}

        {page === 'events' && (
          <>
            <section className="hero-panel">
              <div className="hero-copy">
                <p className="hero-kicker">Good times, one ticket away</p>
                <h1 className="hero-title">
                  Find your next <em>great experience.</em>
                </h1>
                <p className="hero-description">
                  From unforgettable live shows to ideas worth sharing, discover
                  the events you’ll be talking about long after.
                </p>
              </div>
              <div className="hero-decoration" aria-hidden="true"><span>✦</span></div>
            </section>

            {!user ? (
              <div className="signed-out-panel">
                <h2 className="text-2xl font-bold">Sign in to browse events</h2>
                <p className="mt-2 text-slate-600">
                  Log in or create an account to see upcoming events and book tickets.
                </p>
                <button
                  onClick={() => setPage('login')}
                  className="button-primary"
                >
                  Login to browse events
                </button>
              </div>
            ) : (
              <>
                <div className="filters-panel">
              <input
                aria-label="Search events"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search events, categories or venues"
                className="filter-control"
              />

              <select
                aria-label="Filter category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="filter-control"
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
                className="filter-control"
              />

              <input
                aria-label="Minimum price"
                type="number"
                min="0"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                placeholder="Minimum ticket price"
                className="filter-control"
              />

              <label className="date-control">
                <span>From</span>
                <input
                  aria-label="Start date"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </label>

              <label className="date-control">
                <span>To</span>
                <input
                  aria-label="End date"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </label>
                </div>

            <div className="section-heading">
              <div>
                <p className="section-kicker">
                  WHAT'S HAPPENING
                </p>
                <h2 className="section-title">Upcoming Events</h2>
              </div>
              <span className="event-count">
                {filteredEvents.length} {filteredEvents.length === 1 ? 'event' : 'events'}
              </span>
            </div>

            {filteredEvents.length === 0 ? (
              <div className="empty-panel">
                <h3 className="text-xl font-bold">No events available yet</h3>
                <p className="mt-2 text-slate-500">
                  Please check back soon for upcoming events.
                </p>
                {user.role === 'admin' && (
                  <button
                    onClick={() => setPage('admin')}
                    className="button-primary"
                  >
                    Create your first event
                  </button>
                )}
              </div>
            ) : (
              <div className="event-grid">
                {filteredEvents.map((event) => (
                  <article key={event.id} className="event-card">
                    <div className="event-cover">
                      <span className="event-category">{event.category}</span>
                      <span className="event-code">{event.event_code}</span>
                      <span className="event-initial" aria-hidden="true">
                        {event.name.charAt(0).toUpperCase()}
                      </span>
                    </div>

                    <div className="event-card-body">
                      <h3 className="event-title" title={event.name}>{event.name}</h3>
                      <p className="event-meta">
                        <span className="meta-dot" aria-hidden="true" />
                        {event.venue}
                      </p>
                      <p className="event-meta">
                        <span className="meta-dot" aria-hidden="true" />
                        {new Date(event.date).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                        {' · '}
                        {new Date(event.date).toLocaleTimeString(undefined, {
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </p>

                      <div className="event-card-footer">
                        <div>
                          <p className="event-price">
                            ₹{event.ticket_price}
                          </p>
                          <p className="event-seats">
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
                          className="event-book-button"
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
          <section className="auth-panel">
            <p className="section-kicker">
              EVENT BOOKING
            </p>
            <h2 className="auth-title">
              {page === 'login' ? 'Welcome back' : 'Create an account'}
            </h2>
            <p className="auth-description">
              {page === 'login'
                ? 'Sign in to manage your bookings.'
                : 'Register to discover and book events.'}
            </p>

            <form onSubmit={handleAuth} className="form-stack">
              {page === 'register' && (
                <label className="form-label">
                  Full name
                  <input
                    required
                    minLength={2}
                    value={auth.name}
                    onChange={(e) => setAuth({ ...auth, name: e.target.value })}
                    className="form-control"
                  />
                </label>
              )}

              <label className="form-label">
                Email address
                <input
                  required
                  type="email"
                  value={auth.email}
                  onChange={(e) => setAuth({ ...auth, email: e.target.value })}
                  className="form-control"
                />
              </label>

              <label className="form-label">
                Password
                <input
                  required
                  minLength={8}
                  type="password"
                  value={auth.password}
                  onChange={(e) => setAuth({ ...auth, password: e.target.value })}
                  className="form-control"
                />
              </label>

              <button
                disabled={busy}
                className="button-primary auth-submit"
              >
                {busy
                  ? 'Please wait...'
                  : page === 'login' ? 'Login' : 'Create Account'}
              </button>
            </form>

            <p className="auth-switch">
              {page === 'login' ? "Don't have an account?" : 'Already registered?'}
              <button
                onClick={() => {
                  setError('')
                  setPage(page === 'login' ? 'register' : 'login')
                }}
                className="text-button"
              >
                {page === 'login' ? 'Register' : 'Login'}
              </button>
            </p>
          </section>
        )}

        {page === 'bookings' && (
          <section>
            <h2 className="page-title">My Bookings</h2>

            {bookings.length === 0 ? (
              <div className="empty-panel">
                <h3 className="text-xl font-bold">No bookings yet</h3>
                <button
                  onClick={() => setPage('events')}
                  className="button-primary"
                >
                  Explore Events
                </button>
              </div>
            ) : (
              <div className="booking-list">
                {bookings.map((booking) => (
                  <article
                    key={booking.booking_id}
                    className="booking-item"
                  >
                    <div>
                      <h3>{booking.event}</h3>
                      <p className="booking-details">
                        {booking.tickets} tickets · ₹{booking.total_price}
                      </p>
                      <p className="booking-details">
                        Booking #{booking.booking_id} · <span className="status-label">{booking.status}</span>
                      </p>
                    </div>

                    {booking.status === 'confirmed' &&
                      booking.event_date &&
                      new Date(booking.event_date) > new Date() && (
                      <button
                        disabled={busy}
                        onClick={() => cancelBooking(booking.booking_id)}
                        className="button-danger"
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
            <h2 className="page-title admin-heading">Admin Dashboard</h2>

            <div className="grid items-start gap-8 lg:grid-cols-2">
              <form
                onSubmit={saveEvent}
                className="admin-form"
              >
                <h3>
                  {editingId ? 'Update Event' : 'Create Event'}
                </h3>

                {[
                  ['event_code', 'Event Code'],
                  ['name', 'Event Name'],
                  ['category', 'Category'],
                  ['venue', 'Venue'],
                ].map(([key, label]) => (
                  <label key={key} className="form-label">
                    {label}
                    <input
                      required
                      value={eventForm[key]}
                      onChange={(e) => setEventForm({
                        ...eventForm,
                        [key]: e.target.value,
                      })}
                      className="form-control"
                    />
                  </label>
                ))}

                <label className="form-label">
                  Date and Time
                  <input
                    required
                    type="datetime-local"
                    value={eventForm.date}
                    onChange={(e) => setEventForm({
                      ...eventForm,
                      date: e.target.value,
                    })}
                    className="form-control"
                  />
                </label>

                <label className="form-label">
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
                    className="form-control"
                  />
                </label>

                <label className="form-label">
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
                    className="form-control"
                  />
                </label>

                <button
                  disabled={busy}
                  className="button-primary"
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
                    className="button-secondary"
                  >
                    Cancel Editing
                  </button>
                )}
              </form>

              <div>
                <h3 className="admin-list-heading">Manage Existing Events</h3>

                <div className="admin-list">
                {events.map((event) => (
                  <article
                    key={event.id}
                    className="admin-event"
                  >
                    <h4>{event.name}</h4>
                    <p>
                      {event.event_code} · {event.available_seats} seats
                    </p>
                    <div className="admin-actions">
                      <button
                        onClick={() => editEvent(event)}
                        className="button-secondary"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => deleteEvent(event.id)}
                        className="button-danger"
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
                        className="button-secondary"
                      >
                        Add Seats
                      </button>
                    </div>
                  </article>
                ))}
                </div>
              </div>
            </div>
          </section>
        )}
      </main>

      {selectedEvent && (
        <div
          className="modal-backdrop"
          onClick={() => setSelectedEvent(null)}
        >
          <form
            onSubmit={handleBooking}
            onClick={(e) => e.stopPropagation()}
            className="booking-modal"
          >
            <button
              type="button"
              onClick={() => setSelectedEvent(null)}
              className="modal-close"
              aria-label="Close booking dialog"
            >
              ×
            </button>

            <h2>Book Tickets</h2>
            <p className="modal-event-name">{selectedEvent.name}</p>
            <p className="modal-info">
              Ticket price: ₹{selectedEvent.ticket_price}
            </p>
            <p className="modal-info">
              Available seats: {selectedEvent.available_seats}
            </p>

            <label className="form-label">
              Number of Tickets
              <input
                required
                type="number"
                min="1"
                max={selectedEvent.available_seats}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="form-control"
              />
            </label>

            <div className="modal-total">
              <span>Total Price</span>
              <span>₹{Number(quantity) * selectedEvent.ticket_price}</span>
            </div>

            <div className="modal-actions">
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                className="button-secondary"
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
                className="button-primary"
              >
                {busy ? 'Processing...' : 'Confirm Booking'}
              </button>
            </div>
          </form>
        </div>
      )}

      <footer className="site-footer">
        <div className="footer-inner">
          <strong>Event Ticket Booking System</strong>
          <span>Discover events. Book tickets. Make memories.</span>
        </div>
      </footer>
    </div>
  )
}

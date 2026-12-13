
function Navbar() {
  return (
    <header className="bg-white shadow-sm">
      <nav className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">

        {/* Application Logo */}
        <a href="/" className="text-2xl font-bold text-blue-700">
          Event Booking
        </a>

        {/* Navigation Links */}
        <div className="flex items-center gap-6">
          <a href="/events" className="text-gray-700 hover:text-blue-600">
            Events
          </a>

          <a href="/bookings" className="text-gray-700 hover:text-blue-600">
            My Bookings
          </a>

          <a
            href="/login"
            className="bg-blue-600 text-white px-5 py-2 rounded-lg hover:bg-blue-700"
          >
            Login
          </a>
        </div>

      </nav>
    </header>
  );
}

export default Navbar;

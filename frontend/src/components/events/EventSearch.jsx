
import { useState } from 'react'

function EventSearch({ onSearch }) {
  const [searchTerm, setSearchTerm] = useState('')

  const handleChange = (event) => {
    const value = event.target.value

    setSearchTerm(value)
    onSearch(value)
  }

  return (
    <div className="w-full max-w-2xl mx-auto px-6 py-4">
      <input
        type="text"
        value={searchTerm}
        onChange={handleChange}
        placeholder="Search events by name, venue or category..."
        aria-label="Search events"
        className="w-full px-5 py-3 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
      />
    </div>
  )
}

export default EventSearch

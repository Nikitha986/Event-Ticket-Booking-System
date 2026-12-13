
import { useState } from 'react'

function EventFilters({ onFilter }) {
  const [filters, setFilters] = useState({
    category: '',
    date: '',
    maxPrice: '',
  })

  const handleChange = (event) => {
    const { name, value } = event.target

    const updatedFilters = {
      ...filters,
      [name]: value,
    }

    setFilters(updatedFilters)
    onFilter(updatedFilters)
  }

  return (
    <section className="max-w-7xl mx-auto px-6 py-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

        {/* Category Filter */}
        <div>
          <label
            htmlFor="category"
            className="block text-sm font-medium text-gray-700 mb-2"
          >
            Category
          </label>

          <select
            id="category"
            name="category"
            value={filters.category}
            onChange={handleChange}
            className="w-full border border-gray-300 rounded-lg px-4 py-3"
          >
            <option value="">All Categories</option>
            <option value="Concert">Concert</option>
            <option value="Technology">Technology</option>
            <option value="Workshop">Workshop</option>
            <option value="Sports">Sports</option>
            <option value="Conference">Conference</option>
            <option value="Entertainment">Entertainment</option>
          </select>
        </div>

        {/* Date Filter */}
        <div>
          <label
            htmlFor="date"
            className="block text-sm font-medium text-gray-700 mb-2"
          >
            Date
          </label>

          <input
            id="date"
            type="date"
            name="date"
            value={filters.date}
            onChange={handleChange}
            className="w-full border border-gray-300 rounded-lg px-4 py-3"
          />
        </div>

        {/* Maximum Price Filter */}
        <div>
          <label
            htmlFor="maxPrice"
            className="block text-sm font-medium text-gray-700 mb-2"
          >
            Maximum Price (₹)
          </label>

          <input
            id="maxPrice"
            type="number"
            name="maxPrice"
            min="0"
            value={filters.maxPrice}
            onChange={handleChange}
            placeholder="Enter maximum price"
            className="w-full border border-gray-300 rounded-lg px-4 py-3"
          />
        </div>

      </div>
    </section>
  )
}

export default EventFilters


import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi } from 'vitest'
import EventSearch from './EventSearch'

describe('EventSearch Component', () => {
  it('displays a search input', () => {
    render(<EventSearch onSearch={vi.fn()} />)

    expect(
      screen.getByPlaceholderText(/search events/i)
    ).toBeInTheDocument()
  })

  it('calls onSearch when the user enters a search term', async () => {
    const user = userEvent.setup()
    const onSearch = vi.fn()

    render(<EventSearch onSearch={onSearch} />)

    await user.type(
      screen.getByPlaceholderText(/search events/i),
      'Music'
    )

    expect(onSearch).toHaveBeenLastCalledWith('Music')
  })

  it('allows the user to clear the search', async () => {
    const user = userEvent.setup()
    const onSearch = vi.fn()

    render(<EventSearch onSearch={onSearch} />)

    const searchInput = screen.getByPlaceholderText(/search events/i)

    await user.type(searchInput, 'Music')
    await user.clear(searchInput)

    expect(onSearch).toHaveBeenLastCalledWith('')
  })
})

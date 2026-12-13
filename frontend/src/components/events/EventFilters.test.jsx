
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi } from 'vitest'
import EventFilters from './EventFilters'

describe('EventFilters Component', () => {
  it('displays category, date and price filters', () => {
    render(<EventFilters onFilter={vi.fn()} />)

    expect(screen.getByLabelText(/category/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/date/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/maximum price/i)).toBeInTheDocument()
  })

  it('calls onFilter when category is selected', async () => {
    const user = userEvent.setup()
    const onFilter = vi.fn()

    render(<EventFilters onFilter={onFilter} />)

    await user.selectOptions(
      screen.getByLabelText(/category/i),
      'Concert'
    )

    expect(onFilter).toHaveBeenLastCalledWith({
      category: 'Concert',
      date: '',
      maxPrice: '',
    })
  })

  it('calls onFilter when a date is selected', async () => {
    const user = userEvent.setup()
    const onFilter = vi.fn()

    render(<EventFilters onFilter={onFilter} />)

    await user.type(screen.getByLabelText(/date/i), '2027-01-15')

    expect(onFilter).toHaveBeenLastCalledWith({
      category: '',
      date: '2027-01-15',
      maxPrice: '',
    })
  })

  it('calls onFilter when maximum price is entered', async () => {
    const user = userEvent.setup()
    const onFilter = vi.fn()

    render(<EventFilters onFilter={onFilter} />)

    await user.type(
      screen.getByLabelText(/maximum price/i),
      '2000'
    )

    expect(onFilter).toHaveBeenLastCalledWith({
      category: '',
      date: '',
      maxPrice: '2000',
    })
  })
})

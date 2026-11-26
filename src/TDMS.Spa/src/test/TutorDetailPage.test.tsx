import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { TutorDetailPage } from '../pages/TutorDetailPage'
import { AuthProvider } from '../context/AuthContext'
import { api } from '../lib/api'

vi.mock('../lib/api', () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}))

const mockTutorData = {
  id: 'tutor-prof-123',
  userId: 'user-tutor-456',
  fullName: 'Prof. Alan Turing',
  email: 'turing@tdms.local',
  headline: 'Computing & Mathematics Expert',
  biography: 'Experienced mathematics educator.',
  yearsOfExperience: 10,
  hourlyFee: 35000,
  teachingMode: 'Online',
  verificationStatus: 'Verified',
  averageRating: 4.9,
  totalReviewsCount: 12,
  isPublished: true,
  categories: [
    { categoryId: 'cat-math-guid-111', name: 'Advanced Mathematics', gradeLevelTarget: 'University' },
    { categoryId: 'cat-cs-guid-222', name: 'Computer Science', gradeLevelTarget: 'Grade 12' },
  ],
  scheduleSlots: [
    { dayOfWeek: 1, startTime: '10:00', endTime: '12:00' },
  ],
  recentReviews: [],
}

function renderComponent() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <MemoryRouter initialEntries={['/tutors/tutor-prof-123']}>
          <Routes>
            <Route path="/tutors/:id" element={<TutorDetailPage />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>
  )
}

describe('TutorDetailPage - Inquiry Subject Selection Flow', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.setItem(
      'tdms_user',
      JSON.stringify({
        userId: 'student-user-999',
        email: 'student@tdms.local',
        fullName: 'Student User',
        roles: ['ParentStudent'],
        claims: { 'inquiries:create': 'true' },
      })
    )
    localStorage.setItem('tdms_token', 'mock-student-token')
    vi.mocked(api.get).mockResolvedValue(mockTutorData)
  })

  it('allows learner to select a string/UUID category without NaN error and submits inquiry', async () => {
    vi.mocked(api.post).mockResolvedValue({ id: 'inq-1', status: 'Pending' })

    renderComponent()

    // Wait for tutor data to load
    await waitFor(() => {
      expect(screen.getByText('Prof. Alan Turing')).toBeDefined()
    })

    // Click "Send Inquiry" button
    const sendInquiryBtn = screen.getByRole('button', { name: /send inquiry/i })
    fireEvent.click(sendInquiryBtn)

    // Modal should be open
    expect(screen.getByText('Send Inquiry to Prof. Alan Turing')).toBeDefined()

    // Find the subject select dropdown
    const select = screen.getByRole('combobox') as HTMLSelectElement
    expect(select).toBeDefined()
    expect(select.options.length).toBe(3) // Choose a subject... + 2 categories

    // Select the Computer Science subject (UUID string: cat-cs-guid-222)
    fireEvent.change(select, { target: { value: 'cat-cs-guid-222' } })

    // Verify select value is the exact categoryId string, NOT NaN!
    expect(select.value).toBe('cat-cs-guid-222')

    // Enter requirement details
    const textarea = screen.getByPlaceholderText(/Describe your student's goals/i)
    fireEvent.change(textarea, { target: { value: 'Need help with algorithms and discrete math.' } })

    // Submit inquiry
    const submitBtn = screen.getByRole('button', { name: /submit inquiry/i })
    fireEvent.click(submitBtn)

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/api/inquiries', {
        tutorProfileId: 'tutor-prof-123',
        categoryId: 'cat-cs-guid-222',
        initialRequirementSummary: 'Need help with algorithms and discrete math.',
      })
    })
  })

  it('preselects subject when clicking on a category card directly', async () => {
    renderComponent()

    await waitFor(() => {
      expect(screen.getByText('Prof. Alan Turing')).toBeDefined()
    })

    // Click on Advanced Mathematics category card
    const mathCard = screen.getByText('Advanced Mathematics')
    fireEvent.click(mathCard)

    // Modal should open with Advanced Mathematics pre-selected
    expect(screen.getByText('Send Inquiry to Prof. Alan Turing')).toBeDefined()
    const select = screen.getByRole('combobox') as HTMLSelectElement
    expect(select.value).toBe('cat-math-guid-111')
  })
})

import React, { useState, useEffect } from 'react'
import { formatStartTime } from './lib/startTime.js'

// Curriculum links - add your Google Docs and PDF URLs here
// Qualified lessons (3+): add Google Doc URLs
// Potentially qualified/Single (1-2): add PDF URLs
const CURRICULUM_LINKS = {
  // Qualified lessons - Google Docs
  'Cityscape: A Lesson in Architecture': 'https://docs.google.com/document/d/1n33yu75263k9_NQcGCeutMddw8N60gbyPJcmPx4DMI4/edit?tab=t.0#heading=h.t4jioe7i6ng',
  'Photography': 'https://docs.google.com/document/d/1Xx6sdYhi3drzeERLK22ieKCOzbfa6hYw6mCJItCXctg/edit?tab=t.0#heading=h.t4jioe7i6ng',
  'Art That Speaks': null, // TODO: Add URL
  'Tidal Zone Prints': 'https://docs.google.com/document/d/YOUR-DOC-ID/edit', // TODO: Add URL

  // Potentially qualified/Single - PDFs (using school district filenames)
  'Clay Wickiups': null, // TODO: Add when available
  'Mixed Moods': '/pdfs/Mixed Moods_5.pdf',
  'Positively Negative': '/pdfs/PositivelyNegative_5.pdf',
  'Reflections on Buildings': '/pdfs/Reflections on Buildings_2.pdf',
  'Pigment of Imagination': null, // TODO: Add when available
  'Clay Bears & Quail': '/pdfs/Clay Bears & Quail_3.pdf',
  'Drawing Still Life': '/pdfs/Drawing Still Life.pdf',
  'Egyptian Bird Masks': '/pdfs/EgyptianBirdMasks_6.pdf',
  'Fauve Landscape': '/pdfs/Fauve_2 (1).pdf',
  'Finding Balance': null, // TODO: Add when available
  'Heads & Faces': '/pdfs/Heads & Faces_2.pdf',
  'Human Form': null, // TODO: Add when available
  'Lights, Color, Collage': null, // TODO: Add when available
  'Pleasing Pastels': null, // TODO: Add when available
  'Printmaking': null, // TODO: Add when available
  'See Shells': null, // TODO: Add when available
  'Watercolor Ecospheres': null, // TODO: Add when available
  'Watercolor Seascapes': '/pdfs/Watercolor Seascapes_5.pdf',
  'Watercolor Still Life': '/pdfs/WatercolorStillLife_5.pdf',
}

// Helper: Get today's date, or use TEST_DATE if set
function getTodayDate() {
  const testDate = new URLSearchParams(window.location.search).get('testDate')
  if (testDate) {
    // Date-only values (YYYY-MM-DD) parse as UTC midnight, which lands on the
    // previous evening in America/Los_Angeles. Force local midnight so test
    // dates line up with how real class-date strings ("September 2, 2026") parse.
    const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(testDate)
    const d = new Date(isDateOnly ? testDate + 'T00:00:00' : testDate)
    if (!isNaN(d)) return d
  }
  return new Date()
}

// Format date with day of week, no leading zeros (e.g., "Monday, March 4, 2026")
function formatDateNoLeadingZero(dateStr) {
  if (!dateStr) return dateStr
  const date = new Date(dateStr)
  const weekday = date.toLocaleDateString('en-US', { weekday: 'long' })
  const month = date.toLocaleDateString('en-US', { month: 'long' })
  const day = date.getDate() // No leading zero
  const year = date.getFullYear()
  return `${weekday}, ${month} ${day}, ${year}`
}

// Parse CSV line handling quoted fields with commas
function parseCSVLine(line) {
  const result = []
  let current = ''
  let inQuotes = false

  for (let i = 0; i < line.length; i++) {
    const char = line[i]
    const nextChar = line[i + 1]

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        current += '"'
        i++
      } else {
        inQuotes = !inQuotes
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim())
      current = ''
    } else {
      current += char
    }
  }
  result.push(current.trim())
  return result
}

export default function App() {
  const [upcomingClasses, setUpcomingClasses] = useState([])
  const [qualifiedLessons, setQualifiedLessons] = useState([])
  const [potentiallyQualifiedLessons, setPotentiallyQualifiedLessons] = useState([])
  const [singleExperienceLessons, setSingleExperienceLessons] = useState([])
  const [yearsAsDocent, setYearsAsDocent] = useState(0)
  const [availablePdfs, setAvailablePdfs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    fetchAndProcessData()
    fetchAvailablePdfs()
  }, [])

  // Auto-discover PDFs in the public/pdfs folder
  const fetchAvailablePdfs = async () => {
    try {
      const response = await fetch('/api/list-pdfs')
      if (response.ok) {
        const data = await response.json()
        setAvailablePdfs(data.pdfs || [])
      }
    } catch (err) {
      console.log('PDF listing not available (expected in dev mode)')
    }
  }

  // Helper to find PDF for a lesson by filename matching
  const getPdfUrlForLesson = (lessonName) => {
    if (!availablePdfs.length) {
      return CURRICULUM_LINKS[lessonName] // Fallback to manual links
    }

    // Try to find a matching PDF in the available files
    const matchedPdf = availablePdfs.find(pdf => {
      // Normalize names for matching (remove punctuation, make lowercase)
      const pdfNorm = pdf.toLowerCase().replace(/[_\s\.]/g, '')
      const lessonNorm = lessonName.toLowerCase().replace(/[_\s\.]/g, '')
      return pdfNorm.includes(lessonNorm) || lessonNorm.includes(pdfNorm.replace('.pdf', ''))
    })

    if (matchedPdf) {
      return `/pdfs/${matchedPdf}`
    }

    return CURRICULUM_LINKS[lessonName] // Fallback to manual links
  }

  const fetchAndProcessData = async () => {
    try {
      // Try to fetch pre-calculated stats from Netlify function first
      let stats = null
      try {
        const statsResponse = await fetch('/data/stats.json')
        if (statsResponse.ok) {
          stats = await statsResponse.json()
          console.log('Using pre-calculated stats from /data/stats.json')
        }
      } catch (err) {
        console.log('Stats file not available, falling back to live CSV parsing:', err.message)
      }

      // If we have pre-calculated stats, use them
      if (stats && stats.lessons) {
        setQualifiedLessons(stats.lessons.qualified || [])
        setPotentiallyQualifiedLessons(stats.lessons.potential || [])
        setSingleExperienceLessons(stats.lessons.single || [])
      } else {
        // Fallback: Fetch CSV directly from Google Sheets
        const csvUrl = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQj04ZOaev6TJ1MTMeEphGMNps96WhCnB29JpzUGx1cr3wJjWCsGC2x5cVMDier6PXQNkZzIA_DlmmJ/pub?output=csv'
        const response = await fetch(csvUrl)
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`)
        const csvText = await response.text()

        // Parse CSV (comma-separated, handling quoted fields)
        const lines = csvText.split('\n').filter(line => line.trim())
        const headers = parseCSVLine(lines[0])

        // Create array of objects from CSV
        const rows = lines.slice(1).map(line => {
          const values = parseCSVLine(line)
          const obj = {}
          headers.forEach((header, index) => {
            obj[header] = values[index] || ''
          })
          return obj
        })

        // Filter rows where Ian appears in any role
        const ianRows = rows.filter(row => {
          const lead = row['Lead'] || ''
          const assist = row['Assist'] || ''
          const assist2 = row['Assist 2'] || ''
          return lead.includes('Ian') || assist.includes('Ian') || assist2.includes('Ian')
        })

        // Count lessons
        const lessonCounts = {}
        ianRows.forEach(row => {
          const lesson = row['Lesson']
          if (lesson) {
            lessonCounts[lesson] = (lessonCounts[lesson] || 0) + 1
          }
        })

        // Categorize lessons
        const qualified = []
        const potentially = []
        const single = []

        Object.entries(lessonCounts).forEach(([lesson, count]) => {
          if (count >= 3) {
            qualified.push({ lesson, count })
          } else if (count === 2) {
            potentially.push({ lesson, count })
          } else {
            single.push({ lesson, count })
          }
        })

        // Sort
        setQualifiedLessons(qualified.sort((a, b) => b.count - a.count))
        setPotentiallyQualifiedLessons(potentially.sort((a, b) => b.count - a.count))
        setSingleExperienceLessons(single.sort((a, b) => a.lesson.localeCompare(b.lesson)))
      }

      // Calculate years as docent (using test date if provided)
      const firstDate = new Date('2024-10-22')
      const today = getTodayDate()
      const yearsElapsed = Math.floor((today - firstDate) / (1000 * 60 * 60 * 24 * 365.25))
      setYearsAsDocent(yearsElapsed >= 2 ? yearsElapsed : 2)

      // Fetch CSV for upcoming classes (always live)
      const csvUrl = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQj04ZOaev6TJ1MTMeEphGMNps96WhCnB29JpzUGx1cr3wJjWCsGC2x5cVMDier6PXQNkZzIA_DlmmJ/pub?output=csv'
      const response = await fetch(csvUrl)
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`)
      const csvText = await response.text()

      // Parse CSV
      const lines = csvText.split('\n').filter(line => line.trim())
      const headers = parseCSVLine(lines[0])

      // Create array of objects from CSV
      const rows = lines.slice(1).map(line => {
        const values = parseCSVLine(line)
        const obj = {}
        headers.forEach((header, index) => {
          obj[header] = values[index] || ''
        })
        return obj
      })

      // Filter rows where Ian appears in any role
      const ianRows = rows.filter(row => {
        const lead = row['Lead'] || ''
        const assist = row['Assist'] || ''
        const assist2 = row['Assist 2'] || ''
        return lead.includes('Ian') || assist.includes('Ian') || assist2.includes('Ian')
      })

      // Filter upcoming classes (future dates, using test date if provided)
      const today2 = new Date(getTodayDate())
      today2.setHours(0, 0, 0, 0)

      const upcoming = ianRows.filter(row => {
        const dateStr = row['Date']
        if (!dateStr) return false
        const classDate = new Date(dateStr)
        // Check for invalid date
        if (isNaN(classDate.getTime())) return false
        classDate.setHours(0, 0, 0, 0)
        // >= so a class dated today is included (countdown then reads "Today").
        // Both sides are floored to local midnight, so yesterday-or-earlier is still excluded.
        return classDate >= today2
      })

      // Sort by date, then by start time so the earliest of two same-day classes leads.
      const parseTimeToMinutes = (timeStr) => {
        if (!timeStr) return 0
        const m = String(timeStr).trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i)
        if (!m) return 0
        let hours = parseInt(m[1], 10)
        const mins = parseInt(m[2], 10)
        const period = m[3] ? m[3].toUpperCase() : null
        if (period === 'PM' && hours !== 12) hours += 12
        if (period === 'AM' && hours === 12) hours = 0
        return hours * 60 + mins
      }
      setUpcomingClasses(upcoming.sort((a, b) => {
        const dateDiff = new Date(a['Date']) - new Date(b['Date'])
        if (dateDiff !== 0) return dateDiff
        return parseTimeToMinutes(formatStartTime(a['Time'])) - parseTimeToMinutes(formatStartTime(b['Time']))
      }))
      setLoading(false)
    } catch (err) {
      console.error('Error fetching data:', err)
      setError(err.message)
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '2rem' }}>
        <p>Loading your schedule...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div style={{ textAlign: 'center', padding: '2rem', color: '#ef4444' }}>
        <p>Error loading data: {error}</p>
        <button onClick={fetchAndProcessData} style={{ marginTop: '1rem', padding: '0.5rem 1rem' }}>
          Try again
        </button>
      </div>
    )
  }

  const testDate = new URLSearchParams(window.location.search).get('testDate')

  return (
    <div style={{ maxWidth: '720px', margin: '0 auto' }}>
      {testDate && (
        <div style={{
          background: '#7c2d12',
          border: '1px solid #ea580c',
          borderRadius: '0.5rem',
          padding: '0.75rem',
          marginBottom: '1.5rem',
          fontSize: '0.875rem',
          color: '#fed7aa',
        }}>
          ⏰ Testing with date: {getTodayDate().toDateString()}
        </div>
      )}

      {/* Header */}
      <h1 style={{ fontSize: '2rem', marginBottom: '1.5rem', fontWeight: '600' }}>
        Art Docent Schedule
      </h1>

      {/* Upcoming Classes */}
      <div style={{ marginBottom: '2rem' }}>
        {upcomingClasses.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {upcomingClasses.map((cls, idx) => {
              const isNext = idx === 0

              // Days until this class: compare today (or testDate) and class date, both at local midnight
              let daysUntil = null
              if (isNext) {
                const countdownToday = getTodayDate()
                countdownToday.setHours(0, 0, 0, 0)
                const countdownClassDate = new Date(cls['Date'])
                if (!isNaN(countdownClassDate.getTime())) {
                  countdownClassDate.setHours(0, 0, 0, 0)
                  daysUntil = Math.round((countdownClassDate - countdownToday) / (1000 * 60 * 60 * 24))
                }
              }
              const countdownLabel =
                daysUntil === null || daysUntil < 0
                  ? null
                  : daysUntil === 0
                  ? 'Today'
                  : daysUntil === 1
                  ? 'Tomorrow'
                  : `in ${daysUntil} days`

              // The "next" card is a dedicated square with a stacked size hierarchy.
              if (isNext) {
                const nextDate = new Date(cls['Date'])
                const validNextDate = !isNaN(nextDate.getTime())
                // Start time only ("10:30 AM"), even if the Sheet cell holds "10:30 AM - 12:00 PM (90 min)".
                // Skip the trailing " • " when there is no time.
                const startTime = formatStartTime(cls['Time'])
                const dateLine = (validNextDate
                  ? [
                      nextDate.toLocaleDateString('en-US', { weekday: 'short' }),
                      nextDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
                      startTime,
                    ]
                  : [formatDateNoLeadingZero(cls['Date']), startTime]
                ).filter(Boolean).join(' • ')

                const lead = cls['Lead']?.trim() || ''
                const assist1 = cls['Assist']?.trim() || ''
                const assist2 = cls['Assist 2']?.trim() || ''
                const ianIsLead = lead.includes('Ian')
                const hasLead = lead.length > 0
                const people = []
                if (lead) people.push({ name: lead, isIan: lead.includes('Ian') })
                if (assist1) people.push({ name: assist1, isIan: assist1.includes('Ian') })
                if (assist2) people.push({ name: assist2, isIan: assist2.includes('Ian') })

                const heroSize = 'clamp(2.75rem, 13vw, 8.5rem)'
                const lessonSize = 'clamp(1.6rem, 7.5vw, 4.75rem)'
                const teacherSize = 'clamp(1.15rem, 5vw, 3.15rem)'
                const smallSize = 'clamp(0.9rem, 3.6vw, 2rem)'
                // Let long words/titles break instead of running off the right edge of the card.
                const wrapText = { overflowWrap: 'anywhere', wordBreak: 'break-word', minWidth: 0, maxWidth: '100%' }

                return (
                  <div
                    key={idx}
                    style={{
                      background: '#d946a6',
                      borderRadius: '0.5rem',
                      padding: '1.25rem 1.5rem',
                      color: '#fff',
                      border: 'none',
                      transform: 'scale(1.02)',
                      boxShadow: '0 4px 12px rgba(217, 70, 166, 0.3)',
                      aspectRatio: '1 / 1',
                      display: 'flex',
                      flexDirection: 'column',
                      // Vertical centering via auto margins on the first/last child (below) instead of
                      // justifyContent:'center', so an overlong card scrolls from its top rather than clipping it.
                      justifyContent: 'flex-start',
                      overflowX: 'hidden',
                      overflowY: 'auto',
                      boxSizing: 'border-box',
                      minWidth: 0,
                    }}
                  >
                    <div style={{ ...wrapText, fontSize: smallSize, opacity: 0.85, marginTop: 'auto', marginBottom: '0.15rem', lineHeight: 1.15 }}>
                      {dateLine}
                    </div>
                    {countdownLabel && (
                      <div style={{ fontSize: heroSize, fontWeight: '700', lineHeight: 1.0, marginBottom: '0.15rem', color: '#fff' }}>
                        {countdownLabel}
                      </div>
                    )}
                    {getPdfUrlForLesson(cls['Lesson']) ? (
                      <a
                        href={getPdfUrlForLesson(cls['Lesson'])}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          fontSize: lessonSize,
                          fontWeight: '700',
                          marginBottom: '0.15rem',
                          display: 'block',
                          textDecoration: 'none',
                          color: '#fff',
                          cursor: 'pointer',
                          opacity: 0.9,
                          lineHeight: 1.05,
                          transition: 'opacity 0.2s',
                          ...wrapText,
                        }}
                        onMouseEnter={(e) => e.target.style.opacity = '0.7'}
                        onMouseLeave={(e) => e.target.style.opacity = '0.9'}
                      >
                        {cls['Lesson']}
                      </a>
                    ) : (
                      <div style={{ ...wrapText, fontSize: lessonSize, fontWeight: '700', marginBottom: '0.15rem', lineHeight: 1.05 }}>
                        {cls['Lesson']}
                      </div>
                    )}
                    <div style={{ ...wrapText, fontSize: teacherSize, opacity: 0.95, marginBottom: '0.15rem', lineHeight: 1.15 }}>
                      {cls['Teacher']}
                    </div>
                    <div style={{ ...wrapText, fontSize: teacherSize, opacity: 0.8, marginBottom: '0.15rem', lineHeight: 1.15 }}>
                      @ {cls['School']}
                      {cls['Grade'] && (
                        <span style={{ fontSize: smallSize, opacity: 0.85 }}> · Grade {cls['Grade']}</span>
                      )}
                    </div>
                    <div style={{ ...wrapText, fontSize: smallSize, opacity: 0.9, marginBottom: 'auto', lineHeight: 1.25 }}>
                      {!hasLead && (
                        <div style={{ color: '#fca5a5', marginBottom: '0.2rem' }}>
                          ⚠️ No lead assigned
                        </div>
                      )}
                      {people.map((person, pIdx) => (
                        <div
                          key={pIdx}
                          style={{
                            ...wrapText,
                            color: person.isIan && ianIsLead ? '#fda4af' : '#d1d5db',
                            fontWeight: person.isIan && ianIsLead ? '600' : 'normal'
                          }}
                        >
                          {person.name}
                        </div>
                      ))}
                    </div>
                  </div>
                )
              }

              return (
                <div
                  key={idx}
                  style={{
                    background: isNext ? '#d946a6' : '#374151',
                    borderRadius: '0.5rem',
                    padding: '1rem',
                    color: '#fff',
                    border: isNext ? 'none' : '0.5px solid #4b5563',
                    transform: isNext ? 'scale(1.02)' : 'scale(1)',
                    boxShadow: isNext ? '0 4px 12px rgba(217, 70, 166, 0.3)' : 'none',
                    ...(isNext
                      ? {
                          aspectRatio: '1 / 1',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'center',
                          overflow: 'auto',
                        }
                      : {}),
                  }}
                >
                  <div style={{ fontSize: '0.875rem', opacity: isNext ? 0.9 : 0.7, marginBottom: '0.25rem' }}>
                    {[formatDateNoLeadingZero(cls['Date']), formatStartTime(cls['Time'])].filter(Boolean).join(' • ')}
                  </div>
                  {isNext && countdownLabel && (
                    <div style={{ fontSize: '1.5rem', fontWeight: '700', lineHeight: 1.1, marginBottom: '0.5rem', color: '#fff' }}>
                      {countdownLabel}
                    </div>
                  )}
                  {getPdfUrlForLesson(cls['Lesson']) ? (
                    <a
                      href={getPdfUrlForLesson(cls['Lesson'])}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        fontSize: isNext ? '1.125rem' : '1rem',
                        fontWeight: '600',
                        marginBottom: '0.25rem',
                        display: 'block',
                        textDecoration: 'none',
                        color: '#fff',
                        cursor: 'pointer',
                        opacity: 0.9,
                        transition: 'opacity 0.2s'
                      }}
                      onMouseEnter={(e) => e.target.style.opacity = '0.7'}
                      onMouseLeave={(e) => e.target.style.opacity = '0.9'}
                    >
                      {cls['Lesson']}
                    </a>
                  ) : (
                    <div style={{ fontSize: isNext ? '1.125rem' : '1rem', fontWeight: '600', marginBottom: '0.25rem' }}>
                      {cls['Lesson']}
                    </div>
                  )}

                  <div style={{ fontSize: '0.9rem', opacity: isNext ? 0.9 : 0.7, marginBottom: '0.5rem' }}>
                    {cls['Teacher']} @ {cls['School']}
                    {cls['Grade'] && ` (Grade ${cls['Grade']})`}
                  </div>

                  {/* Leads and Assists */}
                  <div style={{ fontSize: '0.85rem', opacity: isNext ? 0.85 : 0.65, marginBottom: '0.5rem' }}>
                    {(() => {
                      const lead = cls['Lead']?.trim() || ''
                      const assist1 = cls['Assist']?.trim() || ''
                      const assist2 = cls['Assist 2']?.trim() || ''

                      const ianIsLead = lead.includes('Ian')
                      const hasLead = lead.length > 0

                      // Build list of people with their highlighting
                      const people = []
                      if (lead) people.push({ name: lead, isIan: lead.includes('Ian') })
                      if (assist1) people.push({ name: assist1, isIan: assist1.includes('Ian') })
                      if (assist2) people.push({ name: assist2, isIan: assist2.includes('Ian') })

                      return (
                        <div>
                          {!hasLead && (
                            <div style={{ color: '#fca5a5', fontSize: '0.8rem', marginBottom: '0.3rem' }}>
                              ⚠️ No lead assigned
                            </div>
                          )}
                          {people.length > 0 && (
                            <div>
                              {people.map((person, idx) => (
                                <span key={idx}>
                                  <span style={{
                                    color: person.isIan && ianIsLead ? (isNext ? '#fda4af' : '#86efac') : '#d1d5db',
                                    fontWeight: person.isIan && ianIsLead ? '600' : 'normal'
                                  }}>
                                    {person.name}
                                  </span>
                                  {idx < people.length - 1 && <span style={{ color: '#d1d5db' }}>, </span>}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      )
                    })()}
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <div style={{
            background: '#1f2937',
            border: '0.5px solid #374151',
            borderRadius: '0.5rem',
            padding: '1.5rem',
            textAlign: 'center',
            color: '#9ca3af',
          }}>
            🚀 No upcoming classes this season<br />
            <span style={{ fontSize: '0.875rem' }}>Check back in fall!</span>
          </div>
        )}
      </div>

      {/* Stats Card */}
      <div style={{
        background: '#1f2937',
        border: '0.5px solid #374151',
        borderRadius: '0.75rem',
        padding: '1.5rem',
      }}>
        <h2 style={{ fontSize: '1.1rem', marginBottom: '1.5rem', fontWeight: '600' }}>
          📊 Your Stats
        </h2>

        <div style={{ marginBottom: '1.5rem' }}>
          <div style={{ fontSize: '0.875rem', color: '#9ca3af' }}>
            <span style={{ fontWeight: '600', color: '#f3f4f6' }}>
              {yearsAsDocent} {yearsAsDocent === 1 ? 'year' : 'years'}, since 2024
            </span>
          </div>
        </div>

        {/* Qualified */}
        <div style={{ marginBottom: '1.5rem', paddingBottom: '1.5rem', borderBottom: '0.5px solid #374151' }}>
          <h3 style={{ fontSize: '0.95rem', fontWeight: '600', marginBottom: '0.75rem', color: '#4ade80' }}>
            🏆 Qualified to Lead (3+ times)
          </h3>
          {qualifiedLessons.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {qualifiedLessons.map((item, idx) => {
                const curriculumUrl = getPdfUrlForLesson(item.lesson)
                return (
                  <div key={idx} style={{ fontSize: '0.95rem', color: '#e5e7eb', marginBottom: '0.35rem' }}>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem' }}>
                      {curriculumUrl && curriculumUrl !== 'https://docs.google.com/document/d/YOUR-DOC-ID/edit' ? (
                        <a href={curriculumUrl} target="_blank" rel="noopener noreferrer"
                          style={{ color: '#e5e7eb', textDecoration: 'dotted underline', cursor: 'pointer' }}>
                          {item.lesson}
                        </a>
                      ) : (
                        <span>{item.lesson}</span>
                      )}
                      <span style={{ color: '#9ca3af', fontSize: '0.875rem' }}>({item.count}x)</span>
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <div style={{ fontSize: '0.9rem', color: '#6b7280' }}>None yet</div>
          )}
        </div>

        {/* Potentially Qualified */}
        <div style={{ marginBottom: '1.5rem', paddingBottom: '1.5rem', borderBottom: '0.5px solid #374151' }}>
          <h3 style={{ fontSize: '0.95rem', fontWeight: '600', marginBottom: '0.75rem', color: '#fbbf24' }}>
            ⭐ Potentially Qualified (2 times)
          </h3>
          {potentiallyQualifiedLessons.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {potentiallyQualifiedLessons.map((item, idx) => {
                const curriculumUrl = getPdfUrlForLesson(item.lesson)
                return (
                  <div key={idx} style={{ fontSize: '0.95rem', color: '#e5e7eb', marginBottom: '0.35rem' }}>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem' }}>
                      {curriculumUrl && curriculumUrl !== 'https://docs.google.com/document/d/YOUR-DOC-ID/edit' ? (
                        <a href={curriculumUrl} target="_blank" rel="noopener noreferrer"
                          style={{ color: '#e5e7eb', textDecoration: 'dotted underline', cursor: 'pointer' }}>
                          {item.lesson}
                        </a>
                      ) : (
                        <span>{item.lesson}</span>
                      )}
                      <span style={{ color: '#9ca3af', fontSize: '0.875rem' }}>({item.count}x)</span>
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <div style={{ fontSize: '0.9rem', color: '#6b7280' }}>None yet</div>
          )}
        </div>

        {/* Single Experience */}
        {singleExperienceLessons.length > 0 && (
          <div>
            <h3 style={{ fontSize: '0.95rem', fontWeight: '600', marginBottom: '0.75rem', color: '#60a5fa' }}>
              ✨ Single Experience (1 time)
            </h3>
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '0.75rem',
              fontSize: '0.875rem',
              color: '#9ca3af',
            }}>
              {singleExperienceLessons.map((item, idx) => {
                const curriculumUrl = getPdfUrlForLesson(item.lesson)
                return (
                  <div key={idx} style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem', marginBottom: '0.35rem' }}>
                    {curriculumUrl && curriculumUrl !== 'https://docs.google.com/document/d/YOUR-DOC-ID/edit' ? (
                      <a href={curriculumUrl} target="_blank" rel="noopener noreferrer"
                        style={{ color: '#e5e7eb', textDecoration: 'dotted underline', cursor: 'pointer', flex: 1 }}>
                        {item.lesson}
                      </a>
                    ) : (
                      <span style={{ flex: 1 }}>{item.lesson}</span>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>

      {/* Footer spacer */}
      <div style={{ height: '2rem' }} />
    </div>
  )
}

const MONTH_MAP = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
}

const WEEKDAY_MAP = {
  sunday: 0,
  sun: 0,
  monday: 1,
  mon: 1,
  tuesday: 2,
  tue: 2,
  tues: 2,
  wednesday: 3,
  wed: 3,
  thursday: 4,
  thu: 4,
  thur: 4,
  thurs: 4,
  friday: 5,
  fri: 5,
  saturday: 6,
  sat: 6,
}

export function getTodayISO() {
  const now = new Date()
  return formatDateISO(now)
}

export function parseISODate(isoStr) {
  if (!isoStr || typeof isoStr !== 'string') return null
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoStr.trim())
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2]) - 1
  const day = Number(match[3])
  const date = new Date(year, month, day)
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month ||
    date.getDate() !== day
  ) {
    return null
  }
  return date
}

export function formatDateISO(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return null
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function addDaysISO(isoStr, days) {
  const base = parseISODate(isoStr)
  if (!base) return null
  const next = new Date(base.getFullYear(), base.getMonth(), base.getDate() + days)
  return formatDateISO(next)
}

export function formatDisplayDate(isoStr) {
  if (!isoStr) return 'Not Set'
  const date = parseISODate(isoStr)
  if (!date) return 'Not Set'
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function isTaskOverdue(task, referenceISO = getTodayISO()) {
  if (!task || task.status === 'Completed' || !task.deadline) return false
  const deadlineDate = parseISODate(task.deadline)
  const refDate = parseISODate(referenceISO)
  if (!deadlineDate || !refDate) return false
  return deadlineDate.getTime() < refDate.getTime()
}

function buildValidDate(year, monthIndex, day) {
  const d = new Date(year, monthIndex, day)
  if (
    d.getFullYear() !== year ||
    d.getMonth() !== monthIndex ||
    d.getDate() !== day
  ) {
    return null
  }
  return formatDateISO(d)
}

/**
 * Resolves explicit or relative date strings against a reference ISO date (YYYY-MM-DD).
 * Returns null if missing, vague, or invalid—never fabricates a deadline.
 */
export function resolveDeadlineDate(rawText, referenceISO = getTodayISO()) {
  if (!rawText || typeof rawText !== 'string') return null
  const refDate = parseISODate(referenceISO) || parseISODate(getTodayISO())
  const refYear = refDate.getFullYear()
  const cleaned = rawText
    .trim()
    .replace(/[.,;!?]+$/g, '')
    .replace(/\b(\d{1,2})(st|nd|rd|th)\b/gi, '$1')
    .replace(/\s+/g, ' ')

  const lower = cleaned.toLowerCase()

  // Reject clearly vague/ambiguous markers
  if (/^(asap|soon|tbd|later|sometime|next quarter|q[1-4]|when ready|not set|none|n\/a)$/i.test(lower)) {
    return null
  }

  // 1. ISO YYYY-MM-DD or YYYY/MM/DD
  let m = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(cleaned)
  if (m) {
    return buildValidDate(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  }

  // 2. DD/MM/YYYY or MM/DD/YYYY or DD-MM-YYYY
  m = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(cleaned)
  if (m) {
    const first = Number(m[1])
    const second = Number(m[2])
    const year = Number(m[3])
    if (first > 12) {
      return buildValidDate(year, second - 1, first)
    }
    if (second > 12) {
      return buildValidDate(year, first - 1, second)
    }
    return buildValidDate(year, first - 1, second)
  }

  // 3. "Month DD[, YYYY]" e.g. "December 22", "Dec 22, 2026"
  m = /^([a-z]+)\s+(\d{1,2})(?:,?\s*(\d{4}))?$/i.exec(cleaned)
  if (m && MONTH_MAP[m[1].toLowerCase()] !== undefined) {
    const monthIndex = MONTH_MAP[m[1].toLowerCase()]
    const day = Number(m[2])
    let year = m[3] ? Number(m[3]) : refYear
    let resolved = buildValidDate(year, monthIndex, day)
    if (!m[3] && resolved) {
      const candidate = parseISODate(resolved)
      const diffDays = (candidate.getTime() - refDate.getTime()) / (1000 * 60 * 60 * 24)
      if (diffDays < -30) {
        resolved = buildValidDate(refYear + 1, monthIndex, day)
      }
    }
    return resolved
  }

  // 4. "DD Month[ YYYY]" e.g. "25 December", "25 Dec 2026"
  m = /^(\d{1,2})\s+([a-z]+)(?:,?\s*(\d{4}))?$/i.exec(cleaned)
  if (m && MONTH_MAP[m[2].toLowerCase()] !== undefined) {
    const day = Number(m[1])
    const monthIndex = MONTH_MAP[m[2].toLowerCase()]
    let year = m[3] ? Number(m[3]) : refYear
    let resolved = buildValidDate(year, monthIndex, day)
    if (!m[3] && resolved) {
      const candidate = parseISODate(resolved)
      const diffDays = (candidate.getTime() - refDate.getTime()) / (1000 * 60 * 60 * 24)
      if (diffDays < -30) {
        resolved = buildValidDate(refYear + 1, monthIndex, day)
      }
    }
    return resolved
  }

  // 5. Relative keywords
  if (lower === 'today' || lower === 'eod' || lower === 'end of day') {
    return formatDateISO(refDate)
  }
  if (lower === 'tomorrow' || lower === 'tmrw') {
    return addDaysISO(formatDateISO(refDate), 1)
  }
  if (lower === 'day after tomorrow') {
    return addDaysISO(formatDateISO(refDate), 2)
  }
  if (lower === 'next week') {
    return addDaysISO(formatDateISO(refDate), 7)
  }
  if (lower === 'end of week' || lower === 'eow' || lower === 'end of this week') {
    const refDay = refDate.getDay()
    const daysToFriday = refDay <= 5 ? (5 - refDay || 7) : 6
    return addDaysISO(formatDateISO(refDate), daysToFriday)
  }

  // "in N days/weeks"
  m = /^in\s+(\d+)\s+(day|days|week|weeks)$/i.exec(lower)
  if (m) {
    const amount = Number(m[1])
    const multiplier = m[2].startsWith('week') ? 7 : 1
    return addDaysISO(formatDateISO(refDate), amount * multiplier)
  }

  // "[this|next|on] <weekday>"
  m = /^(?:(this|next|on)\s+)?(monday|mon|tuesday|tue|tues|wednesday|wed|thursday|thu|thur|thurs|friday|fri|saturday|sat|sunday|sun)$/i.exec(
    lower
  )
  if (m) {
    const modifier = m[1] ? m[1].toLowerCase() : ''
    const targetDay = WEEKDAY_MAP[m[2].toLowerCase()]
    const refDay = refDate.getDay()
    let delta = (targetDay - refDay + 7) % 7
    if (delta === 0) delta = 7

    if (modifier === 'next') {
      // If reference day is Mon-Fri and targetDay is later this same week,
      // "next <weekday>" shifts to the following week.
      if (refDay >= 1 && refDay <= 5 && targetDay > refDay) {
        delta += 7
      }
    }
    return addDaysISO(formatDateISO(refDate), delta)
  }

  return null
}

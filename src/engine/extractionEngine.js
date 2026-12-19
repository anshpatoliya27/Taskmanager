import { getTodayISO, resolveDeadlineDate } from '../utils/dateUtils'

const NON_ACTION_HEADER_RE =
  /^(agenda|attendees|participants|present|date|time|location|meeting\s*notes?|notes?|summary|overview|topics?|background|context|recap|minutes)\s*:/i

const DISCUSSION_ONLY_RE =
  /^(we|the team|everyone|all|they|stakeholders?|management)\s+(discussed|talked about|reviewed|agreed|noted|mentioned|chatted|brainstormed|explored|debated|considered|looked at|shared|acknowledged)\b/i

const PAST_NARRATIVE_RE =
  /^(last week|yesterday|earlier|previously|in the last sprint)\s+(we|the team|they)\b/i

const ACTION_VERBS = new Set([
  'add',
  'align',
  'analyze',
  'audit',
  'build',
  'check',
  'clean',
  'cleanup',
  'complete',
  'configure',
  'confirm',
  'coordinate',
  'create',
  'debug',
  'deliver',
  'deploy',
  'design',
  'document',
  'draft',
  'edit',
  'email',
  'enable',
  'ensure',
  'evaluate',
  'export',
  'finalize',
  'finish',
  'fix',
  'follow',
  'followup',
  'generate',
  'implement',
  'improve',
  'integrate',
  'investigate',
  'launch',
  'migrate',
  'monitor',
  'notify',
  'optimize',
  'organize',
  'patch',
  'plan',
  'prepare',
  'present',
  'publish',
  'refactor',
  'release',
  'remove',
  'research',
  'resolve',
  'review',
  'run',
  'schedule',
  'send',
  'set',
  'setup',
  'share',
  'ship',
  'submit',
  'sync',
  'test',
  'track',
  'update',
  'upgrade',
  'upload',
  'validate',
  'verify',
  'write',
])

const VAGUE_DEADLINE_RE =
  /^(asap|soon|tbd|later|sometime|next quarter|q[1-4]|when ready|not set|none|n\/a)$/i

const DATE_EXPRESSION_RE =
  /\b(?:by|due(?:\s+on)?|before|until|on)\s+((?:\d{4}[-/]\d{1,2}[-/]\d{1,2})|(?:\d{1,2}[-/]\d{1,2}[-/]\d{4})|(?:(?:jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s*\d{4})?)|(?:\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)(?:,?\s*\d{4})?)|(?:today|tomorrow|tmrw|day after tomorrow|next week|end of (?:this )?week|eow|eod|end of day)|(?:in\s+\d+\s+(?:days?|weeks?))|(?:(?:this|next)\s+)?(?:monday|mon|tuesday|tue|tues|wednesday|wed|thursday|thu|thur|thurs|friday|fri|saturday|sat|sunday|sun)|(?:asap|soon|tbd|later))\b[.!?]*$/i

const STANDALONE_TRAILING_REL_DATE_RE =
  /\b(today|tomorrow|tmrw|day after tomorrow|next week|end of (?:this )?week|eow|eod|end of day|asap)\b[.!?]*$/i

const BLOCK_KV_RE =
  /^(task|action(?:\s+item)?|todo|title|owner|assignee|assigned\s+to|role|deadline|due(?:\s+date)?)\s*:\s*(.+)$/i

function capitalizeTitle(text) {
  const trimmed = (text || '')
    .trim()
    .replace(/^[-:•*\s]+/, '')
    .replace(/[.,;:]+$/, '')
    .trim()
  if (!trimmed) return ''
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1)
}

function stripListMarker(line) {
  const cleanMd = line
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
  const checkboxMatch = /^\s*(?:[-*•]\s*)?\[\s*[xX ]?\s*\]\s+(.*)$/.exec(cleanMd)
  if (checkboxMatch) {
    return { text: checkboxMatch[1].trim(), isExplicitMarker: true }
  }
  const bulletMatch = /^\s*(?:[-*•]+|\d+[.)])\s+(.*)$/.exec(cleanMd)
  if (bulletMatch) {
    return { text: bulletMatch[1].trim(), isExplicitMarker: false }
  }
  return { text: cleanMd.trim(), isExplicitMarker: false }
}

function collectRoleNames(roles = [], teamMembers = []) {
  const map = new Map()
  for (const r of roles) {
    if (r?.name?.trim()) {
      map.set(r.name.trim().toLowerCase(), r.name.trim())
    }
  }
  for (const m of teamMembers) {
    if (m?.role?.trim()) {
      const key = m.role.trim().toLowerCase()
      if (!map.has(key)) map.set(key, m.role.trim())
    }
  }
  return Array.from(map.values()).sort((a, b) => b.length - a.length)
}

function matchTeamMemberByName(rawName, teamMembers = []) {
  if (!rawName || !teamMembers.length) return null
  const needle = rawName.trim().toLowerCase()
  if (!needle) return null

  const exactMatches = teamMembers.filter((m) => m.name.trim().toLowerCase() === needle)
  if (exactMatches.length === 1) return exactMatches[0]

  const firstNameMatches = teamMembers.filter(
    (m) => m.name.trim().toLowerCase().split(/\s+/)[0] === needle
  )
  if (firstNameMatches.length === 1) return firstNameMatches[0]

  return null
}

function matchRole(rawRole, roleNames = [], teamMembers = []) {
  if (!rawRole) return null
  const needle = rawRole.trim().toLowerCase().replace(/^the\s+/i, '')
  const matchedRoleName = roleNames.find((r) => r.toLowerCase() === needle)
  if (!matchedRoleName) return null

  const candidates = teamMembers.filter(
    (m) => (m.role || '').trim().toLowerCase() === matchedRoleName.toLowerCase()
  )

  if (candidates.length === 1) {
    return {
      roleName: matchedRoleName,
      ownerId: candidates[0].id,
      ownerMatchReason: 'unique_role',
      ambiguousCandidates: [],
    }
  }

  if (candidates.length > 1) {
    return {
      roleName: matchedRoleName,
      ownerId: null,
      ownerMatchReason: 'ambiguous_role',
      ambiguousCandidates: candidates,
    }
  }

  return {
    roleName: matchedRoleName,
    ownerId: null,
    ownerMatchReason: 'unassigned',
    ambiguousCandidates: [],
  }
}

function resolveAssigneeToken(token, teamMembers = [], roleNames = []) {
  if (!token) {
    return {
      ownerId: null,
      mentionedName: null,
      mentionedRole: null,
      ownerMatchReason: 'unassigned',
      ambiguousCandidates: [],
    }
  }

  const cleaned = token.trim().replace(/^@/, '').replace(/^the\s+/i, '').trim()
  if (!cleaned || /^(unassigned|none|tbd|n\/a)$/i.test(cleaned)) {
    return {
      ownerId: null,
      mentionedName: null,
      mentionedRole: null,
      ownerMatchReason: 'unassigned',
      ambiguousCandidates: [],
    }
  }

  const memberMatch = matchTeamMemberByName(cleaned, teamMembers)
  if (memberMatch) {
    return {
      ownerId: memberMatch.id,
      mentionedName: memberMatch.name,
      mentionedRole: memberMatch.role || null,
      ownerMatchReason: 'explicit_name',
      ambiguousCandidates: [],
    }
  }

  const roleMatch = matchRole(cleaned, roleNames, teamMembers)
  if (roleMatch) {
    return {
      ownerId: roleMatch.ownerId,
      mentionedName: null,
      mentionedRole: roleMatch.roleName,
      ownerMatchReason: roleMatch.ownerMatchReason,
      ambiguousCandidates: roleMatch.ambiguousCandidates,
    }
  }

  return {
    ownerId: null,
    mentionedName: cleaned,
    mentionedRole: null,
    ownerMatchReason: 'unassigned',
    ambiguousCandidates: [],
  }
}

function extractTrailingDeadline(text, meetingDate) {
  let working = text.trim()
  let deadline = null
  let deadlineText = null

  const explicitKvMatch =
    /(?:^|[.|;]\s*)(?:deadline|due(?:\s+date)?|by)\s*:\s*([^|;]+?)(?:[.|;]|$)/i.exec(working)
  if (explicitKvMatch) {
    const rawDate = explicitKvMatch[1].trim()
    deadlineText = rawDate
    deadline = resolveDeadlineDate(rawDate, meetingDate)
    working = (
      working.slice(0, explicitKvMatch.index) +
      ' ' +
      working.slice(explicitKvMatch.index + explicitKvMatch[0].length)
    ).trim()
    return { text: working, deadline, deadlineText }
  }

  const dateMatch = DATE_EXPRESSION_RE.exec(working)
  if (dateMatch) {
    const rawDate = dateMatch[1].trim()
    const resolved = resolveDeadlineDate(rawDate, meetingDate)
    if (resolved || VAGUE_DEADLINE_RE.test(rawDate)) {
      deadline = resolved
      deadlineText = rawDate
      working = working.slice(0, dateMatch.index).trim()
      return { text: working, deadline, deadlineText }
    }
  }

  const standaloneMatch = STANDALONE_TRAILING_REL_DATE_RE.exec(working)
  if (standaloneMatch) {
    const rawDate = standaloneMatch[1].trim()
    const resolved = resolveDeadlineDate(rawDate, meetingDate)
    if (resolved || VAGUE_DEADLINE_RE.test(rawDate)) {
      deadline = resolved
      deadlineText = rawDate
      working = working.slice(0, standaloneMatch.index).trim()
    }
  }

  return { text: working, deadline, deadlineText }
}

function parseStructuredPipeOrBlockLine(text, meetingDate, teamMembers, roleNames) {
  const parts = text
    .split(/\s*[|;]\s*/)
    .map((p) => p.trim())
    .filter(Boolean)

  const kvHits = parts.map((p) => BLOCK_KV_RE.exec(p))
  if (kvHits.some(Boolean)) {
    let taskText = ''
    let ownerToken = ''
    let roleToken = ''
    let deadlineToken = ''
    let hasTaskKey = false

    parts.forEach((part, idx) => {
      const kv = kvHits[idx]
      if (!kv) {
        if (!taskText) taskText = part
        return
      }
      const key = kv[1].toLowerCase()
      const val = kv[2].trim().replace(/[.]+$/, '')
      if (/^(task|action(?:\s+item)?|todo|title)$/.test(key)) {
        taskText = val
        hasTaskKey = true
      } else if (/^(owner|assignee|assigned\s+to)$/.test(key)) {
        ownerToken = val
      } else if (key === 'role') {
        roleToken = val
      } else if (/^(deadline|due(?:\s+date)?)$/.test(key)) {
        deadlineToken = val
      }
    })

    if (!hasTaskKey && parts.length < 2) return null
    if (!taskText) return null

    const deadlineExtracted = deadlineToken
      ? {
          text: taskText,
          deadline: resolveDeadlineDate(deadlineToken, meetingDate),
          deadlineText: deadlineToken,
        }
      : extractTrailingDeadline(taskText, meetingDate)

    let assigneeInfo = resolveAssigneeToken(ownerToken, teamMembers, roleNames)
    if (!ownerToken && roleToken) {
      assigneeInfo = resolveAssigneeToken(roleToken, teamMembers, roleNames)
    } else if (roleToken && !assigneeInfo.mentionedRole) {
      const matchedRole = matchRole(roleToken, roleNames, teamMembers)
      assigneeInfo.mentionedRole = matchedRole ? matchedRole.roleName : roleToken
    }

    return {
      title: capitalizeTitle(deadlineExtracted.text),
      ...assigneeInfo,
      deadline: deadlineExtracted.deadline,
      deadlineText: deadlineExtracted.deadlineText,
    }
  }

  // Positional pipe format: "Ansh | Complete dashboard | 2026-12-22"
  if (text.includes('|') && parts.length >= 2) {
    if (parts.every((p) => /^[-:]+$/.test(p))) return null
    if (/^(owner|assignee|name|member)$/i.test(parts[0]) && /^(task|action|title)$/i.test(parts[1])) {
      return null
    }
    const [col0, col1, col2] = parts
    const col0IsAssignee =
      Boolean(matchTeamMemberByName(col0, teamMembers)) ||
      Boolean(matchRole(col0, roleNames, teamMembers)) ||
      (col0.split(/\s+/).length <= 2 && col1.split(/\s+/).length >= 2 && /^[A-Z]/.test(col0))

    const rawTask = col0IsAssignee ? col1 : col0
    const rawOwner = col0IsAssignee ? col0 : col1
    const assigneeInfo = resolveAssigneeToken(rawOwner, teamMembers, roleNames)
    const deadline = col2 ? resolveDeadlineDate(col2, meetingDate) : null

    return {
      title: capitalizeTitle(rawTask),
      ...assigneeInfo,
      deadline,
      deadlineText: col2 || null,
    }
  }

  return null
}

function parseLine(rawLine, isMultilineBlock, meetingDate, teamMembers, roleNames) {
  const { text: stripped, isExplicitMarker } = stripListMarker(rawLine)
  if (!stripped || stripped.length < 4) return null

  if (!isMultilineBlock) {
    if (/^#{1,6}\s+/.test(stripped) || NON_ACTION_HEADER_RE.test(stripped)) {
      return null
    }
    if (DISCUSSION_ONLY_RE.test(stripped) || PAST_NARRATIVE_RE.test(stripped)) {
      return null
    }
  }

  if (stripped.includes('|') || /^(task|action(?:\s+item)?|todo)\s*:/i.test(stripped)) {
    const kvParsed = parseStructuredPipeOrBlockLine(
      stripped,
      meetingDate,
      teamMembers,
      roleNames
    )
    if (kvParsed && kvParsed.title) {
      return kvParsed
    }
  }

  const { text: withoutDeadline, deadline, deadlineText } = extractTrailingDeadline(
    stripped,
    meetingDate
  )

  const colonPrefixMatch = /^([A-Za-z][A-Za-z\s.&/-]{1,40}):\s+(.+)$/.exec(withoutDeadline)
  if (colonPrefixMatch) {
    const prefix = colonPrefixMatch[1].trim()
    const body = colonPrefixMatch[2].trim()

    if (/^(action|action item|todo|task)$/i.test(prefix)) {
      const inner = parseBodyForAssignee(body, teamMembers, roleNames)
      return {
        title: capitalizeTitle(inner.taskText),
        ...inner.assignee,
        deadline,
        deadlineText,
      }
    }

    const assignee = resolveAssigneeToken(prefix, teamMembers, roleNames)
    if (
      assignee.ownerId ||
      assignee.mentionedRole ||
      assignee.ownerMatchReason === 'ambiguous_role'
    ) {
      return {
        title: capitalizeTitle(body),
        ...assignee,
        deadline,
        deadlineText,
      }
    }
  }

  const assignMatch = /^assign\s+(.+?)\s+to\s+(@?[A-Za-z][A-Za-z\s.-]{1,40})$/i.exec(
    withoutDeadline
  )
  if (assignMatch) {
    const rawTask = assignMatch[1].trim().replace(/^the\s+/i, '')
    const targetToken = assignMatch[2].trim()
    const assignee = resolveAssigneeToken(targetToken, teamMembers, roleNames)
    return {
      title: capitalizeTitle(rawTask),
      ...assignee,
      deadline,
      deadlineText,
    }
  }

  const bodyParsed = parseBodyForAssignee(withoutDeadline, teamMembers, roleNames)
  if (bodyParsed.matchedAssigneePattern) {
    return {
      title: capitalizeTitle(bodyParsed.taskText),
      ...bodyParsed.assignee,
      deadline,
      deadlineText,
    }
  }

  const firstWord = withoutDeadline.split(/\s+/)[0].toLowerCase().replace(/[^a-z]/g, '')
  if (isExplicitMarker || ACTION_VERBS.has(firstWord)) {
    return {
      title: capitalizeTitle(withoutDeadline),
      ownerId: null,
      mentionedName: null,
      mentionedRole: null,
      ownerMatchReason: 'unassigned',
      ambiguousCandidates: [],
      deadline,
      deadlineText,
    }
  }

  return null
}

function parseBodyForAssignee(text, teamMembers, roleNames) {
  const atMention = /^@([A-Za-z][A-Za-z0-9._-]{1,30})\s+(?:will\s+|needs?\s+to\s+|should\s+|must\s+|to\s+)?(.+)$/i.exec(
    text
  )
  if (atMention) {
    const assignee = resolveAssigneeToken(atMention[1], teamMembers, roleNames)
    return {
      matchedAssigneePattern: true,
      taskText: atMention[2],
      assignee,
    }
  }

  const modalRe =
    /^((?:the\s+)?[A-Za-z][A-Za-z\s.&-]{1,35}?)\s+(?:will|needs?\s+to|should|must|has\s+to|is\s+responsible\s+for|is\s+going\s+to)\s+(.+)$/i
  const modalMatch = modalRe.exec(text)
  if (modalMatch) {
    const candidateToken = modalMatch[1].trim()
    const candidateLower = candidateToken.toLowerCase().replace(/^the\s+/i, '')
    const pronouns = new Set([
      'we',
      'i',
      'you',
      'they',
      'it',
      'this',
      'that',
      'these',
      'those',
      'there',
      'everyone',
      'someone',
      'team',
      'the team',
      'system',
      'app',
      'page',
    ])
    if (!pronouns.has(candidateLower)) {
      const assignee = resolveAssigneeToken(candidateToken, teamMembers, roleNames)
      const looksLikePersonName = /^[A-Z][a-z]{1,20}(?:\s+[A-Z][a-z]{1,20})?$/.test(
        candidateToken
      )
      const knownRole = roleNames.some((r) => r.toLowerCase() === candidateLower)
      if (assignee.ownerId || knownRole || looksLikePersonName) {
        return {
          matchedAssigneePattern: true,
          taskText: modalMatch[2],
          assignee,
        }
      }
    }
  }

  const toInfinitiveRe = /^((?:the\s+)?[A-Za-z][A-Za-z\s.&-]{1,35}?)\s+to\s+([a-z].+)$/i
  const toMatch = toInfinitiveRe.exec(text)
  if (toMatch) {
    const candidateToken = toMatch[1].trim()
    const assignee = resolveAssigneeToken(candidateToken, teamMembers, roleNames)
    if (assignee.ownerId || assignee.mentionedRole) {
      return {
        matchedAssigneePattern: true,
        taskText: toMatch[2],
        assignee,
      }
    }
  }

  const haveMatch = /^have\s+([A-Za-z][A-Za-z\s.&-]{1,30}?)\s+([a-z].+)$/i.exec(text)
  if (haveMatch) {
    const candidateToken = haveMatch[1].trim()
    const assignee = resolveAssigneeToken(candidateToken, teamMembers, roleNames)
    if (assignee.ownerId || assignee.mentionedRole) {
      return {
        matchedAssigneePattern: true,
        taskText: haveMatch[2],
        assignee,
      }
    }
  }

  const assignedToSuffix = /\bassigned\s+to\s+(@?[A-Za-z][A-Za-z\s.-]{1,30})$/i.exec(text)
  if (assignedToSuffix) {
    const assignee = resolveAssigneeToken(assignedToSuffix[1], teamMembers, roleNames)
    return {
      matchedAssigneePattern: true,
      taskText: text.slice(0, assignedToSuffix.index).trim(),
      assignee,
    }
  }

  return {
    matchedAssigneePattern: false,
    taskText: text,
    assignee: {
      ownerId: null,
      mentionedName: null,
      mentionedRole: null,
      ownerMatchReason: 'unassigned',
      ambiguousCandidates: [],
    },
  }
}

function splitCandidateSegments(notes) {
  if (!notes || typeof notes !== 'string') return []
  const lines = notes.split(/\r?\n/)
  const segments = []
  let currentBlock = []

  const flushBlock = () => {
    if (currentBlock.length > 0) {
      segments.push({ text: currentBlock.join(' | '), isBlock: true })
      currentBlock = []
    }
  }

  for (const rawLine of lines) {
    const trimmed = rawLine.trim()
    if (!trimmed) {
      flushBlock()
      continue
    }

    const { text: stripped } = stripListMarker(trimmed)
    const kvMatch = BLOCK_KV_RE.exec(stripped)
    if (kvMatch && !stripped.includes('|')) {
      const key = kvMatch[1].toLowerCase()
      const isTaskStart = /^(task|action(?:\s+item)?|todo|title)$/.test(key)
      if (isTaskStart && currentBlock.length > 0) {
        flushBlock()
      }
      currentBlock.push(stripped)
      continue
    }

    flushBlock()

    if (trimmed.includes('|') || /\b(?:deadline|due)\s*:/i.test(trimmed)) {
      segments.push({ text: trimmed, isBlock: false })
      continue
    }

    const numMatch = /^(\d+[.)]\s+)(.+)$/.exec(trimmed)
    const body = numMatch ? numMatch[2] : trimmed

    const sentences = body
      .split(/(?<=[.!?])\s+(?=[A-Z@•\-*\d])/)
      .map((s) => s.trim())
      .filter(Boolean)

    if (sentences.length > 1) {
      if (numMatch) {
        segments.push({ text: `${numMatch[1]}${sentences[0]}`, isBlock: false })
        sentences.slice(1).forEach((s) => segments.push({ text: s, isBlock: false }))
      } else {
        sentences.forEach((s) => segments.push({ text: s, isBlock: false }))
      }
    } else {
      segments.push({ text: trimmed, isBlock: false })
    }
  }

  flushBlock()
  return segments
}

export function extractActionItems({
  notes,
  meetingDate = getTodayISO(),
  teamMembers = [],
  roles = [],
}) {
  if (!notes || typeof notes !== 'string' || !notes.trim()) {
    return {
      items: [],
      skippedCount: 0,
      extractionMethod: 'rule_based',
      suggestion: 'Enter structured meeting notes to extract action items.',
    }
  }

  const roleNames = collectRoleNames(roles, teamMembers)
  const segments = splitCandidateSegments(notes)
  const items = []
  let skippedCount = 0

  segments.forEach((seg, idx) => {
    const parsed = parseLine(seg.text, seg.isBlock, meetingDate, teamMembers, roleNames)
    if (!parsed || !parsed.title) {
      skippedCount += 1
      return
    }

    items.push({
      tempId: `draft-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      title: parsed.title,
      description: seg.text.replace(/^\s*(?:[-*•]+|\d+[.)]|\[[ xX]?\])\s*/, '').trim(),
      ownerId: parsed.ownerId || null,
      mentionedName: parsed.mentionedName || null,
      mentionedRole: parsed.mentionedRole || null,
      ownerMatchReason: parsed.ownerMatchReason || 'unassigned',
      ambiguousCandidates: parsed.ambiguousCandidates || [],
      deadline: parsed.deadline || null,
      deadlineText: parsed.deadlineText || null,
      status: 'To Do',
      extractionMethod: 'rule_based',
      sourceText: seg.text,
      sourceLine: seg.text,
    })
  })

  let suggestion = null
  if (items.length === 0) {
    suggestion =
      'No structured action items matched the rule-based parser. Try the structured template or click "Analyze with AI" for unstructured discussion notes.'
  } else if (items.some((i) => !i.ownerId && !i.deadline)) {
    suggestion =
      'Some extracted tasks are missing owners or deadlines. Review them below, or try "Analyze with AI" for complex prose.'
  }

  return {
    items,
    skippedCount,
    extractionMethod: 'rule_based',
    suggestion,
  }
}

import { useCallback, useState } from 'react'
import { useApp } from '../context/AppContext'
import { getSampleMeetingDraft } from '../data/sampleData'
import { generateId } from '../services/storageService'
import { getTodayISO } from '../utils/dateUtils'

export function useExtractionDraft() {
  const {
    extractStructuredNotes,
    extractWithAiNotes,
    saveMeetingAndTasks,
    notify,
  } = useApp()

  const [title, setTitle] = useState('')
  const [meetingDate, setMeetingDate] = useState(getTodayISO)
  const [notes, setNotes] = useState('')
  const [draftItems, setDraftItems] = useState(null)
  const [skippedCount, setSkippedCount] = useState(0)
  const [extractionMethod, setExtractionMethod] = useState('rule_based')
  const [suggestion, setSuggestion] = useState(null)
  const [aiError, setAiError] = useState('')
  const [extracting, setExtracting] = useState(false)
  const [analyzingAi, setAnalyzingAi] = useState(false)
  const [isConfirmed, setIsConfirmed] = useState(false)
  const [savedMeetingId, setSavedMeetingId] = useState(null)
  const [validationError, setValidationError] = useState('')

  const handleTitleChange = useCallback((val) => {
    setTitle(val)
    setValidationError('')
    setIsConfirmed(false)
  }, [])

  const handleDateChange = useCallback((val) => {
    setMeetingDate(val)
    setIsConfirmed(false)
  }, [])

  const handleNotesChange = useCallback((val) => {
    setNotes(val)
    setValidationError('')
    setAiError('')
    setIsConfirmed(false)
  }, [])

  const loadSampleMeeting = useCallback(() => {
    const sample = getSampleMeetingDraft()
    setTitle(sample.title)
    setMeetingDate(sample.meetingDate)
    setNotes(sample.notes)
    setDraftItems(null)
    setSkippedCount(0)
    setSuggestion(null)
    setAiError('')
    setIsConfirmed(false)
    setSavedMeetingId(null)
    setValidationError('')
    notify('Sample meeting notes loaded — click Extract Action Items', 'info')
  }, [notify])

  const runExtraction = useCallback(async () => {
    if (!title.trim()) {
      setValidationError('Please enter a meeting title before extracting action items.')
      return false
    }
    if (!notes.trim()) {
      setValidationError('Please paste or enter meeting notes to extract tasks.')
      return false
    }

    setValidationError('')
    setAiError('')
    setExtracting(true)
    try {
      const res = await extractStructuredNotes({
        notes,
        meetingDate: meetingDate || getTodayISO(),
      })
      setDraftItems(res.items)
      setSkippedCount(res.skippedCount || 0)
      setExtractionMethod(res.extractionMethod || 'rule_based')
      setSuggestion(res.suggestion || null)
      setIsConfirmed(false)
      return true
    } catch (err) {
      setValidationError(err.message || 'Extraction failed.')
      return false
    } finally {
      setExtracting(false)
    }
  }, [title, notes, meetingDate, extractStructuredNotes])

  const runAiExtraction = useCallback(async () => {
    if (!title.trim()) {
      setValidationError('Please enter a meeting title before analyzing with AI.')
      return false
    }
    if (!notes.trim()) {
      setValidationError('Please paste or enter meeting notes to analyze.')
      return false
    }

    setValidationError('')
    setAiError('')
    setAnalyzingAi(true)
    try {
      const res = await extractWithAiNotes({
        notes,
        meetingDate: meetingDate || getTodayISO(),
      })
      setDraftItems(res.items)
      setSkippedCount(0)
      setExtractionMethod('llm')
      setSuggestion(null)
      setIsConfirmed(false)
      notify(`AI extracted ${res.items.length} action item(s)`)
      return true
    } catch (err) {
      setAiError(
        err.message ||
          'AI analysis is unavailable. Use structured rule-based extraction instead.'
      )
      return false
    } finally {
      setAnalyzingAi(false)
    }
  }, [title, notes, meetingDate, extractWithAiNotes, notify])

  const saveNotesOnly = useCallback(async () => {
    if (!title.trim()) {
      setValidationError('Please enter a meeting title before saving.')
      return false
    }
    if (!notes.trim()) {
      setValidationError('Please enter meeting notes before saving.')
      return false
    }
    setValidationError('')
    const res = await saveMeetingAndTasks({
      existingMeetingId: savedMeetingId,
      title,
      meetingDate: meetingDate || getTodayISO(),
      notes,
      draftTasks: [],
    })
    if (res.ok) {
      setSavedMeetingId(res.meetingId)
    }
    return res.ok
  }, [title, notes, meetingDate, savedMeetingId, saveMeetingAndTasks])

  const updateDraftItem = useCallback((tempId, patch) => {
    setDraftItems((prev) =>
      prev
        ? prev.map((item) =>
            item.tempId === tempId ? { ...item, ...patch } : item
          )
        : prev
    )
  }, [])

  const removeDraftItem = useCallback((tempId) => {
    setDraftItems((prev) =>
      prev ? prev.filter((item) => item.tempId !== tempId) : prev
    )
  }, [])

  const addManualDraftItem = useCallback(() => {
    const newItem = {
      tempId: generateId('draft'),
      title: '',
      description: '',
      ownerId: null,
      mentionedName: null,
      mentionedRole: null,
      ownerMatchReason: 'unassigned',
      ambiguousCandidates: [],
      deadline: null,
      deadlineText: null,
      status: 'To Do',
      extractionMethod: 'manual',
      sourceText: '',
    }
    setDraftItems((prev) => (prev ? [...prev, newItem] : [newItem]))
    setIsConfirmed(false)
  }, [])

  const confirmSave = useCallback(async () => {
    if (isConfirmed) return
    if (!title.trim()) {
      setValidationError('Meeting title is required to save tasks.')
      return
    }
    const validDrafts = (draftItems || []).filter((d) => d.title && d.title.trim())
    if (validDrafts.length === 0) {
      setValidationError('Add at least one task description before confirming.')
      return
    }

    const res = await saveMeetingAndTasks({
      existingMeetingId: savedMeetingId,
      title,
      meetingDate: meetingDate || getTodayISO(),
      notes,
      draftTasks: validDrafts,
    })

    if (res.ok) {
      setIsConfirmed(true)
      setSavedMeetingId(res.meetingId)
      setValidationError('')
    }
  }, [isConfirmed, title, draftItems, savedMeetingId, meetingDate, notes, saveMeetingAndTasks])

  const discardDraft = useCallback(() => {
    setDraftItems(null)
    setSkippedCount(0)
    setSuggestion(null)
    setIsConfirmed(false)
  }, [])

  const resetForm = useCallback(() => {
    setTitle('')
    setMeetingDate(getTodayISO())
    setNotes('')
    setDraftItems(null)
    setSkippedCount(0)
    setSuggestion(null)
    setAiError('')
    setIsConfirmed(false)
    setSavedMeetingId(null)
    setValidationError('')
  }, [])

  return {
    title,
    meetingDate,
    notes,
    draftItems,
    skippedCount,
    extractionMethod,
    suggestion,
    aiError,
    extracting,
    analyzingAi,
    isConfirmed,
    savedMeetingId,
    validationError,
    setTitle: handleTitleChange,
    setMeetingDate: handleDateChange,
    setNotes: handleNotesChange,
    loadSampleMeeting,
    runExtraction,
    runAiExtraction,
    saveNotesOnly,
    updateDraftItem,
    removeDraftItem,
    addManualDraftItem,
    confirmSave,
    discardDraft,
    resetForm,
  }
}

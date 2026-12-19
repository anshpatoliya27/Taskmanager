import { useCallback, useState } from 'react'
import { useApp } from '../context/AppContext'
import { getSampleMeetingDraft } from '../data/sampleData'
import { extractActionItems } from '../engine/extractionEngine'
import { generateId } from '../services/storageService'
import { getTodayISO } from '../utils/dateUtils'

export function useExtractionDraft() {
  const { teamMembers, roles, saveMeetingAndTasks, notify } = useApp()

  const [title, setTitle] = useState('')
  const [meetingDate, setMeetingDate] = useState(getTodayISO)
  const [notes, setNotes] = useState('')
  const [draftItems, setDraftItems] = useState(null)
  const [skippedCount, setSkippedCount] = useState(0)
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
    setIsConfirmed(false)
  }, [])

  const loadSampleMeeting = useCallback(() => {
    const sample = getSampleMeetingDraft()
    setTitle(sample.title)
    setMeetingDate(sample.meetingDate)
    setNotes(sample.notes)
    setDraftItems(null)
    setSkippedCount(0)
    setIsConfirmed(false)
    setSavedMeetingId(null)
    setValidationError('')
    notify('Sample meeting notes loaded — click Extract Action Items', 'info')
  }, [notify])

  const runExtraction = useCallback(() => {
    if (!title.trim()) {
      setValidationError('Please enter a meeting title before extracting action items.')
      return false
    }
    if (!notes.trim()) {
      setValidationError('Please paste or enter meeting notes to extract tasks.')
      return false
    }

    setValidationError('')
    const { items, skippedCount: skipped } = extractActionItems({
      notes,
      meetingDate: meetingDate || getTodayISO(),
      teamMembers,
      roles,
    })
    setDraftItems(items)
    setSkippedCount(skipped)
    setIsConfirmed(false)
    return true
  }, [title, notes, meetingDate, teamMembers, roles])

  const saveNotesOnly = useCallback(() => {
    if (!title.trim()) {
      setValidationError('Please enter a meeting title before saving.')
      return false
    }
    if (!notes.trim()) {
      setValidationError('Please enter meeting notes before saving.')
      return false
    }
    setValidationError('')
    const res = saveMeetingAndTasks({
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
      sourceLine: '',
    }
    setDraftItems((prev) => (prev ? [...prev, newItem] : [newItem]))
    setIsConfirmed(false)
  }, [])

  const confirmSave = useCallback(() => {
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

    const res = saveMeetingAndTasks({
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
    setIsConfirmed(false)
  }, [])

  const resetForm = useCallback(() => {
    setTitle('')
    setMeetingDate(getTodayISO())
    setNotes('')
    setDraftItems(null)
    setSkippedCount(0)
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
    isConfirmed,
    savedMeetingId,
    validationError,
    setTitle: handleTitleChange,
    setMeetingDate: handleDateChange,
    setNotes: handleNotesChange,
    loadSampleMeeting,
    runExtraction,
    saveNotesOnly,
    updateDraftItem,
    removeDraftItem,
    addManualDraftItem,
    confirmSave,
    discardDraft,
    resetForm,
  }
}

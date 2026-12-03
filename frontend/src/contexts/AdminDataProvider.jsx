import { createDummyReminders } from '@/data/reminders'
import { synchronizeReminders } from '@/utils/reminders'
import { useState } from 'react'
import { AdminDataContext } from './adminDataContext'
import { initialStudents, resolveScheduleStudents } from '@/data/students'
import { createLessonScheduleData } from '@/data/lessonSchedules'
import { dateKey } from '@/utils/dates'
import { initialTeachers, resolveScheduleTeachers } from '@/data/teachers'
import { initialStudios, resolveStudioReferences, resolveTeacherStudios } from '@/data/studios'
import { createDummyConfirmations } from '@/data/confirmations'
import { applyScheduleConfirmationCommit, createConfirmationPair } from '@/utils/confirmations'

export default function AdminDataProvider({ children }) {
  const [today] = useState(dateKey)
  const [students, setStudents] = useState(() => initialStudents.map((row) => ({ ...row })))
  const [scheduleState, setScheduleState] = useState(() => {
    const data = createLessonScheduleData(today)
    return { data, reminders: createDummyReminders(data, initialStudents, initialTeachers), reminderIssues: [], confirmations: createDummyConfirmations(data, initialStudents, initialTeachers, today) }
  })
  const [studios, setStudios] = useState(() => initialStudios.map((row) => ({ ...row })))
  const [storedTeachers, setTeachers] = useState(() => initialTeachers.map((row) => ({ ...row, studioIds: [...row.studioIds], instruments: [...row.instruments], studios: [...row.studios] })))
  const teachers = resolveTeacherStudios(storedTeachers, studios)
  const storedData = scheduleState.data
  const data = resolveStudioReferences({ ...storedData, schedules: resolveScheduleTeachers(resolveScheduleStudents(storedData.schedules, students), teachers) }, studios)
  function commitScheduleChange(result, type, previous = null) {
    if (result.errors || result.error || !result.schedule) throw new Error('Hasil jadwal belum valid.')
    // ID/waktu dibuat pada handler, bukan efek atau updater yang dapat dipanggil ulang.
    const now = new Date().toISOString(), eventId = `reminder-${crypto.randomUUID()}`
    const messages = createConfirmationPair({ schedule: result.schedule, previous, students, teachers, type,
      eventId: `confirmation-${crypto.randomUUID()}`, createdAt: new Date().toISOString() })
    setScheduleState((state) => {
      const synced = messages.length ? synchronizeReminders(state.reminders, { schedule: result.schedule, previous, students, teachers, now, eventId }) : { reminders: state.reminders, issue: null }
      return { ...applyScheduleConfirmationCommit(state, result.data, messages), reminders: synced.reminders,
        reminderIssues: messages.length ? [...state.reminderIssues.filter((row) => row.scheduleId !== result.schedule.id), ...(synced.issue ? [synced.issue] : [])] : state.reminderIssues }
    })
  }
  return <AdminDataContext.Provider value={{ today, students, setStudents, teachers, setTeachers, studios, setStudios, data,
    reminders: scheduleState.reminders, reminderIssues: scheduleState.reminderIssues, confirmations: scheduleState.confirmations, commitScheduleChange }}>{children}</AdminDataContext.Provider>
}

import { api } from '@/services/api'
import { responseData } from '@/services/catalogs'
import { isApiUuid } from '@/services/guardians'
import { createScheduleReader } from '@/services/scheduleReader'
import { scheduleFromApi } from '@/services/schedules'
import { scheduleRange, shiftScheduleDate } from '@/utils/scheduleDates'

export const TEACHER_DETAIL_BATCH = 60
export const TEACHER_UPCOMING_BATCH = 8

export function teacherDashboardError(error) {
  const status = error.response?.status
  return { error: status === 401 ? 'Sesi Anda telah berakhir. Silakan masuk kembali.' : status === 403 ? 'Anda tidak memiliki izin untuk melihat jadwal ini.' : status === 429 ? 'Terlalu banyak permintaan. Coba lagi beberapa saat lagi.' : status >= 500 ? 'Jadwal belum dapat dimuat. Silakan coba lagi.' : error.request || error.code ? 'Jadwal belum dapat dimuat. Periksa koneksi Anda dan coba lagi.' : error.message || 'Jadwal belum dapat dimuat. Silakan coba lagi.' }
}

// A reader is owned by one signed-in Teacher, never shared with Admin or another login.
export function createTeacherDashboardReader(teacherId) {
  const reader = createScheduleReader()
  function checkTeacher(slot) {
    if (slot.teacherId !== teacherId) throw new Error('Identitas pengajar pada jadwal tidak sesuai. Silakan masuk kembali.')
    return slot
  }
  return {
    async load(date, period = 'today', { signal, fresh = false, limit = period === 'today' ? TEACHER_DETAIL_BATCH : TEACHER_UPCOMING_BATCH } = {}) {
      if (!isApiUuid(teacherId)) throw new Error('Identitas pengajar belum tersedia. Silakan masuk kembali.')
      if (!['today', 'upcoming'].includes(period) || !Number.isSafeInteger(limit) || limit < 1) throw new Error('Pilihan jadwal tidak valid.')
      const params = period === 'today' ? { from: scheduleRange(date, 'day').from, to: scheduleRange(date, 'day').to } : { from: `${shiftScheduleDate(date, 1)}T00:00:00+08:00` }
      const slots = await reader.resource('teacher-list:' + JSON.stringify(params), async options => {
        const rows = responseData(await api.get('/schedules', { ...options, params }))
        if (!Array.isArray(rows)) throw new Error('Daftar jadwal belum dapat dibaca. Silakan coba lagi.')
        const mapped = rows.map(row => checkTeacher(scheduleFromApi(row)))
        if (new Set(mapped.map(slot => slot.scheduleId)).size !== mapped.length || mapped.some(slot => Date.parse(slot.startsAt) < Date.parse(params.from) || (params.to && Date.parse(slot.startsAt) > Date.parse(params.to)))) throw new Error('Periode jadwal belum sesuai. Silakan muat ulang.')
        return mapped.filter(slot => slot.status !== 'DIBATALKAN').sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt) || a.scheduleId.localeCompare(b.scheduleId))
      }, { signal, fresh })
      const sessions = await Promise.all(slots.slice(0, limit).map(async slot => {
        try {
          const detail = checkTeacher(await reader.detail(slot.scheduleId, { signal, fresh }))
          if (detail.status === 'DIBATALKAN' || detail.updatedAt !== slot.updatedAt || detail.startsAt !== slot.startsAt || detail.endsAt !== slot.endsAt || detail.classUsed !== slot.classUsed) throw new Error('Jadwal berubah. Muat ulang untuk melihat data terbaru.')
          return { ...detail, enrollments: detail.enrollments.filter(row => row.confirmationStatus !== 'DIBATALKAN'), detailState: 'ready' }
        } catch (error) {
          if (signal?.aborted || [401, 403].includes(error.response?.status) || error.message?.startsWith('Identitas pengajar')) throw error
          return { ...slot, detailState: 'error', detailError: teacherDashboardError(error).error }
        }
      }))
      const failed = sessions.filter(slot => slot.detailState !== 'ready').length
      const limited = Math.max(0, slots.length - sessions.length)
      return { date, total: slots.length, sessions, failed, limited, complete: !failed && !limited }
    },
    clear: () => reader.clear(),
  }
}

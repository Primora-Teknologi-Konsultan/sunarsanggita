import { createConfirmationPair } from '@/utils/confirmations'
import { shiftDate } from '@/utils/dates'

// Status Terkirim/Gagal hanya fixture pengujian; bukan bukti pesan sungguhan.
export function createDummyConfirmations(data, students, teachers, today) {
  const samples = ['Sagara Kavi Navara', 'Rani Diva', 'Dimas Pratama'].map((name) => data.schedules.find((row) => row.student === name)).filter(Boolean)
  const date = shiftDate(today, -1)
  return samples.flatMap((schedule, index) => {
    const timestamp = new Date(`${date}T${String(8 + index).padStart(2, '0')}:05:00+07:00`).toISOString()
    const previous = index === 1 ? { ...schedule, startTime: '07:00', endTime: '08:00' } : null
    const pair = createConfirmationPair({ schedule, previous, students, teachers,
      type: previous ? 'Perubahan Jadwal' : 'Jadwal Baru', eventId: `demo-confirmation-${index + 1}`, createdAt: timestamp })
    return pair.map((message, recipient) => {
      const status = index === 0 ? 'Terkirim' : index === 1 ? 'Menunggu' : recipient === 0 ? 'Gagal' : 'Terkirim'
      return { ...message, status, sentAt: status === 'Terkirim' ? timestamp : null, lastAttemptAt: status === 'Menunggu' ? null : timestamp }
    })
  })
}

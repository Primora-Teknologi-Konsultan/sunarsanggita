import { CircleAlert, CircleCheck, Clock } from 'lucide-react'

const cards = [
  { label: 'Terkirim', tone: 'sent', icon: CircleCheck, keys: ['TERKIRIM'] },
  { label: 'Terjadwal & Diproses', tone: 'waiting confirmation-scheduled', icon: Clock, keys: ['TERJADWAL', 'DIPROSES'] },
  { label: 'Gagal', tone: 'failed', icon: CircleAlert, keys: ['GAGAL'] },
]

export default function NotificationStats({ data, loading }) {
  return <div className="confirmation-stats" aria-busy={loading}>{cards.map(({ label, tone, icon: Icon, keys }) => {
    const count = data ? keys.reduce((sum, key) => sum + data.summary[key], 0) : null
    return <article className={'confirmation-stat confirmation-' + tone} key={label} aria-label={label + ': ' + (count === null ? 'belum tersedia' : count + ' pesan')}>
      <Icon size={48} strokeWidth={1.6} aria-hidden="true" /><div><h2>{label}</h2><strong>{count ?? '—'}</strong>
        {data && keys.length > 1 && <span className="confirmation-stat-note">{data.summary.TERJADWAL} terjadwal · {data.summary.DIPROSES} diproses</span>}</div>
    </article>
  })}</div>
}

const tones = { Terkirim: 'sent', Menunggu: 'waiting', Terjadwal: 'scheduled', Gagal: 'failed' }
export default function StatusBadge({ status }) {
  return <span className={`confirmation-badge confirmation-${tones[status]}`}>{status}</span>
}

import { RefreshCw, Search } from 'lucide-react'
import SelectControl from '@/components/ui/select-control'
import DatePicker from '@/components/ui/date-picker'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { notificationStatusLabels } from '@/services/notifications'
import { confirmationTypes, recipientLabels } from '@/services/scheduleConfirmations'
import { reminderPeriods } from '@/services/reminders'
import { formatScheduleDate } from '@/utils/scheduleDates'

export default function NotificationFilters({ prefix, title, titleId, reminder = false, search, onSearchChange, filters, onChange, period, onPeriodChange, loading, onRefresh, first, last }) {
  const scope = period === 'custom' && first && last ? formatScheduleDate(first) + (first === last ? '' : '–' + formatScheduleDate(last)) : period ? reminderPeriods[period] : 'Semua tanggal'
  const options = [
    ['period', 'Periode waktu pesan WITA', reminderPeriods, null],
    ['status', 'Status pengiriman', notificationStatusLabels, 'Semua Status'],
    ...(!reminder ? [['type', 'Jenis pemberitahuan', confirmationTypes, 'Semua Jenis']] : []),
    ['recipient', 'Penerima', { WALI: recipientLabels.WALI, PENGAJAR: recipientLabels.PENGAJAR }, 'Semua Penerima'],
  ]
  return <>
    <header className="notification-list-header">
      <h2 id={titleId}>{title}</h2>
      <div className="notification-header-actions">
        <div className="confirmation-search"><label className="sr-only" htmlFor={prefix + '-search'}>Cari nama siswa</label><Search size={18} aria-hidden="true" />
          <Input type="search" id={prefix + '-search'} maxLength={100} placeholder="Cari nama siswa..." value={search} onChange={event => onSearchChange(event.target.value)} />
        </div>
        <Button id={prefix + '-refresh'} variant="outline" disabled={loading} onClick={onRefresh}><RefreshCw size={18} aria-hidden="true" />Muat Ulang</Button>
      </div>
    </header>
    <div className={'confirmation-toolbar' + (reminder ? ' reminder-toolbar' : '')}>
      {options.map(([key, label, choices, placeholder]) => <div className="confirmation-filter" key={key}>
        <label className="sr-only" htmlFor={prefix + '-' + key}>{label}</label>
        <SelectControl id={prefix + '-' + key} value={key === 'period' ? period : filters[key]} aria-describedby={prefix + '-period-help'} onChange={event => key === 'period' ? onPeriodChange(event.target.value) : onChange(key, event.target.value)}>
          {placeholder && <option value="">{placeholder}</option>}{Object.entries(choices).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
        </SelectControl>
      </div>)}
    </div>
    {period === 'custom' && <div className={'confirmation-date-filters' + (reminder ? ' reminder-date-filters' : '')}>
      <div><label htmlFor={prefix + '-first'}>Dari Tanggal</label><DatePicker id={prefix + '-first'} value={first} max={last || undefined} onChange={event => onChange('first', event.target.value)} aria-describedby={prefix + '-period-help'} /></div>
      <div><label htmlFor={prefix + '-last'}>Sampai Tanggal</label><DatePicker id={prefix + '-last'} value={last} min={first || undefined} onChange={event => onChange('last', event.target.value)} aria-describedby={prefix + '-period-help'} /></div>
    </div>}
    <p className="confirmation-scope">Ringkasan semua status · {scope} (WITA)</p>
    <p id={prefix + '-period-help'} className="confirmation-scope">Periode mengikuti waktu pesan, bukan tanggal les. Status pengiriman bukan jawaban siswa.</p>
  </>
}

import { Building2, MapPin, Users } from 'lucide-react'
import StudentFormInput from '@/components/admin/students/StudentFormInput'

export default function StudioFormFields({ form, errors, onChange, disabled = false, children }) {
  return <div className="schedule-dialog-fields">
    {children}
    <StudentFormInput disabled={disabled} minLength={2} maxLength={100} name="name" label="Nama Studio" icon={Building2} placeholder="Masukkan nama studio" value={form.name} onChange={(event) => onChange('name', event.target.value)} error={errors.name} />
    <StudentFormInput disabled={disabled} minLength={10} maxLength={500} name="location" label="Lokasi" icon={MapPin} placeholder="Masukkan lokasi studio" value={form.location} onChange={(event) => onChange('location', event.target.value)} error={errors.location} />
    <StudentFormInput disabled={disabled} name="maxCapacity" label="Kapasitas Maksimal" icon={Users} type="number" min="1" step="1" inputMode="numeric" placeholder="Masukkan kapasitas maksimal"
      value={form.maxCapacity} onChange={(event) => onChange('maxCapacity', event.target.value)} error={errors.maxCapacity} helperText="Jumlah maksimal siswa dalam satu slot waktu." />
  </div>
}

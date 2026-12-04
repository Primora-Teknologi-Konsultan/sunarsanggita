import { Building2, MapPin, Users } from 'lucide-react'
import StudentFormInput from '@/components/admin/students/StudentFormInput'

export default function StudioFormFields({ form, errors, onChange }) {
  return <div className="schedule-dialog-fields">
    <StudentFormInput name="name" label="Nama Studio" icon={Building2} placeholder="Masukkan nama studio" value={form.name} onChange={(event) => onChange('name', event.target.value)} error={errors.name} />
    <StudentFormInput name="location" label="Lokasi" icon={MapPin} placeholder="Masukkan lokasi studio" value={form.location} onChange={(event) => onChange('location', event.target.value)} error={errors.location} />
    <StudentFormInput name="maxCapacity" label="Kapasitas Maksimal" icon={Users} type="number" min="1" step="1" inputMode="numeric" placeholder="Masukkan kapasitas maksimal"
      value={form.maxCapacity} onChange={(event) => onChange('maxCapacity', event.target.value)} error={errors.maxCapacity} helperText="Jumlah maksimal siswa dalam satu slot waktu." />
  </div>
}

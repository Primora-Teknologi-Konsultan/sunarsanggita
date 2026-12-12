import { MapPin, Music, Phone, User } from 'lucide-react'
import StudentFormInput from '@/components/admin/students/StudentFormInput'
import MultiSelectField from '@/components/common/MultiSelectField'

function choices(catalog, relations, selected) {
  const rows = [...catalog]
  for (const row of relations) if (!rows.some((option) => option.id === row.id)) rows.push({ ...row, isActive: false })
  return rows.filter((row) => row.isActive || selected.includes(row.id)).map((row) => ({
    value: row.id, label: `${row.name}${row.isActive ? '' : ' (tidak aktif)'}`, disabled: !row.isActive && !selected.includes(row.id),
  }))
}

export default function TeacherFormFields({ form, errors, onChange, catalogs, teacher, disabled }) {
  return <div className="schedule-dialog-fields">
    <StudentFormInput name="name" label="Nama Pengajar" icon={User} autoComplete="name" minLength={2} maxLength={100} disabled={disabled}
      placeholder="Masukkan nama lengkap pengajar" value={form.name} onChange={(event) => onChange('name', event.target.value)} error={errors.name} />
    <MultiSelectField name="instruments" label="Instrumen" placeholder="Pilih Instrumen" icon={Music} disabled={disabled}
      options={choices(catalogs.instruments, teacher?.instrumentRelations || [], form.instruments)} value={form.instruments} onChange={onChange} error={errors.instruments} />
    <MultiSelectField name="studios" label="Studio/Lokasi" placeholder="Pilih Studio" icon={MapPin} disabled={disabled}
      options={choices(catalogs.studios, teacher?.studioRelations || [], form.studios)} value={form.studios} onChange={onChange} error={errors.studios} />
    <StudentFormInput name="phone" label="Nomor WhatsApp" icon={Phone} type="tel" autoComplete="tel" disabled={disabled}
      placeholder="Contoh: 0823 0000 8888" helperText="Nomor 08, +62, atau 62 akan dinormalisasi ke format 62 untuk server."
      value={form.phone} onChange={(event) => onChange('phone', event.target.value)} error={errors.phone} />
  </div>
}

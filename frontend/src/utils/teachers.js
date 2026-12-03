export function filterTeachers(teachers, search) {
  const query = search.trim().toLocaleLowerCase('id-ID')
  return teachers.filter((teacher) => teacher.name.toLocaleLowerCase('id-ID').includes(query))
}

export function teacherReferenceText(registered, pending = []) {
  return [...registered, ...pending.map((name) => `${name} (belum terdaftar)`)].join(', ') || '-'
}

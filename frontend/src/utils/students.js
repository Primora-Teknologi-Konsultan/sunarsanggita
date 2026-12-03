export function filterStudents(students, search) {
  const query = search.trim().toLocaleLowerCase('id-ID')
  return students.filter((student) => student.name.toLocaleLowerCase('id-ID').includes(query))
}

export function formatParentPhone(phone) {
  return phone.replace(/^(\d{4})(\d{4})(\d+)$/, '$1 $2 $3')
}

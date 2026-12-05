export function filterStudios(studios, search) {
  const query = search.trim().toLocaleLowerCase('id-ID')
  return studios.filter((studio) => studio.name.toLocaleLowerCase('id-ID').includes(query))
}

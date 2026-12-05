export function paginateItems(items, page, pageSize) {
  const total = items.length
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const currentPage = Math.max(1, Math.min(page, pageCount))
  const offset = (currentPage - 1) * pageSize
  return { rows: items.slice(offset, offset + pageSize), total, pageCount, currentPage,
    start: total ? offset + 1 : 0, end: Math.min(offset + pageSize, total) }
}

export function paginationPages(current, total) {
  const visible = new Set([1, total, current - 1, current, current + 1])
  if (current <= 2) { visible.add(2); visible.add(3) }
  if (current >= total - 1) { visible.add(total - 1); visible.add(total - 2) }
  const pages = [...visible].filter((page) => page >= 1 && page <= total).sort((a, b) => a - b)
  return pages.flatMap((page, index) => index && page - pages[index - 1] > 1 ? [`gap-${page}`, page] : [page])
}

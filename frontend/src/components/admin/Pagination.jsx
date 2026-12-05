import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { paginationPages } from '@/utils/pagination'
import './pagination.css'

export default function Pagination({ page, pageCount, onChange, label = 'Pagination', compact = true, className = '' }) {
  const pages = compact ? paginationPages(page, pageCount) : Array.from({ length: pageCount }, (_, i) => i + 1)
  return <nav className={`admin-pagination ${className}`} aria-label={label}>
    <Button disabled={page === 1} aria-label="Previous, halaman sebelumnya" onClick={() => onChange(page - 1)}><ChevronLeft size={18} aria-hidden="true" /></Button>
    {pages.map((item) => typeof item === 'number' ? <Button key={item} aria-label={`Halaman ${item}`} aria-current={item === page ? 'page' : undefined} onClick={() => onChange(item)}>{item}</Button>
      : <span key={item} aria-hidden="true">…</span>)}
    <Button disabled={page === pageCount} aria-label="Next, halaman berikutnya" onClick={() => onChange(page + 1)}><ChevronRight size={18} aria-hidden="true" /></Button>
  </nav>
}

import { useEffect } from 'react'

export default function AdminPlaceholder({ title }) {
  useEffect(() => { document.title = `${title} | Sunar Sanggita Music` }, [title])
  return <section className="dashboard-card admin-placeholder"><h1 tabIndex={-1}>{title}</h1><p>Halaman {title} belum diimplementasikan. Konten ini merupakan placeholder sementara.</p></section>
}

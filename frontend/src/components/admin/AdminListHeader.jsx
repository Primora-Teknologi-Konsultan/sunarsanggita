import './adminListHeader.css'

export default function AdminListHeader({ id, title, children }) {
  return <header className="admin-list-header"><h2 id={id}>{title}</h2>{children}</header>
}

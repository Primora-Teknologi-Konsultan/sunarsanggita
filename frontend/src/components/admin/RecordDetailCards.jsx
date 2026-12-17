import './studios/detailStudioDialog.css'
import './recordDetailCards.css'

export function RecordDetailProfile({ icon: Icon, name, identifier, status, active }) {
  return <section className="studio-detail-profile">
    <span className="studio-detail-profile-icon"><Icon size={26} aria-hidden="true" /></span>
    <div className="studio-detail-profile-text">
      <h3>{name}</h3>
      {identifier && <p className="record-detail-identifier">{identifier}</p>}
      <span className="studio-detail-status" data-active={active}>{status}</span>
    </div>
  </section>
}

export function RecordDetailMetric({ icon: Icon, label, children }) {
  return <div className="studio-detail-metric">
    <dt><Icon size={17} aria-hidden="true" />{label}</dt>
    <dd>{children}</dd>
  </div>
}

export function RecordDetailSection({ icon: Icon, title, children }) {
  return <section className="studio-detail-location">
    <Icon size={20} aria-hidden="true" />
    <div><h3>{title}</h3>{children}</div>
  </section>
}

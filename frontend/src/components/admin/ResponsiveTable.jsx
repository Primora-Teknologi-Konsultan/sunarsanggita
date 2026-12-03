import { Children, cloneElement, isValidElement } from 'react'

// One set of rows and handlers: desktop table becomes labelled records on mobile.
// Explicit roles preserve table semantics when CSS changes its display layout.
export default function ResponsiveTable({ labels, className = '', children, ...props }) {
  const sections = Children.map(children, (section) => {
    if (!isValidElement(section) || !['thead', 'tbody'].includes(section.type)) return section
    return cloneElement(section, { role: 'rowgroup' }, Children.map(section.props.children, (row) => {
      if (!isValidElement(row)) return row
      return cloneElement(row, { role: 'row' }, Children.map(row.props.children, (cell, index) => {
        if (!isValidElement(cell)) return cell
        const heading = section.type === 'thead'
        const label = !heading && !cell.props.colSpan ? labels[index] : null
        return cloneElement(cell, { role: heading ? 'columnheader' : cell.type === 'th' ? 'rowheader' : 'cell' }, <>
          {label && <span className="mobile-record-label" aria-hidden="true">{label}</span>}
          {cell.props.children}
        </>)
      }))
    }))
  })
  return <table {...props} role="table" className={`${className} responsive-record-table`}>{sections}</table>
}

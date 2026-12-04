import { Toaster as Sonner } from 'sonner'
import { AlertTriangle, CheckCircle, CircleX, X } from 'lucide-react'
import './sonner.css'

// Satu host notifikasi untuk aplikasi, mengikuti komposisi Sonner shadcn/ui.
export function Toaster() {
  return <Sonner theme="light" position="top-right" duration={5000} closeButton
    containerAriaLabel="Notifikasi" className="admin-toaster" offset={24}
    icons={{
      success: <CheckCircle size={20} color="#15803d" aria-hidden="true" />,
      warning: <AlertTriangle size={20} color="#c76a08" aria-hidden="true" />,
      error: <CircleX size={20} color="#dc2626" aria-hidden="true" />,
      close: <X size={14} aria-hidden="true" />,
    }}
    toastOptions={{
      closeButtonAriaLabel: 'Tutup notifikasi',
      style: {
        background: '#ffffff', color: '#20283e', border: '1px solid #e5e7ef',
        borderRadius: '14px', boxShadow: '0 4px 18px rgb(32 40 62 / 12%)',
        paddingRight: '34px',
      },
      descriptionClassName: 'admin-toast-description',
    }} />
}

import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

// Komposisi shadcn/ui berbasis Radix; primitive menangani modal dan focus trap.
export const Dialog = DialogPrimitive.Root
export const DialogTrigger = DialogPrimitive.Trigger
export const DialogClose = DialogPrimitive.Close
export const DialogTitle = DialogPrimitive.Title
export const DialogDescription = DialogPrimitive.Description

export function DialogOverlay({ className, ...props }) {
  return <DialogPrimitive.Overlay className={cn('app-dialog-overlay fixed inset-0 z-50 rounded-none bg-[#5666F1]/10 opacity-100 backdrop-blur-[10px]', className)} {...props} />
}

export function DialogContent({ className, overlayClassName, variant = 'modal', closeLabel = 'Tutup modal Tambah Jadwal Baru', children, ...props }) {
  return <DialogPrimitive.Portal>
    <DialogOverlay className={overlayClassName} />
    <DialogPrimitive.Content className={cn('app-dialog-content fixed z-50 w-full rounded-lg border bg-background p-6 shadow-lg', variant !== 'drawer' && 'left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2', className)} {...props}>
      {children}
      <DialogPrimitive.Close className="schedule-dialog-close" aria-label={closeLabel}><X size={24} aria-hidden="true" /></DialogPrimitive.Close>
    </DialogPrimitive.Content>
  </DialogPrimitive.Portal>
}

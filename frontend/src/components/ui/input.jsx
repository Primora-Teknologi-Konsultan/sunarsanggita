import { cn } from '@/lib/utils'

// Primitive lokal dengan pola shadcn: props HTML dan className diteruskan.
export function Input({ className, ...props }) {
  return <input className={cn('w-full min-w-0 bg-transparent disabled:opacity-60', className)} {...props} />
}

import { CheckCircle2, CircleAlert, Loader2 } from 'lucide-react'
import { cn } from 'cn'

export interface FeedbackState {
  kind: 'saving' | 'success' | 'error'
  message: string
}

export function FormFeedback({ state }: { state: FeedbackState | null }) {
  if (!state) return null
  return (
    <p
      role="status"
      className={cn(
        'flex items-center gap-1.5 text-xs',
        state.kind === 'saving' && 'text-muted-foreground',
        state.kind === 'success' &&
          'text-emerald-600 dark:text-emerald-400',
        state.kind === 'error' && 'text-destructive',
      )}
    >
      {state.kind === 'saving' && (
        <Loader2 className="size-3.5 animate-spin" />
      )}
      {state.kind === 'success' && <CheckCircle2 className="size-3.5" />}
      {state.kind === 'error' && <CircleAlert className="size-3.5" />}
      {state.message}
    </p>
  )
}

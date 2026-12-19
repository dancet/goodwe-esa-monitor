import { useEffect, useRef, useState } from 'react'
import { Pause, ShieldAlert } from 'lucide-react'
import { ConnectionCard } from '@/components/settings/ConnectionCard'
import { ExportLimitCard } from '@/components/settings/ExportLimitCard'
import { MeterOffsetCard } from '@/components/settings/MeterOffsetCard'
import { SocLimitCard } from '@/components/settings/SocLimitCard'
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '@/components/ui/alert'

interface SettingsProps {
  paused: boolean
}

export function Settings({ paused }: SettingsProps) {
  const [refreshKey, setRefreshKey] = useState(0)
  const prevPausedRef = useRef(paused)

  // Reload register values and schedules whenever pause state changes,
  // mirroring the original page's behaviour.
  useEffect(() => {
    if (prevPausedRef.current !== paused) {
      prevPausedRef.current = paused
      setRefreshKey((k) => k + 1)
    }
  }, [paused])

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Connection details, inverter control registers, and automation
          schedules.
        </p>
      </div>

      {paused && (
        <Alert className="border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400">
          <Pause className="size-4" />
          <AlertTitle>Inverter communication is paused</AlertTitle>
          <AlertDescription className="text-amber-700/80 dark:text-amber-400/80">
            Register reads and writes are disabled until you press Resume in the
            header.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <ExportLimitCard paused={paused} refreshKey={refreshKey} />
        </div>
        <div className="xl:col-span-5">
          <SocLimitCard paused={paused} refreshKey={refreshKey} />
        </div>
        <div className="xl:col-span-5">
          <MeterOffsetCard paused={paused} refreshKey={refreshKey} />
        </div>
        <div className="xl:col-span-7">
          <ConnectionCard refreshKey={refreshKey} />
        </div>
      </div>

      <p className="flex items-center justify-center gap-1.5 pb-2 text-center text-xs text-muted-foreground">
        <ShieldAlert className="size-3.5" />
        Writes go directly to your inverter's registers. Read-back verification
        is shown after each change.
      </p>
    </main>
  )
}

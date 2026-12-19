import { useEffect, useState } from 'react'
import { Gauge } from 'lucide-react'
import { FormFeedback, type FeedbackState } from '@/components/FormFeedback'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { getJson, postJson } from '@/lib/api'
import type { ActionResult, SettingsResponse } from '@/lib/types'

interface Props {
  paused: boolean
  refreshKey: number
}

export function MeterOffsetCard({ paused, refreshKey }: Props) {
  const [current, setCurrent] = useState<number | null>(null)
  const [readFailed, setReadFailed] = useState(false)
  const [input, setInput] = useState('10')
  const [feedback, setFeedback] = useState<FeedbackState | null>(null)

  useEffect(() => {
    let active = true
    getJson<SettingsResponse>('/api/settings')
      .then((data) => {
        if (!active) return
        const reg = data.meter_target_power_offset
        if (reg) {
          setCurrent(reg.value)
          setReadFailed(false)
          setInput(String(reg.value))
        } else {
          setReadFailed(true)
        }
      })
      .catch(() => {
        if (active) setReadFailed(true)
      })
    return () => {
      active = false
    }
  }, [refreshKey])

  async function save() {
    const value = Number(input)
    if (!Number.isInteger(value) || value < -32768 || value > 32767) {
      setFeedback({
        kind: 'error',
        message: 'Value must be an integer from −32768 to 32767',
      })
      return
    }

    setFeedback({ kind: 'saving', message: 'Saving…' })
    try {
      const result = await postJson<ActionResult>('/api/settings', {
        register_address: 47120,
        value,
      })
      if (result.success) {
        const verified = result.verified_value ?? value
        setCurrent(verified)
        setReadFailed(false)
        setInput(String(verified))
        setFeedback({
          kind: 'success',
          message: `Saved and verified at ${verified} W`,
        })
      } else {
        setFeedback({
          kind: 'error',
          message: result.error || 'Write failed',
        })
      }
    } catch (e) {
      setFeedback({
        kind: 'error',
        message: `Network error: ${e instanceof Error ? e.message : String(e)}`,
      })
    }
  }

  const currentText =
    current !== null
      ? `${current} W`
      : paused
        ? '(paused)'
        : readFailed
          ? '(read error)'
          : 'Loading…'

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Gauge className="size-4 text-muted-foreground" />
          Meter target power offset
        </CardTitle>
        <CardAction>
          <Badge variant="secondary" className="font-mono">
            REG 47120
          </Badge>
        </CardAction>
        <CardDescription>
          Signed 16-bit integer (−32768 to 32767) in watts. Positive pushes
          export onto the grid to prevent inrush imports; negative allows
          importing from the grid.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        <div className="rounded-lg border bg-muted/40 px-3 py-2.5">
          <p className="text-xs text-muted-foreground">Current value</p>
          <p className="mt-0.5 text-lg font-semibold tabular-nums">
            {currentText}
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div className="grid gap-1.5">
            <Label htmlFor="val-47120">New value (W)</Label>
            <Input
              id="val-47120"
              type="number"
              min={-32768}
              max={32767}
              step={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className="w-36"
            />
          </div>
          <Button
            onClick={save}
            disabled={feedback?.kind === 'saving'}
          >
            Save
          </Button>
        </div>
        <FormFeedback state={feedback} />
      </CardContent>
    </Card>
  )
}

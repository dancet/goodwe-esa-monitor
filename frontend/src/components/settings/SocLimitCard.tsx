import { useEffect, useState } from 'react'
import { BatteryCharging, Plus, X } from 'lucide-react'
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
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { getJson, postJson } from '@/lib/api'
import { DAY_NAMES } from '@/lib/format'
import type {
  ActionResult,
  Schedule,
  SocLimitResponse,
} from '@/lib/types'

interface Props {
  paused: boolean
  refreshKey: number
}

export function SocLimitCard({ paused, refreshKey }: Props) {
  const [current, setCurrent] = useState<number | null>(null)
  const [readFailed, setReadFailed] = useState(false)
  const [limitInput, setLimitInput] = useState('90')
  const [limitFeedback, setLimitFeedback] = useState<FeedbackState | null>(
    null,
  )

  const [schedule, setSchedule] = useState<Schedule>({
    enabled: false,
    entries: [],
  })
  const [addDay, setAddDay] = useState('5')
  const [addTime, setAddTime] = useState('07:00')
  const [addValue, setAddValue] = useState('100')
  const [scheduleFeedback, setScheduleFeedback] =
    useState<FeedbackState | null>(null)

  useEffect(() => {
    let active = true
    getJson<SocLimitResponse>('/api/soc-limit')
      .then((data) => {
        if (!active) return
        if (data.value !== null) {
          setCurrent(data.value)
          setReadFailed(false)
          setLimitInput(String(data.value))
        } else {
          setReadFailed(true)
        }
      })
      .catch(() => {
        if (active) setReadFailed(true)
      })

    getJson<Schedule>('/api/soc-schedule')
      .then((data) => {
        if (!active) return
        setSchedule({
          enabled: !!data.enabled,
          entries: Array.isArray(data.entries) ? data.entries : [],
        })
      })
      .catch(() => {})

    return () => {
      active = false
    }
  }, [refreshKey])

  async function setSocLimit() {
    const value = Number(limitInput)
    if (!Number.isInteger(value) || value < 0 || value > 100) {
      setLimitFeedback({
        kind: 'error',
        message: 'Value must be between 0 and 100',
      })
      return
    }
    setLimitFeedback({ kind: 'saving', message: 'Setting…' })
    try {
      const result = await postJson<ActionResult>('/api/soc-limit', { value })
      if (result.success) {
        const verified = result.verified_value ?? value
        setCurrent(verified)
        setReadFailed(false)
        setLimitInput(String(verified))
        setLimitFeedback({
          kind: 'success',
          message: `Set and verified at ${verified}%`,
        })
      } else {
        setLimitFeedback({
          kind: 'error',
          message: result.error || 'Failed',
        })
      }
    } catch (e) {
      setLimitFeedback({
        kind: 'error',
        message: `Network error: ${e instanceof Error ? e.message : String(e)}`,
      })
    }
  }

  function addEntry() {
    const value = Number(addValue)
    if (!addTime) {
      setScheduleFeedback({
        kind: 'error',
        message: 'Please enter a time',
      })
      return
    }
    if (!Number.isInteger(value) || value < 0 || value > 100) {
      setScheduleFeedback({
        kind: 'error',
        message: 'Limit must be 0–100%',
      })
      return
    }
    const day = Number(addDay)
    setScheduleFeedback(null)
    setSchedule((prev) => {
      const entries = [
        ...prev.entries,
        { day, time: addTime, value, enabled: true },
      ].sort((a, b) =>
        a.day !== b.day
          ? a.day - b.day
          : a.time.localeCompare(b.time),
      )
      return { ...prev, entries }
    })
  }

  function updateEntry(index: number, patch: Partial<Schedule['entries'][number]>) {
    setSchedule((prev) => ({
      ...prev,
      entries: prev.entries.map((entry, i) =>
        i === index ? { ...entry, ...patch } : entry,
      ),
    }))
  }

  function removeEntry(index: number) {
    setSchedule((prev) => ({
      ...prev,
      entries: prev.entries.filter((_, i) => i !== index),
    }))
  }

  async function saveSchedule() {
    setScheduleFeedback({ kind: 'saving', message: 'Saving…' })
    try {
      const result = await postJson<ActionResult>(
        '/api/soc-schedule',
        schedule,
      )
      if (result.success) {
        setScheduleFeedback({
          kind: 'success',
          message: 'Schedule saved',
        })
      } else {
        setScheduleFeedback({
          kind: 'error',
          message: result.error || 'Save failed',
        })
      }
    } catch (e) {
      setScheduleFeedback({
        kind: 'error',
        message: `Network error: ${e instanceof Error ? e.message : String(e)}`,
      })
    }
  }

  const currentText =
    current !== null
      ? `${current}%`
      : paused
        ? '(paused)'
        : readFailed
          ? '(read error)'
          : 'Loading…'

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BatteryCharging className="size-4 text-muted-foreground" />
          SOC upper limit
        </CardTitle>
        <CardAction>
          <Badge variant="secondary" className="font-mono">
            REG 47760
          </Badge>
        </CardAction>
        <CardDescription>
          Hard cap on battery charge level (0–100%). Normally 90% for
          longevity; raise to 100% for a weekly balance charge.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-5">
        <div className="rounded-lg border bg-muted/40 px-3 py-2.5">
          <p className="text-xs text-muted-foreground">Current value</p>
          <p className="mt-0.5 text-lg font-semibold tabular-nums">
            {currentText}
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div className="grid gap-1.5">
            <Label htmlFor="val-soc-limit">Set limit (%)</Label>
            <Input
              id="val-soc-limit"
              type="number"
              min={0}
              max={100}
              step={1}
              value={limitInput}
              onChange={(e) => setLimitInput(e.target.value)}
              className="w-28"
            />
          </div>
          <Button onClick={setSocLimit} disabled={limitFeedback?.kind === 'saving'}>
            Set now
          </Button>
        </div>
        <FormFeedback state={limitFeedback} />

        <Separator />

        <div className="flex items-start justify-between gap-3 rounded-lg border bg-muted/30 px-3 py-2.5">
          <div className="space-y-0.5">
            <Label htmlFor="schedule-enabled" className="text-sm font-medium">
              Automatic weekly schedule
            </Label>
            <p className="text-xs text-muted-foreground">
              Applies the limit at each configured day and time.
            </p>
          </div>
          <Switch
            id="schedule-enabled"
            checked={schedule.enabled}
            onCheckedChange={(checked) =>
              setSchedule((prev) => ({ ...prev, enabled: checked }))
            }
          />
        </div>

        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Day</TableHead>
                <TableHead>Time</TableHead>
                <TableHead>Limit</TableHead>
                <TableHead className="w-12 text-center">On</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {schedule.entries.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="h-16 text-center text-xs text-muted-foreground"
                  >
                    No entries yet
                  </TableCell>
                </TableRow>
              ) : (
                schedule.entries.map((entry, index) => (
                  <TableRow key={`${entry.day}-${entry.time}-${index}`}>
                    <TableCell>{DAY_NAMES[entry.day] ?? `Day ${entry.day}`}</TableCell>
                    <TableCell className="font-mono text-xs">
                      {entry.time}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {entry.value}%
                    </TableCell>
                    <TableCell className="text-center">
                      <Checkbox
                        checked={entry.enabled}
                        onCheckedChange={(checked) =>
                          updateEntry(index, { enabled: checked === true })
                        }
                        aria-label={`Enable entry ${DAY_NAMES[entry.day]} ${entry.time}`}
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => removeEntry(index)}
                        aria-label="Remove entry"
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <X className="size-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div className="grid gap-1.5">
            <Label className="text-xs text-muted-foreground">Day</Label>
            <Select value={addDay} onValueChange={setAddDay}>
              <SelectTrigger className="w-[130px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DAY_NAMES.map((name, index) => (
                  <SelectItem key={name} value={String(index)}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="add-time" className="text-xs text-muted-foreground">
              Time
            </Label>
            <Input
              id="add-time"
              type="time"
              value={addTime}
              onChange={(e) => setAddTime(e.target.value)}
              className="w-[120px]"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="add-value" className="text-xs text-muted-foreground">
              Limit (%)
            </Label>
            <Input
              id="add-value"
              type="number"
              min={0}
              max={100}
              step={1}
              value={addValue}
              onChange={(e) => setAddValue(e.target.value)}
              className="w-[90px]"
            />
          </div>
          <Button variant="outline" onClick={addEntry}>
            <Plus className="size-3.5" />
            Add
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            onClick={saveSchedule}
            disabled={scheduleFeedback?.kind === 'saving'}
          >
            Save schedule
          </Button>
          <FormFeedback state={scheduleFeedback} />
        </div>
      </CardContent>
    </Card>
  )
}

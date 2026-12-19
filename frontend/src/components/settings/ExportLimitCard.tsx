import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowUpFromLine, Plus, X } from 'lucide-react'
import { cn } from 'cn'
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
import { DAY_NAMES, fmtW } from '@/lib/format'
import type {
  ActionResult,
  ExportSchedule,
  ExportScheduleStatus,
  SettingsResponse,
} from '@/lib/types'

interface Props {
  paused: boolean
  refreshKey: number
}

export function ExportLimitCard({ paused, refreshKey }: Props) {
  const [current, setCurrent] = useState<number | null>(null)
  const [readFailed, setReadFailed] = useState(false)
  const [limitInput, setLimitInput] = useState('2000')
  const [limitFeedback, setLimitFeedback] = useState<FeedbackState | null>(
    null,
  )

  const [schedule, setSchedule] = useState<ExportSchedule>({
    enabled: false,
    entries: [],
  })
  const [status, setStatus] = useState<ExportScheduleStatus | null>(null)
  const [addDay, setAddDay] = useState('-1')
  const [addTime, setAddTime] = useState('17:00')
  const [addValue, setAddValue] = useState('250')
  const [scheduleFeedback, setScheduleFeedback] =
    useState<FeedbackState | null>(null)

  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const loadCurrent = useCallback(async () => {
    try {
      const data = await getJson<SettingsResponse>('/api/settings')
      const reg = data.grid_export_limit
      if (reg) {
        setCurrent(reg.value)
        setReadFailed(false)
        setLimitInput(String(reg.value))
      } else {
        setReadFailed(true)
      }
    } catch {
      setReadFailed(true)
    }
  }, [])

  const refreshStatus = useCallback(async () => {
    try {
      const data = await getJson<ExportScheduleStatus>(
        '/api/export-schedule/status',
      )
      if (mountedRef.current) setStatus(data)
    } catch {
      if (mountedRef.current) setStatus(null)
    }
  }, [])

  useEffect(() => {
    void loadCurrent()
    let active = true
    getJson<ExportSchedule>('/api/export-schedule')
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
  }, [refreshKey, loadCurrent])

  useEffect(() => {
    void refreshStatus()
    const id = window.setInterval(() => {
      void refreshStatus()
    }, 30000)
    return () => window.clearInterval(id)
  }, [refreshKey, refreshStatus])

  async function saveLimit() {
    const value = Number(limitInput)
    if (!Number.isInteger(value) || value < 0 || value > 65535) {
      setLimitFeedback({
        kind: 'error',
        message: 'Value must be an integer from 0 to 65535',
      })
      return
    }

    setLimitFeedback({ kind: 'saving', message: 'Saving…' })
    try {
      const result = await postJson<ActionResult>('/api/settings', {
        register_address: 47510,
        value,
      })
      if (result.success) {
        const verified = result.verified_value ?? value
        setCurrent(verified)
        setReadFailed(false)
        setLimitInput(String(verified))
        setLimitFeedback({
          kind: 'success',
          message: `Saved and verified at ${fmtW(verified)} W`,
        })
        void refreshStatus()
      } else {
        setLimitFeedback({
          kind: 'error',
          message: result.error || 'Write failed',
        })
      }
    } catch (e) {
      setLimitFeedback({
        kind: 'error',
        message: `Network error: ${e instanceof Error ? e.message : String(e)}`,
      })
    }
  }

  function updateEntry(
    index: number,
    patch: Partial<ExportSchedule['entries'][number]>,
  ) {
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

  function addEntry() {
    const day = Number(addDay)
    const value = Number(addValue)
    if (!addTime) {
      setScheduleFeedback({
        kind: 'error',
        message: 'Please enter a time',
      })
      return
    }
    if (!Number.isInteger(value) || value < 0 || value > 65535) {
      setScheduleFeedback({
        kind: 'error',
        message: 'Limit must be 0–65535 W',
      })
      return
    }
    if (schedule.entries.some((e) => e.day === day && e.time === addTime)) {
      setScheduleFeedback({
        kind: 'error',
        message: 'An entry for that day and time already exists',
      })
      return
    }
    setScheduleFeedback(null)
    setSchedule((prev) => {
      const entries = [
        ...prev.entries,
        { day, time: addTime, value, enabled: true },
      ].sort((a, b) =>
        a.time !== b.time
          ? a.time.localeCompare(b.time)
          : a.day - b.day,
      )
      return { ...prev, entries }
    })
  }

  async function saveSchedule() {
    setScheduleFeedback({ kind: 'saving', message: 'Saving…' })
    try {
      const result = await postJson<ActionResult>(
        '/api/export-schedule',
        schedule,
      )
      if (result.success) {
        setScheduleFeedback({
          kind: 'success',
          message: 'Schedule saved',
        })
        await refreshStatus()
        await loadCurrent()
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

  let statusText = 'Status unavailable'
  let statusTone: 'muted' | 'pending' | 'active' | 'error' = 'muted'

  if (!schedule.enabled) {
    statusText = 'Schedule off — export limit is left alone.'
  } else if (!status) {
    statusText = 'Status unavailable'
  } else if (!status.enabled) {
    statusText = 'Not active yet — press "Save schedule" to apply.'
    statusTone = 'pending'
  } else if (status.paused || paused) {
    statusText =
      'Paused — the export limit won’t be checked or corrected until you resume.'
    statusTone = 'pending'
  } else if (!status.active) {
    statusText = 'No enabled entries — nothing is being applied.'
    statusTone = 'pending'
  } else {
    const { active, next, override, last_error } = status
    statusText =
      `Holding ${fmtW(active.value)} W (from ${active.time}` +
      `${active.daily ? ' daily' : ' ' + active.day_name})`
    if (next) {
      statusText +=
        ` → ${fmtW(next.value)} W at ${next.time}` +
        `${next.daily ? '' : ' ' + next.day_name}`
    }
    if (override) {
      statusText += ` — manual override ${fmtW(override.value)} W active until next entry`
    }
    if (last_error) {
      statusText += ` — last error: ${last_error}`
      statusTone = 'error'
    } else {
      statusTone = 'active'
    }
  }

  const currentText =
    current !== null
      ? `${fmtW(current)} W`
      : paused
        ? '(paused)'
        : readFailed
          ? '(read error)'
          : 'Loading…'

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ArrowUpFromLine className="size-4 text-muted-foreground" />
          Grid export limit
        </CardTitle>
        <CardAction>
          <Badge variant="secondary" className="font-mono">
            REG 47510
          </Badge>
        </CardAction>
        <CardDescription>
          Maximum power allowed to export to the grid (0–65535 W). Same as
          Power Limit Value in SolarGo under More › Advanced › Power Limit.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-[160px] flex-1 rounded-lg border bg-muted/40 px-3 py-2.5">
            <p className="text-xs text-muted-foreground">Current value</p>
            <p className="mt-0.5 text-lg font-semibold tabular-nums">
              {currentText}
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <div className="grid gap-1.5">
              <Label htmlFor="val-47510">New value (W)</Label>
              <Input
                id="val-47510"
                type="number"
                min={0}
                max={65535}
                step={100}
                value={limitInput}
                onChange={(e) => setLimitInput(e.target.value)}
                className="w-36"
              />
            </div>
            <Button
              onClick={saveLimit}
              disabled={limitFeedback?.kind === 'saving'}
            >
              Save
            </Button>
          </div>
        </div>
        <FormFeedback state={limitFeedback} />

        <Separator />

        <div className="flex items-start justify-between gap-3 rounded-lg border bg-muted/30 px-3 py-2.5">
          <div className="space-y-0.5">
            <Label
              htmlFor="export-schedule-enabled"
              className="text-sm font-medium"
            >
              Automatic export limit schedule
            </Label>
            <p className="text-xs text-muted-foreground">
              The limit is held at whatever the most recent entry says — checked
              every 30 seconds, so a restart, a failed write, or a change made
              in SolarGo is corrected automatically.
            </p>
          </div>
          <Switch
            id="export-schedule-enabled"
            checked={schedule.enabled}
            onCheckedChange={(checked) => {
              setSchedule((prev) => ({ ...prev, enabled: checked }))
              void refreshStatus()
            }}
          />
        </div>

        <div
          role="status"
          className={cn(
            'rounded-lg border px-3 py-2 text-xs leading-relaxed',
            statusTone === 'muted' &&
              'border-border bg-muted/30 text-muted-foreground',
            statusTone === 'pending' &&
              'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400',
            statusTone === 'active' &&
              'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
            statusTone === 'error' &&
              'border-destructive/30 bg-destructive/10 text-destructive',
          )}
        >
          {statusText}
        </div>

        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Day</TableHead>
                <TableHead>From</TableHead>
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
                    <TableCell>
                      {entry.day === -1
                        ? 'Every day'
                        : (DAY_NAMES[entry.day] ?? `Day ${entry.day}`)}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {entry.time}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {fmtW(entry.value)} W
                    </TableCell>
                    <TableCell className="text-center">
                      <Checkbox
                        checked={entry.enabled}
                        onCheckedChange={(checked) =>
                          updateEntry(index, { enabled: checked === true })
                        }
                        aria-label={`Enable entry ${entry.day === -1 ? 'Every day' : DAY_NAMES[entry.day]} ${entry.time}`}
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
                <SelectItem value="-1">Every day</SelectItem>
                {DAY_NAMES.map((name, index) => (
                  <SelectItem key={name} value={String(index)}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label
              htmlFor="export-add-time"
              className="text-xs text-muted-foreground"
            >
              From
            </Label>
            <Input
              id="export-add-time"
              type="time"
              value={addTime}
              onChange={(e) => setAddTime(e.target.value)}
              className="w-[120px]"
            />
          </div>
          <div className="grid gap-1.5">
            <Label
              htmlFor="export-add-value"
              className="text-xs text-muted-foreground"
            >
              Limit (W)
            </Label>
            <Input
              id="export-add-value"
              type="number"
              min={0}
              max={65535}
              step={50}
              value={addValue}
              onChange={(e) => setAddValue(e.target.value)}
              className="w-[100px]"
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

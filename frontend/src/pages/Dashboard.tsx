import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import {
  ArrowDown,
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  BatteryCharging,
  House,
  Loader2,
  Pause,
  Sun,
  Terminal,
  WifiOff,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { fmtKwh, fmtW } from '@/lib/format'
import type { InverterData, Reading } from '@/lib/types'

interface DashboardProps {
  readings: Reading[]
  connected: boolean
  paused: boolean
}

function lastValue<K extends keyof InverterData>(
  readings: Reading[],
  key: K,
): InverterData[K] | undefined {
  for (let i = readings.length - 1; i >= 0; i--) {
    const value = readings[i].data[key]
    if (value !== undefined) return value
  }
  return undefined
}

function StatCard({
  label,
  icon,
  accent,
  value,
  unit,
  children,
  footer,
}: {
  label: string
  icon: React.ReactNode
  accent: string
  value: string
  unit?: string
  children?: React.ReactNode
  footer: React.ReactNode
}) {
  return (
    <Card className="gap-3 py-5">
      <CardContent className="flex flex-col gap-3 px-5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
            {label}
          </span>
          <span
            className={cn(
              'flex size-8 items-center justify-center rounded-lg',
              accent,
            )}
          >
            {icon}
          </span>
        </div>
        <div className="flex items-baseline gap-1">
          <span className="text-3xl font-semibold tracking-tight tabular-nums">
            {value}
          </span>
          {unit && (
            <span className="text-sm font-normal text-muted-foreground">
              {unit}
            </span>
          )}
        </div>
        {children}
        <p className="text-xs text-muted-foreground">{footer}</p>
      </CardContent>
    </Card>
  )
}

function ConsoleRow({
  reading,
  isLatest,
}: {
  reading: Reading
  isLatest: boolean
}) {
  const d = reading.data
  const soc =
    d.battery_soc !== undefined ? d.battery_soc.toFixed(0) + '%' : '?'
  const temp =
    d.bms_temperature !== undefined
      ? d.bms_temperature.toFixed(0) + '°C'
      : '?°C'
  const pvTotal = (d.ppv1 || 0) + (d.ppv2 || 0)

  const battPower = d.pbattery || 0
  const battCurrent = d.ibattery || 0
  const gridPower = d.ac_active_power || 0
  const loadPower = d.total_load_power || 0

  let battNode: React.ReactNode
  if (d.ibattery !== undefined && Math.abs(battCurrent) > 0.5) {
    if (battCurrent > 0) {
      battNode = (
        <>
          <span aria-hidden>⬇️</span> Discharge{' '}
          <span className="font-medium text-orange-400">
            {fmtW(Math.abs(battPower))}W
          </span>
        </>
      )
    } else {
      battNode = (
        <>
          <span aria-hidden>⬆️</span> Charge{' '}
          <span className="font-medium text-emerald-400">
            {fmtW(Math.abs(battPower))}W
          </span>
        </>
      )
    }
  } else if (d.pbattery !== undefined) {
    battNode = (
      <>
        <span aria-hidden>⏸</span> Idle
      </>
    )
  } else {
    battNode = <span className="text-zinc-500">? Battery</span>
  }

  let gridNode: React.ReactNode
  if (d.ac_active_power !== undefined) {
    if (gridPower > 0) {
      gridNode = (
        <>
          <span aria-hidden>↗️</span> Export{' '}
          <span className="font-medium text-sky-400">
            +{fmtW(gridPower)}W
          </span>
        </>
      )
    } else if (gridPower < 0) {
      gridNode = (
        <>
          <span aria-hidden>↙️</span> Import{' '}
          <span className="font-medium text-violet-300">
            {fmtW(Math.abs(gridPower))}W
          </span>
        </>
      )
    } else {
      gridNode = (
        <>
          <span aria-hidden>↗️</span> Grid{' '}
          <span className="font-medium text-zinc-300">0W</span>
        </>
      )
    }
  } else {
    gridNode = <span className="text-zinc-500">? Grid</span>
  }

  return (
    <div
      className={cn(
        'flex flex-wrap items-baseline gap-x-3 gap-y-0.5 border-b border-white/[0.06] px-4 py-1.5 font-mono text-[12.5px] leading-5 text-zinc-300 transition-colors last:border-b-0 hover:bg-white/[0.04]',
        isLatest && 'bg-white/[0.035]',
      )}
    >
      <span className="shrink-0 tabular-nums text-zinc-500">
        <span className="hidden text-zinc-600 sm:inline">
          {reading.date ? reading.date + ' ' : ''}
        </span>
        {reading.timestamp}
      </span>
      <span className="whitespace-nowrap">
        <span aria-hidden>🔋</span>{' '}
        <span className="font-medium text-emerald-400">{soc}</span>{' '}
        <span className="text-zinc-500">{temp}</span>
      </span>
      <span className="whitespace-nowrap">
        <span aria-hidden>☀️</span> PV{' '}
        <span className="font-medium text-amber-400">{fmtW(pvTotal)}W</span>
      </span>
      <span className="whitespace-nowrap">{battNode}</span>
      <span className="whitespace-nowrap">{gridNode}</span>
      <span className="whitespace-nowrap">
        <span aria-hidden>🏠</span>{' '}
        <span className="font-medium text-fuchsia-300">
          {fmtW(loadPower)}W
        </span>
      </span>
    </div>
  )
}

function ConsolePanel({
  readings,
  connected,
  paused,
}: {
  readings: Reading[]
  connected: boolean
  paused: boolean
}) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const prevCountRef = useRef(0)
  const [autoScroll, setAutoScroll] = useState(true)
  const [unseen, setUnseen] = useState(0)

  useEffect(() => {
    const previousCount = prevCountRef.current
    prevCountRef.current = readings.length
    if (readings.length === previousCount) return
    if (autoScroll) {
      requestAnimationFrame(() => {
        const el = scrollRef.current
        if (el) el.scrollTop = el.scrollHeight
      })
    } else if (readings.length > previousCount) {
      setUnseen((u) => u + (readings.length - previousCount))
    }
  }, [readings, autoScroll])

  const handleScroll = () => {
    const el = scrollRef.current
    if (!el) return
    const atBottom =
      el.scrollHeight - el.scrollTop - el.clientHeight < 40
    if (atBottom) {
      setAutoScroll(true)
      setUnseen(0)
    } else {
      setAutoScroll(false)
    }
  }

  const jumpToLatest = () => {
    const el = scrollRef.current
    setAutoScroll(true)
    setUnseen(0)
    if (el) el.scrollTop = el.scrollHeight
  }

  const latest = readings[readings.length - 1]

  return (
    <Card className="gap-0 overflow-hidden border-zinc-800 bg-zinc-950 py-0 text-zinc-100 ring-1 ring-black/10 dark:border-zinc-800 dark:ring-white/10">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-white/10 px-4 py-3">
        <div className="flex items-center gap-2">
          <Terminal className="size-4 text-zinc-400" />
          <h2 className="text-sm font-medium text-zinc-100">Live updates</h2>
          <span className="flex items-center gap-1.5 text-xs text-zinc-400">
            <span
              className={cn(
                'size-1.5 rounded-full',
                paused
                  ? 'bg-amber-400'
                  : connected
                    ? 'animate-pulse bg-emerald-400'
                    : 'bg-zinc-600',
              )}
            />
            {paused ? 'Paused' : connected ? 'Streaming' : 'Disconnected'}
          </span>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <span className="hidden text-xs tabular-nums text-zinc-500 sm:inline">
            {readings.length} {readings.length === 1 ? 'entry' : 'entries'}
          </span>
          {autoScroll ? (
            <span className="flex items-center gap-1 text-xs text-zinc-500">
              <ArrowDownToLine className="size-3" />
              Following
            </span>
          ) : (
            <Button
              size="sm"
              variant="secondary"
              onClick={jumpToLatest}
              className="h-7 bg-zinc-800 text-zinc-100 hover:bg-zinc-700 dark:bg-zinc-800 dark:hover:bg-zinc-700"
            >
              <ArrowDown className="size-3.5" />
              {unseen > 0 ? `${unseen} new — Jump to latest` : 'Jump to latest'}
            </Button>
          )}
        </div>
      </div>

      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="console-scroll h-[360px] overflow-y-auto sm:h-[440px] lg:h-[500px]"
      >
        {readings.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center text-zinc-500">
            {paused ? (
              <Pause className="size-6 text-amber-400" />
            ) : connected ? (
              <Loader2 className="size-6 animate-spin" />
            ) : (
              <WifiOff className="size-6" />
            )}
            <p className="text-sm text-zinc-300">
              {paused
                ? 'Inverter communication is paused'
                : connected
                  ? 'Waiting for the first reading…'
                  : 'Connecting to the monitor…'}
            </p>
            <p className="max-w-sm text-xs text-zinc-500">
              {paused
                ? 'Press Resume to start polling the inverter again.'
                : 'Updates will stream in here as soon as the inverter responds.'}
            </p>
          </div>
        ) : (
          <div>
            {readings.map((reading, index) => (
              <ConsoleRow
                key={`${reading.date ?? ''}-${reading.timestamp}-${index}`}
                reading={reading}
                isLatest={index === readings.length - 1}
              />
            ))}
          </div>
        )}
      </div>

      {latest && (
        <div className="flex items-center justify-between border-t border-white/10 px-4 py-2 font-mono text-[11px] text-zinc-500">
          <span>
            {readings.length} of last {Math.min(readings.length, 1000)} recorded
            updates
          </span>
          <span>latest {latest.timestamp}</span>
        </div>
      )}
    </Card>
  )
}

export function Dashboard({ readings, connected, paused }: DashboardProps) {
  const latest = readings[readings.length - 1]

  const soc = lastValue(readings, 'battery_soc')
  const temp = lastValue(readings, 'bms_temperature')
  const ppv1 = lastValue(readings, 'ppv1')
  const ppv2 = lastValue(readings, 'ppv2')
  const pbattery = lastValue(readings, 'pbattery')
  const ibattery = lastValue(readings, 'ibattery')
  const grid = lastValue(readings, 'ac_active_power')
  const load = lastValue(readings, 'total_load_power')
  const pvEnergyDay = lastValue(readings, 'pv_energy_day')
  const chargeDay = lastValue(readings, 'battery_charge_day')
  const dischargeDay = lastValue(readings, 'battery_discharge_day')

  const pvTotal =
    ppv1 === undefined && ppv2 === undefined
      ? undefined
      : (ppv1 ?? 0) + (ppv2 ?? 0)

  let batteryState = 'Battery idle'
  if (ibattery !== undefined && Math.abs(ibattery) > 0.5) {
    batteryState =
      ibattery > 0
        ? `Discharging ${fmtW(Math.abs(pbattery ?? 0))} W`
        : `Charging ${fmtW(Math.abs(pbattery ?? 0))} W`
  } else if (pbattery === undefined) {
    batteryState = 'Battery status unknown'
  }

  const socPct = soc === undefined ? 0 : Math.max(0, Math.min(100, soc))

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Live energy flow from your inverter
          </p>
        </div>
        {latest && (
          <p className="font-mono text-xs text-muted-foreground">
            Last update{' '}
            <span className="text-foreground">
              {latest.date ? latest.date + ' ' : ''}
              {latest.timestamp}
            </span>
          </p>
        )}
      </div>

      <section
        aria-label="Current readings"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <StatCard
          label="Solar"
          icon={<Sun className="size-4" />}
          accent="bg-amber-500/15 text-amber-500 dark:text-amber-400"
          value={pvTotal !== undefined ? fmtW(pvTotal) : '—'}
          unit="W"
          footer={
            ppv1 !== undefined || ppv2 !== undefined
              ? `PV1 ${fmtW(ppv1 ?? 0)} W · PV2 ${fmtW(ppv2 ?? 0)} W`
              : 'Waiting for PV data'
          }
        />

        <StatCard
          label="Battery"
          icon={<BatteryCharging className="size-4" />}
          accent="bg-emerald-500/15 text-emerald-500 dark:text-emerald-400"
          value={soc !== undefined ? soc.toFixed(0) : '—'}
          unit="%"
          footer={
            <>
              {temp !== undefined ? `${temp.toFixed(0)}°C · ` : ''}
              {batteryState}
            </>
          }
        >
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-emerald-500 transition-[width] duration-500"
              style={{ width: `${socPct}%` }}
            />
          </div>
        </StatCard>

        <StatCard
          label="Grid"
          icon={<ArrowLeftRight className="size-4" />}
          accent="bg-sky-500/15 text-sky-500 dark:text-sky-400"
          value={
            grid !== undefined
              ? `${grid > 0 ? '+' : grid < 0 ? '−' : ''}${fmtW(Math.abs(grid))}`
              : '—'
          }
          unit="W"
          footer={
            grid === undefined
              ? 'Waiting for grid data'
              : grid > 0
                ? 'Exporting to grid'
                : grid < 0
                  ? 'Importing from grid'
                  : 'Not exchanging power'
          }
        />

        <StatCard
          label="House load"
          icon={<House className="size-4" />}
          accent="bg-fuchsia-500/15 text-fuchsia-500 dark:text-fuchsia-400"
          value={load !== undefined ? fmtW(load) : '—'}
          unit="W"
          footer="Estimated from energy balance"
        />
      </section>

      <section aria-label="Today's energy">
        <Card className="py-0">
          <CardContent className="grid grid-cols-1 divide-y divide-border p-0 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="flex items-center gap-3 px-5 py-4">
              <span className="flex size-9 items-center justify-center rounded-lg bg-amber-500/15 text-amber-500 dark:text-amber-400">
                <Sun className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">
                  Solar generated today
                </p>
                <p className="text-lg font-semibold tabular-nums">
                  {pvEnergyDay !== undefined ? fmtKwh(pvEnergyDay) : '—'}
                  <span className="ml-1 text-xs font-normal text-muted-foreground">
                    kWh
                  </span>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 px-5 py-4">
              <span className="flex size-9 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-500 dark:text-emerald-400">
                <ArrowDownToLine className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">
                  Battery charged today
                </p>
                <p className="text-lg font-semibold tabular-nums">
                  {chargeDay !== undefined ? fmtKwh(chargeDay) : '—'}
                  <span className="ml-1 text-xs font-normal text-muted-foreground">
                    kWh
                  </span>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 px-5 py-4">
              <span className="flex size-9 items-center justify-center rounded-lg bg-orange-500/15 text-orange-500 dark:text-orange-400">
                <ArrowUpFromLine className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">
                  Battery discharged today
                </p>
                <p className="text-lg font-semibold tabular-nums">
                  {dischargeDay !== undefined ? fmtKwh(dischargeDay) : '—'}
                  <span className="ml-1 text-xs font-normal text-muted-foreground">
                    kWh
                  </span>
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      <section aria-label="Live updates">
        <ConsolePanel
          readings={readings}
          connected={connected}
          paused={paused}
        />
      </section>

      <div className="flex items-center justify-center pb-2">
        <Badge variant="ghost" className="text-muted-foreground">
          <span className="font-mono text-[11px]">
            {paused
              ? 'Polling suspended'
              : connected
                ? 'Connected to live feed'
                : 'Reconnecting to live feed…'}
          </span>
        </Badge>
      </div>
    </main>
  )
}

import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import {
  Activity,
  ArrowLeftRight,
  BatteryCharging,
  House,
  Sun,
} from 'lucide-react'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { fmtW } from '@/lib/format'

interface EnergyFlowCardProps {
  pv: number | undefined
  pbattery: number | undefined
  ibattery: number | undefined
  soc: number | undefined
  grid: number | undefined
  load: number | undefined
  paused: boolean
}

const SOLAR_COLOR = 'text-amber-500 dark:text-amber-400'
const CHARGE_COLOR = 'text-emerald-500 dark:text-emerald-400'
const DISCHARGE_COLOR = 'text-orange-500 dark:text-orange-400'
const EXPORT_COLOR = 'text-sky-500 dark:text-sky-400'
const IMPORT_COLOR = 'text-violet-500 dark:text-violet-400'
const HOUSE_COLOR = 'text-fuchsia-500 dark:text-fuchsia-400'

interface Branch {
  id: string
  d: string
  active: boolean
  amount: number
  colorClass: string
}

/** Dots travel 24px per animation cycle; faster for larger flows. */
function flowDuration(amount: number) {
  const speed = 18 + Math.min(65, amount / 90)
  return Number(Math.max(0.25, 24 / speed).toFixed(2))
}

function FlowNode({
  label,
  icon,
  accent,
  value,
  sub,
  className,
}: {
  label: string
  icon: React.ReactNode
  accent: string
  value: string
  sub: string
  className?: string
}) {
  return (
    <div
      className={cn(
        'absolute z-10 w-[118px] rounded-lg border bg-background px-2.5 py-1.5 shadow-sm sm:w-[136px]',
        className,
      )}
    >
      <div className="flex items-center gap-1 text-[10px] font-medium tracking-wider text-muted-foreground uppercase">
        <span className={accent}>{icon}</span>
        {label}
      </div>
      <div className="mt-0.5 text-sm font-semibold tabular-nums sm:text-base">
        {value}
      </div>
      <div className="truncate text-[10px] text-muted-foreground">{sub}</div>
    </div>
  )
}

export function EnergyFlowCard({
  pv,
  pbattery,
  ibattery,
  soc,
  grid,
  load,
  paused,
}: EnergyFlowCardProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const update = () => {
      const rect = el.getBoundingClientRect()
      const w = Math.round(rect.width)
      const h = Math.round(rect.height)
      setSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }))
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Battery state follows the same rule as the dashboard tile.
  const hasActiveBattery =
    ibattery !== undefined && Math.abs(ibattery) > 0.5
  type BatteryState = 'charging' | 'discharging' | 'idle' | 'unknown'
  let batteryState: BatteryState
  if (hasActiveBattery) {
    batteryState = ibattery! < 0 ? 'charging' : 'discharging'
  } else if (pbattery !== undefined) {
    batteryState = 'idle'
  } else {
    batteryState = 'unknown'
  }
  const batteryWatts = Math.abs(pbattery ?? 0)
  const batteryFlowing =
    (batteryState === 'charging' || batteryState === 'discharging') &&
    batteryWatts > 0.5

  const pvAmount = pv !== undefined ? Math.max(0, pv) : 0
  const gridAmount = grid !== undefined ? Math.abs(grid) : 0
  const loadAmount = load !== undefined ? Math.max(0, load) : 0
  const gridImporting = grid !== undefined && grid < -0.5
  const gridExporting = grid !== undefined && grid > 0.5

  const socSuffix = soc !== undefined ? ` · ${soc.toFixed(0)}%` : ''
  const batterySub =
    batteryState === 'charging'
      ? `Charging${socSuffix}`
      : batteryState === 'discharging'
        ? `Discharging${socSuffix}`
        : batteryState === 'idle'
          ? `Idle${socSuffix}`
          : 'No data'
  const batteryValue =
    batteryState === 'charging' || batteryState === 'discharging'
      ? `${fmtW(batteryWatts)} W`
      : batteryState === 'idle'
        ? '0 W'
        : '—'

  const gridAccent = gridImporting ? IMPORT_COLOR : EXPORT_COLOR
  const gridValue =
    grid === undefined
      ? '—'
      : grid > 0
        ? `+${fmtW(grid)} W`
        : grid < 0
          ? `−${fmtW(Math.abs(grid))} W`
          : '0 W'
  const gridSub =
    grid === undefined
      ? 'No data'
      : gridExporting
        ? 'Exporting'
        : gridImporting
          ? 'Importing'
          : 'No flow'

  const batteryAccent =
    batteryState === 'discharging' ? DISCHARGE_COLOR : CHARGE_COLOR

  const w = size.w
  const h = size.h
  const cx = w / 2
  const cy = h / 2

  const branches: Branch[] = []
  if (w > 0 && h > 0) {
    branches.push(
      {
        id: 'solar',
        d: `M ${cx} 0 L ${cx} ${cy}`,
        active: pvAmount > 0.5,
        amount: pvAmount,
        colorClass: SOLAR_COLOR,
      },
      {
        id: 'battery',
        d:
          batteryState === 'charging'
            ? `M ${cx} ${cy} L ${cx} ${h}`
            : `M ${cx} ${h} L ${cx} ${cy}`,
        active: batteryFlowing,
        amount: batteryWatts,
        colorClass:
          batteryState === 'discharging'
            ? DISCHARGE_COLOR
            : CHARGE_COLOR,
      },
      {
        id: 'grid',
        d: gridImporting
          ? `M 0 ${cy} L ${cx} ${cy}`
          : `M ${cx} ${cy} L 0 ${cy}`,
        active: gridAmount > 0.5,
        amount: gridAmount,
        colorClass: gridImporting ? IMPORT_COLOR : EXPORT_COLOR,
      },
      {
        id: 'house',
        d: `M ${cx} ${cy} L ${w} ${cy}`,
        active: loadAmount > 0.5,
        amount: loadAmount,
        colorClass: HOUSE_COLOR,
      },
    )
  }

  return (
    <Card className="flex h-full flex-col gap-3 py-4">
      <CardHeader className="gap-1 px-4">
        <CardTitle className="flex items-center gap-2 text-sm">
          <Activity className="size-4 text-muted-foreground" />
          Energy flow
        </CardTitle>
        <CardDescription className="text-xs">
          Live power moving between solar, battery, grid and house.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col px-4">
        <div
          ref={containerRef}
          className="relative min-h-[260px] w-full flex-1 sm:min-h-[240px] xl:min-h-[200px]"
        >
          {w > 0 && h > 0 && (
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-visible"
              width={w}
              height={h}
            >
              {branches.map((branch) => (
                <g key={branch.id} className={branch.colorClass}>
                  <path
                    d={branch.d}
                    fill="none"
                    stroke="currentColor"
                    strokeOpacity={branch.active ? 0.25 : 0.12}
                    strokeWidth={2}
                    strokeLinecap="round"
                  />
                  {branch.active && (
                    <path
                      d={branch.d}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={3.5}
                      strokeLinecap="round"
                      strokeDasharray="0.1 12"
                      className="energy-flow-dash"
                      style={{
                        animationDuration: `${flowDuration(branch.amount)}s`,
                        animationPlayState: paused ? 'paused' : 'running',
                      }}
                    />
                  )}
                </g>
              ))}
              <circle
                cx={cx}
                cy={cy}
                r={5.5}
                className="fill-background stroke-border"
                strokeWidth={1.5}
              />
              <circle
                cx={cx}
                cy={cy}
                r={2}
                className="fill-muted-foreground"
              />
            </svg>
          )}

          <FlowNode
            label="Solar"
            icon={<Sun className="size-3" />}
            accent={SOLAR_COLOR}
            value={pv !== undefined ? `${fmtW(pv)} W` : '—'}
            sub={
              pv === undefined
                ? 'No data'
                : pv > 0.5
                  ? 'Generating'
                  : 'No output'
            }
            className="top-0 left-1/2 -translate-x-1/2"
          />
          <FlowNode
            label="Battery"
            icon={<BatteryCharging className="size-3" />}
            accent={batteryAccent}
            value={batteryValue}
            sub={batterySub}
            className="bottom-0 left-1/2 -translate-x-1/2"
          />
          <FlowNode
            label="Grid"
            icon={<ArrowLeftRight className="size-3" />}
            accent={gridAccent}
            value={gridValue}
            sub={gridSub}
            className="top-1/2 left-0 -translate-y-1/2"
          />
          <FlowNode
            label="House"
            icon={<House className="size-3" />}
            accent={HOUSE_COLOR}
            value={load !== undefined ? `${fmtW(load)} W` : '—'}
            sub={
              load === undefined
                ? 'No data'
                : loadAmount > 0.5
                  ? 'Consuming'
                  : 'No load'
            }
            className="top-1/2 right-0 -translate-y-1/2"
          />
        </div>
      </CardContent>
    </Card>
  )
}

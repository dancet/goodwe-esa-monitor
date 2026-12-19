import { useEffect, useRef, useState, type RefObject } from 'react'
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

interface NodeBox {
  left: number
  top: number
  right: number
  bottom: number
  cx: number
  cy: number
}

interface Geometry {
  w: number
  h: number
  solar: NodeBox
  battery: NodeBox
  grid: NodeBox
  house: NodeBox
}

function sameBox(a: NodeBox, b: NodeBox) {
  return (
    a.left === b.left &&
    a.top === b.top &&
    a.right === b.right &&
    a.bottom === b.bottom
  )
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
  nodeRef,
}: {
  label: string
  icon: React.ReactNode
  accent: string
  value: string
  sub: string
  className?: string
  nodeRef: RefObject<HTMLDivElement | null>
}) {
  return (
    <div
      ref={nodeRef}
      className={cn(
        'absolute z-10 w-[118px] rounded-lg border bg-background px-2.5 py-1 shadow-sm sm:w-[136px]',
        className,
      )}
    >
      <div className="flex items-center gap-1 text-[10px] leading-4 font-medium tracking-wider text-muted-foreground uppercase">
        <span className={accent}>{icon}</span>
        {label}
      </div>
      <div className="text-sm leading-4 font-semibold tabular-nums">
        {value}
      </div>
      <div className="truncate text-[10px] leading-3.5 text-muted-foreground">
        {sub}
      </div>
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
  const solarRef = useRef<HTMLDivElement>(null)
  const batteryRef = useRef<HTMLDivElement>(null)
  const gridRef = useRef<HTMLDivElement>(null)
  const houseRef = useRef<HTMLDivElement>(null)
  const [geometry, setGeometry] = useState<Geometry | null>(null)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const update = () => {
      const cr = el.getBoundingClientRect()
      const w = Math.round(cr.width)
      const h = Math.round(cr.height)
      const read = (ref: RefObject<HTMLDivElement | null>): NodeBox | null => {
        const r = ref.current?.getBoundingClientRect()
        if (!r) return null
        const left = r.left - cr.left
        const top = r.top - cr.top
        return {
          left,
          top,
          right: r.right - cr.left,
          bottom: r.bottom - cr.top,
          cx: left + r.width / 2,
          cy: top + r.height / 2,
        }
      }
      const solar = read(solarRef)
      const battery = read(batteryRef)
      const grid = read(gridRef)
      const house = read(houseRef)
      if (!solar || !battery || !grid || !house) return

      setGeometry((prev) => {
        if (
          prev &&
          prev.w === w &&
          prev.h === h &&
          sameBox(prev.solar, solar) &&
          sameBox(prev.battery, battery) &&
          sameBox(prev.grid, grid) &&
          sameBox(prev.house, house)
        ) {
          return prev
        }
        return { w, h, solar, battery, grid, house }
      })
    }

    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    for (const ref of [solarRef, batteryRef, gridRef, houseRef]) {
      if (ref.current) ro.observe(ref.current)
    }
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

  const d = geometry
  const cx = d ? d.w / 2 : 0
  const cy = d ? d.h / 2 : 0
  const GAP = 6

  const branches: Branch[] = []
  if (d) {
    const solarEnd = d.solar.bottom + GAP
    const batteryEnd = d.battery.top - GAP
    const gridEnd = d.grid.right + GAP
    const houseEnd = d.house.left - GAP

    branches.push(
      {
        id: 'solar',
        d: `M ${d.solar.cx} ${solarEnd} L ${cx} ${cy}`,
        active: pvAmount > 0.5,
        amount: pvAmount,
        colorClass: SOLAR_COLOR,
      },
      {
        id: 'battery',
        d:
          batteryState === 'charging'
            ? `M ${cx} ${cy} L ${d.battery.cx} ${batteryEnd}`
            : `M ${d.battery.cx} ${batteryEnd} L ${cx} ${cy}`,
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
          ? `M ${gridEnd} ${d.grid.cy} L ${cx} ${cy}`
          : `M ${cx} ${cy} L ${gridEnd} ${d.grid.cy}`,
        active: gridAmount > 0.5,
        amount: gridAmount,
        colorClass: gridImporting ? IMPORT_COLOR : EXPORT_COLOR,
      },
      {
        id: 'house',
        d: `M ${cx} ${cy} L ${houseEnd} ${d.house.cy}`,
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
          className="relative min-h-[290px] w-full flex-1 sm:min-h-[250px] xl:min-h-[210px]"
        >
          {d && (
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden"
              width={d.w}
              height={d.h}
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
            nodeRef={solarRef}
          />
          <FlowNode
            label="Battery"
            icon={<BatteryCharging className="size-3" />}
            accent={batteryAccent}
            value={batteryValue}
            sub={batterySub}
            className="bottom-0 left-1/2 -translate-x-1/2"
            nodeRef={batteryRef}
          />
          <FlowNode
            label="Grid"
            icon={<ArrowLeftRight className="size-3" />}
            accent={gridAccent}
            value={gridValue}
            sub={gridSub}
            className="top-1/2 left-0 -translate-y-1/2"
            nodeRef={gridRef}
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
            nodeRef={houseRef}
          />
        </div>
      </CardContent>
    </Card>
  )
}

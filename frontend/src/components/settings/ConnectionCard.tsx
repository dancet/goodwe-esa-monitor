import { useEffect, useState } from 'react'
import { Wifi } from 'lucide-react'
import { FormFeedback, type FeedbackState } from '@/components/FormFeedback'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { getJson, postJson } from '@/lib/api'
import type { ActionResult, InverterConfig } from '@/lib/types'

interface Props {
  refreshKey: number
}

export function ConnectionCard({ refreshKey }: Props) {
  const [ip, setIp] = useState('')
  const [port, setPort] = useState('502')
  const [slave, setSlave] = useState('247')
  const [interval, setIntervalValue] = useState('5')
  const [feedback, setFeedback] = useState<FeedbackState | null>(null)

  useEffect(() => {
    let active = true
    getJson<InverterConfig>('/api/config')
      .then((cfg) => {
        if (!active) return
        setIp(cfg.inverter_ip || '')
        setPort(String(cfg.modbus_port ?? 502))
        setSlave(String(cfg.slave_id ?? 247))
        setIntervalValue(String(cfg.poll_interval ?? 5))
      })
      .catch(() => {
        if (active) {
          setFeedback({
            kind: 'error',
            message: 'Failed to load current connection settings',
          })
        }
      })
    return () => {
      active = false
    }
  }, [refreshKey])

  async function saveConnection() {
    const cleanIp = ip.trim()
    const portNum = Number(port)
    const slaveNum = Number(slave)
    const intervalNum = Number(interval)

    if (!cleanIp) {
      setFeedback({ kind: 'error', message: 'Inverter IP cannot be empty' })
      return
    }
    if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535) {
      setFeedback({ kind: 'error', message: 'Port must be 1–65535' })
      return
    }
    if (!Number.isInteger(slaveNum) || slaveNum < 1 || slaveNum > 247) {
      setFeedback({ kind: 'error', message: 'Slave ID must be 1–247' })
      return
    }
    if (!Number.isInteger(intervalNum) || intervalNum < 5) {
      setFeedback({
        kind: 'error',
        message: 'Poll interval minimum is 5s',
      })
      return
    }

    setFeedback({ kind: 'saving', message: 'Saving connection…' })
    try {
      const result = await postJson<ActionResult>('/api/config', {
        inverter_ip: cleanIp,
        modbus_port: portNum,
        slave_id: slaveNum,
        poll_interval: intervalNum,
      })
      if (result.success) {
        setFeedback({ kind: 'success', message: 'Connection settings saved' })
      } else {
        setFeedback({
          kind: 'error',
          message: result.error || 'Save failed',
        })
      }
    } catch (e) {
      setFeedback({
        kind: 'error',
        message: `Network error: ${e instanceof Error ? e.message : String(e)}`,
      })
    }
  }

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Wifi className="size-4 text-muted-foreground" />
          Connection
        </CardTitle>
        <CardDescription>
          Inverter network address and Modbus polling parameters.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="val-ip">Inverter IP</Label>
            <Input
              id="val-ip"
              value={ip}
              onChange={(e) => setIp(e.target.value)}
              placeholder="192.168.1.x"
              autoComplete="off"
              spellCheck={false}
              className="font-mono"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="val-port">Modbus port</Label>
            <Input
              id="val-port"
              type="number"
              min={1}
              max={65535}
              value={port}
              onChange={(e) => setPort(e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="val-slave">Slave ID</Label>
            <Input
              id="val-slave"
              type="number"
              min={1}
              max={247}
              value={slave}
              onChange={(e) => setSlave(e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="val-interval">Poll interval (s)</Label>
            <Input
              id="val-interval"
              type="number"
              min={5}
              max={300}
              value={interval}
              onChange={(e) => setIntervalValue(e.target.value)}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={saveConnection} disabled={feedback?.kind === 'saving'}>
            Save connection
          </Button>
          <FormFeedback state={feedback} />
        </div>
      </CardContent>
    </Card>
  )
}

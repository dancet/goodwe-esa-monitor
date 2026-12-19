import { useCallback, useEffect, useRef, useState } from 'react'
import { postJson } from '@/lib/api'
import type { PauseResponse, Reading } from '@/lib/types'

const MAX_READINGS = 1000

function readingKey(r: Reading): string {
  return `${r.date ?? ''} ${r.timestamp}`
}

function mergeReadings(existing: Reading[], incoming: Reading[]): Reading[] {
  if (existing.length === 0) return incoming.slice(-MAX_READINGS)
  const seen = new Set(existing.map(readingKey))
  const merged = [...existing]
  for (const reading of incoming) {
    const key = readingKey(reading)
    if (!seen.has(key)) {
      seen.add(key)
      merged.push(reading)
    }
  }
  return merged.slice(-MAX_READINGS)
}

export function useMonitor() {
  const [readings, setReadings] = useState<Reading[]>([])
  const [connected, setConnected] = useState(false)
  const [paused, setPaused] = useState(false)
  const pausedRef = useRef(false)

  useEffect(() => {
    pausedRef.current = paused
  }, [paused])

  useEffect(() => {
    let cancelled = false
    let ws: WebSocket | null = null
    let reconnectTimer: number | null = null

    const connect = () => {
      if (cancelled) return
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer)
        reconnectTimer = null
      }

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
      const socket = new WebSocket(`${protocol}//${window.location.host}/ws`)
      ws = socket

      socket.onopen = () => {
        if (!cancelled) setConnected(true)
      }

      socket.onmessage = (event) => {
        if (cancelled) return
        let msg: {
          type?: string
          paused?: boolean
          readings?: Reading[]
          data?: unknown
        }
        try {
          msg = JSON.parse(event.data)
        } catch {
          return
        }
        if (msg.type === 'history' && Array.isArray(msg.readings)) {
          setReadings((prev) => mergeReadings(prev, msg.readings ?? []))
        } else if (msg.type === 'update' && msg.data) {
          const reading = msg as unknown as Reading
          setReadings((prev) => {
            const last = prev[prev.length - 1]
            if (last && readingKey(last) === readingKey(reading)) return prev
            return [...prev, reading].slice(-MAX_READINGS)
          })
        } else if (msg.type === 'status' && typeof msg.paused === 'boolean') {
          setPaused(msg.paused)
        }
      }

      socket.onclose = () => {
        if (cancelled) return
        setConnected(false)
        reconnectTimer = window.setTimeout(connect, 5000)
      }

      socket.onerror = () => {
        socket.close()
      }
    }

    connect()

    return () => {
      cancelled = true
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer)
      ws?.close()
    }
  }, [])

  const togglePause = useCallback(async () => {
    try {
      const result = await postJson<PauseResponse>('/api/pause', {
        paused: !pausedRef.current,
      })
      setPaused(result.paused)
    } catch {
      // Ignore network errors; the button can simply be pressed again.
    }
  }, [])

  return { readings, connected, paused, togglePause }
}

import { useEffect, useRef, useCallback, useState } from 'react'

export function useMatchWebSocket(matchId, onEvent) {
  const wsRef = useRef(null)
  const [connected, setConnected] = useState(false)
  const pingInterval = useRef(null)

  const connect = useCallback(() => {
    if (!matchId) return
    const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws'
    const ws = new WebSocket(`${protocol}://${window.location.host}/api/matches/${matchId}/ws`)

    ws.onopen = () => {
      setConnected(true)
      pingInterval.current = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) ws.send('ping')
      }, 30000)
    }

    ws.onmessage = (e) => {
      try {
        const event = JSON.parse(e.data)
        if (event !== 'pong') onEvent(event)
      } catch {}
    }

    ws.onclose = () => {
      setConnected(false)
      clearInterval(pingInterval.current)
      // Reconnect after 3s
      setTimeout(connect, 3000)
    }

    ws.onerror = () => ws.close()
    wsRef.current = ws
  }, [matchId, onEvent])

  useEffect(() => {
    connect()
    return () => {
      clearInterval(pingInterval.current)
      wsRef.current?.close()
    }
  }, [connect])

  return { connected }
}

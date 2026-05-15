import { useEffect, useRef } from 'react'

const EVENT_CONFIG = {
  wicket: { emoji: '🎯', label: 'WICKET!', color: 'text-red-400 bg-red-500/10 border-red-500/30' },
  six: { emoji: '🏏', label: 'SIX!', color: 'text-yellow-400 bg-yellow-500/10 border-yellow-500/30' },
  boundary: { emoji: '4️⃣', label: 'FOUR!', color: 'text-blue-400 bg-blue-500/10 border-blue-500/30' },
  score_update: { emoji: '📊', label: 'Score Update', color: 'text-gray-400 bg-gray-800 border-gray-700' },
  poll_created: { emoji: '🗳️', label: 'New Poll!', color: 'text-purple-400 bg-purple-500/10 border-purple-500/30' },
}

export default function EventFeed({ events }) {
  const bottomRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [events])

  if (!events.length) return null

  return (
    <div className="bg-gray-900 rounded-2xl p-4">
      <h3 className="text-xs text-gray-500 uppercase tracking-wider mb-3">Live Feed</h3>
      <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
        {events.map((ev, i) => {
          const cfg = EVENT_CONFIG[ev.event_type] || EVENT_CONFIG.score_update
          return (
            <div
              key={i}
              className={`flex items-center gap-3 px-3 py-2 rounded-xl border text-sm slide-in ${cfg.color}`}
            >
              <span className="text-lg">{cfg.emoji}</span>
              <div className="flex-1 min-w-0">
                <span className="font-semibold">{cfg.label}</span>
                {ev.event_type === 'score_update' && ev.data && (
                  <span className="text-xs ml-2 text-gray-500">
                    Over {ev.data.current_over}
                  </span>
                )}
              </div>
              <span className="text-xs text-gray-600 shrink-0">
                {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          )
        })}
        <div ref={bottomRef} />
      </div>
    </div>
  )
}

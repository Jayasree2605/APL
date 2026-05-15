import { useEffect, useState } from 'react'
import { auth } from '../services/api'
import { Medal } from 'lucide-react'

export default function Leaderboard({ currentUser }) {
  const [entries, setEntries] = useState([])

  useEffect(() => {
    auth.leaderboard().then(r => setEntries(r.data)).catch(() => {})
  }, [])

  const RANK_STYLE = ['text-yellow-400', 'text-gray-300', 'text-orange-400']
  const RANK_MEDAL = ['🥇', '🥈', '🥉']

  return (
    <div className="bg-gray-900 rounded-2xl p-5">
      <div className="flex items-center gap-2 mb-4">
        <Medal size={18} className="text-yellow-500" />
        <h3 className="font-semibold">Leaderboard</h3>
      </div>

      {entries.length === 0 ? (
        <p className="text-gray-500 text-sm text-center py-4">No scores yet. Be the first!</p>
      ) : (
        <div className="space-y-2">
          {entries.map((entry, i) => {
            const isMe = currentUser?.username === entry.username
            return (
              <div
                key={entry.username}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors
                  ${isMe ? 'bg-green-500/10 ring-1 ring-green-500/30' : 'bg-gray-800'}`}
              >
                <span className={`w-6 text-center font-bold text-sm ${RANK_STYLE[i] || 'text-gray-500'}`}>
                  {i < 3 ? RANK_MEDAL[i] : entry.rank}
                </span>
                <span className={`flex-1 text-sm ${isMe ? 'text-green-300 font-semibold' : 'text-white'}`}>
                  {entry.username} {isMe && '(you)'}
                </span>
                <span className={`text-sm font-bold ${RANK_STYLE[i] || 'text-gray-400'}`}>
                  {entry.points} pts
                </span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

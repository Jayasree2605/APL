import { Wifi, WifiOff } from 'lucide-react'

export default function MatchView({ match, connected }) {
  if (!match) {
    return (
      <div className="bg-gray-900 rounded-2xl p-8 text-center text-gray-500">
        No live match found. Check back during IPL season!
      </div>
    )
  }

  return (
    <div className="bg-gray-900 rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="bg-gradient-to-r from-green-900 to-emerald-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-green-400 live-indicator" />
          <span className="text-green-300 text-sm font-semibold uppercase tracking-wider">Live</span>
        </div>
        <div className="flex items-center gap-1 text-xs text-gray-400">
          {connected ? (
            <><Wifi size={12} className="text-green-400" /> Real-time</>
          ) : (
            <><WifiOff size={12} className="text-red-400" /> Reconnecting…</>
          )}
        </div>
      </div>

      {/* Scoreboard */}
      <div className="px-6 py-6">
        <p className="text-xs text-gray-500 text-center mb-4">{match.venue}</p>

        <div className="flex items-center justify-between gap-4">
          {/* Team 1 */}
          <div className="flex-1 text-center">
            <p className="text-sm text-gray-400 mb-1 truncate">{match.team1}</p>
            <p className={`text-3xl font-bold ${match.batting_team === match.team1 ? 'text-yellow-400' : 'text-white'}`}>
              {match.team1_score}
            </p>
            {match.batting_team === match.team1 && (
              <span className="text-xs bg-yellow-500/20 text-yellow-400 px-2 py-0.5 rounded-full mt-1 inline-block">Batting</span>
            )}
          </div>

          {/* VS */}
          <div className="text-center">
            <p className="text-gray-600 font-bold text-lg">VS</p>
            <p className="text-xs text-gray-500 mt-1">Over {match.current_over}</p>
          </div>

          {/* Team 2 */}
          <div className="flex-1 text-center">
            <p className="text-sm text-gray-400 mb-1 truncate">{match.team2}</p>
            <p className={`text-3xl font-bold ${match.batting_team === match.team2 ? 'text-yellow-400' : 'text-white'}`}>
              {match.team2_score}
            </p>
            {match.batting_team === match.team2 && (
              <span className="text-xs bg-yellow-500/20 text-yellow-400 px-2 py-0.5 rounded-full mt-1 inline-block">Batting</span>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

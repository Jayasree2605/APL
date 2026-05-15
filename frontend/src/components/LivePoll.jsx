import { useState } from 'react'
import { polls as pollsApi } from '../services/api'

export default function LivePoll({ poll, onVoted, isLoggedIn }) {
  const [voting, setVoting] = useState(false)
  const [error, setError] = useState('')

  const hasVoted = poll.user_voted !== null && poll.user_voted !== undefined
  const totalVotes = poll.results.reduce((s, r) => s + r.votes, 0)

  async function vote(index) {
    if (!isLoggedIn) { setError('Login to vote'); return }
    if (hasVoted) return
    setVoting(true)
    setError('')
    try {
      const res = await pollsApi.vote(poll.id, index)
      onVoted(res.data)
    } catch (e) {
      setError(e.response?.data?.detail || 'Vote failed')
    } finally {
      setVoting(false)
    }
  }

  const POLL_TYPE_COLOR = {
    wicket: 'border-red-500/40',
    six: 'border-yellow-500/40',
    over_end: 'border-blue-500/40',
    custom: 'border-purple-500/40',
  }

  return (
    <div className={`bg-gray-900 rounded-2xl p-5 border ${POLL_TYPE_COLOR[poll.poll_type] || 'border-gray-800'}`}>
      <div className="flex items-start justify-between mb-4">
        <p className="font-semibold text-white leading-snug flex-1 pr-2">{poll.question}</p>
        <span className="text-xs text-gray-500 shrink-0">{totalVotes} votes</span>
      </div>

      <div className="space-y-2">
        {poll.options.map((option, i) => {
          const result = poll.results[i]
          const pct = result?.percentage || 0
          const isMyVote = poll.user_voted === i
          const isWinning = hasVoted && pct === Math.max(...poll.results.map(r => r.percentage))

          return (
            <button
              key={i}
              onClick={() => vote(i)}
              disabled={hasVoted || voting}
              className={`relative w-full text-left rounded-xl overflow-hidden transition-all
                ${hasVoted ? 'cursor-default' : 'hover:brightness-110 cursor-pointer'}
                ${isMyVote ? 'ring-2 ring-green-400' : ''}
              `}
            >
              {/* Background bar */}
              {hasVoted && (
                <div
                  className={`absolute inset-y-0 left-0 rounded-xl transition-all duration-700 ${
                    isWinning ? 'bg-green-500/20' : 'bg-gray-800'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              )}

              <div className={`relative flex items-center justify-between px-4 py-3 rounded-xl border ${
                hasVoted ? 'border-transparent' : 'border-gray-700 bg-gray-800 hover:border-gray-600'
              }`}>
                <span className="text-sm text-white">{option}</span>
                {hasVoted && (
                  <div className="flex items-center gap-2">
                    {isMyVote && <span className="text-green-400 text-xs">✓ Your vote</span>}
                    <span className={`text-sm font-semibold ${isWinning ? 'text-green-400' : 'text-gray-400'}`}>
                      {pct}%
                    </span>
                  </div>
                )}
              </div>
            </button>
          )
        })}
      </div>

      {error && <p className="text-red-400 text-xs mt-2">{error}</p>}
      {!isLoggedIn && (
        <p className="text-gray-500 text-xs mt-3 text-center">Login to participate in polls</p>
      )}
    </div>
  )
}

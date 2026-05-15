import { useState, useEffect, useCallback, useRef } from 'react'
import MatchView from './components/MatchView'
import LivePoll from './components/LivePoll'
import PredictionPanel from './components/PredictionPanel'
import Leaderboard from './components/Leaderboard'
import EventFeed from './components/EventFeed'
import AuthModal from './components/AuthModal'
import { useMatchWebSocket } from './hooks/useWebSocket'
import { matches as matchesApi, polls as pollsApi, auth } from './services/api'
import { User, LogOut } from 'lucide-react'

export default function App() {
  const [currentMatch, setCurrentMatch] = useState(null)
  const [allMatches, setAllMatches] = useState([])
  const [polls, setPolls] = useState([])
  const [events, setEvents] = useState([])
  const [user, setUser] = useState(null)
  const [showAuth, setShowAuth] = useState(false)
  const [activeTab, setActiveTab] = useState('polls')
  const notifRef = useRef(null)

  // Load user from token on mount
  useEffect(() => {
    const token = localStorage.getItem('token')
    if (token) {
      auth.me().then(r => setUser(r.data)).catch(() => localStorage.removeItem('token'))
    }
  }, [])

  // Load all live matches
  useEffect(() => {
    matchesApi.list('live').then(r => {
      setAllMatches(r.data)
      if (r.data.length > 0) setCurrentMatch(r.data[0])
    }).catch(() => {})
  }, [])

  // Load polls whenever match changes
  useEffect(() => {
    if (currentMatch?.id) {
      pollsApi.list(currentMatch.id).then(r => setPolls(r.data)).catch(() => {})
    }
  }, [currentMatch?.id])

  // Handle incoming WebSocket events
  const handleWsEvent = useCallback((event) => {
    setEvents(prev => [...prev.slice(-19), event])

    if (event.event_type === 'score_update') {
      setCurrentMatch(prev => prev ? { ...prev, ...event.data } : prev)
    }

    if (event.event_type === 'poll_created') {
      const newPoll = {
        id: event.data.poll_id,
        match_id: event.match_id,
        question: event.data.question,
        poll_type: event.data.poll_type,
        options: event.data.options,
        results: event.data.options.map(o => ({ option: o, votes: 0, percentage: 0 })),
        is_active: true,
        user_voted: null,
      }
      setPolls(prev => [newPoll, ...prev].slice(0, 5))
      showNotification(`New poll: ${event.data.question}`)
    }

    if (event.event_type === 'poll_update') {
      setPolls(prev => prev.map(p =>
        p.id === event.data.poll_id ? { ...p, results: event.data.results } : p
      ))
    }

    if (['wicket', 'six', 'boundary'].includes(event.event_type)) {
      showNotification({
        wicket: '🎯 WICKET!',
        six: '🏏 SIX! Maximum!',
        boundary: '4️⃣ FOUR! Boundary!',
      }[event.event_type])
    }
  }, [])

  const { connected } = useMatchWebSocket(currentMatch?.id, handleWsEvent)

  function showNotification(msg) {
    if (notifRef.current) clearTimeout(notifRef.current)
    // Simple in-app toast — we store in state
    setToast(msg)
    notifRef.current = setTimeout(() => setToast(null), 3000)
  }

  const [toast, setToast] = useState(null)

  function handlePollVoted(updatedPoll) {
    setPolls(prev => prev.map(p => p.id === updatedPoll.id ? updatedPoll : p))
  }

  function logout() {
    localStorage.removeItem('token')
    setUser(null)
  }

  const TABS = [
    { id: 'polls', label: 'Polls' },
    { id: 'predict', label: 'Predict' },
    { id: 'leaderboard', label: 'Leaderboard' },
    { id: 'feed', label: 'Feed' },
  ]

  return (
    <div className="min-h-screen bg-gray-950">
      {/* Notification Toast */}
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-gray-800 border border-gray-700 text-white px-5 py-3 rounded-xl shadow-xl slide-in text-sm font-medium">
          {toast}
        </div>
      )}

      {/* Auth Modal */}
      {showAuth && (
        <AuthModal
          onClose={() => setShowAuth(false)}
          onAuth={(u) => { setUser(u); setShowAuth(false) }}
        />
      )}

      {/* Header */}
      <header className="sticky top-0 z-40 bg-gray-950/90 backdrop-blur border-b border-gray-800 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-2xl">🏏</span>
          <span className="font-bold text-lg text-white">CricketPulse</span>
        </div>

        {user ? (
          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-medium text-white">{user.username}</p>
              <p className="text-xs text-yellow-400">{user.points} pts</p>
            </div>
            <button onClick={logout} className="text-gray-500 hover:text-white p-1">
              <LogOut size={18} />
            </button>
          </div>
        ) : (
          <button
            onClick={() => setShowAuth(true)}
            className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-xl text-sm font-medium transition-colors"
          >
            <User size={16} />
            Sign In
          </button>
        )}
      </header>

      <main className="max-w-lg mx-auto px-4 py-4 space-y-4">
        {/* Live Scoreboard */}
        <MatchView match={currentMatch} connected={connected} />

        {/* Match Selector */}
        {allMatches.length > 1 && (
          <div className="bg-gray-900 rounded-2xl p-3">
            <p className="text-xs text-gray-500 mb-2 px-1">Switch Match</p>
            <div className="flex flex-col gap-1 max-h-40 overflow-y-auto">
              {allMatches.map(m => (
                <button
                  key={m.id}
                  onClick={() => { setCurrentMatch(m); setPolls([]); setEvents([]) }}
                  className={`flex items-center justify-between px-3 py-2 rounded-xl text-sm transition-all text-left ${
                    currentMatch?.id === m.id
                      ? 'bg-green-600/20 text-green-300 border border-green-600/40'
                      : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                  }`}
                >
                  <span className="truncate">{m.team1} vs {m.team2}</span>
                  <span className="text-xs text-gray-500 ml-2 shrink-0">Over {m.current_over}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Tab Navigation */}
        <div className="flex gap-1 bg-gray-900 p-1 rounded-xl">
          {TABS.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${
                activeTab === tab.id
                  ? 'bg-gray-700 text-white'
                  : 'text-gray-500 hover:text-gray-300'
              }`}
            >
              {tab.label}
              {tab.id === 'polls' && polls.length > 0 && (
                <span className="ml-1 bg-green-600 text-white text-xs px-1.5 rounded-full">
                  {polls.length}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        {activeTab === 'polls' && (
          <div className="space-y-3">
            {polls.length === 0 ? (
              <div className="text-center text-gray-600 py-8 text-sm">
                Polls appear automatically when key events happen!
              </div>
            ) : (
              polls.map(poll => (
                <LivePoll
                  key={poll.id}
                  poll={poll}
                  onVoted={handlePollVoted}
                  isLoggedIn={!!user}
                />
              ))
            )}
          </div>
        )}

        {activeTab === 'predict' && (
          <PredictionPanel
            matchId={currentMatch?.id}
            match={currentMatch}
            isLoggedIn={!!user}
          />
        )}

        {activeTab === 'leaderboard' && (
          <Leaderboard currentUser={user} />
        )}

        {activeTab === 'feed' && (
          <EventFeed events={events} />
        )}
      </main>
    </div>
  )
}

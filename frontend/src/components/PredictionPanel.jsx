import { useState, useEffect } from 'react'
import { predictions as predApi } from '../services/api'
import { Trophy } from 'lucide-react'

export default function PredictionPanel({ matchId, match, isLoggedIn }) {
  const [questions, setQuestions] = useState([])
  const [myPredictions, setMyPredictions] = useState([])
  const [inputs, setInputs] = useState({})
  const [submitting, setSubmitting] = useState({})
  const [errors, setErrors] = useState({})

  useEffect(() => {
    predApi.questions().then(r => setQuestions(r.data))
    if (isLoggedIn && matchId) {
      predApi.list(matchId).then(r => setMyPredictions(r.data)).catch(() => {})
    }
  }, [matchId, isLoggedIn])

  const submittedCategories = new Set(myPredictions.map(p => p.category))

  async function submit(category) {
    const value = inputs[category]?.trim()
    if (!value) { setErrors(e => ({ ...e, [category]: 'Enter a value' })); return }

    setSubmitting(s => ({ ...s, [category]: true }))
    setErrors(e => ({ ...e, [category]: '' }))
    try {
      const res = await predApi.submit({ match_id: matchId, category, predicted_value: value })
      setMyPredictions(p => [...p, res.data])
    } catch (e) {
      setErrors(er => ({ ...er, [category]: e.response?.data?.detail || 'Failed' }))
    } finally {
      setSubmitting(s => ({ ...s, [category]: false }))
    }
  }

  if (!isLoggedIn) {
    return (
      <div className="bg-gray-900 rounded-2xl p-6 text-center">
        <Trophy className="mx-auto mb-2 text-yellow-500" size={28} />
        <p className="text-gray-400 text-sm">Login to make predictions and earn points!</p>
      </div>
    )
  }

  const TEAMS = match ? [match.team1, match.team2] : []
  const NEXT_SIX_OPTIONS = ['Yes', 'No']
  const RUNS_OPTIONS = ['0-5', '6-9', '10-14', '15+']

  function getOptions(category) {
    if (category === 'match_winner') return TEAMS
    if (category === 'next_six') return NEXT_SIX_OPTIONS
    if (category === 'runs_in_over') return RUNS_OPTIONS
    return null
  }

  return (
    <div className="bg-gray-900 rounded-2xl p-5">
      <div className="flex items-center gap-2 mb-4">
        <Trophy size={18} className="text-yellow-500" />
        <h3 className="font-semibold">Make Predictions</h3>
        <span className="text-xs text-gray-500 ml-auto">Earn points for correct picks</span>
      </div>

      <div className="space-y-4">
        {questions.map(q => {
          const submitted = myPredictions.find(p => p.category === q.category)
          const options = getOptions(q.category)

          return (
            <div key={q.category} className="bg-gray-800 rounded-xl p-4">
              <div className="flex justify-between items-start mb-3">
                <p className="text-sm text-white font-medium">{q.label}</p>
                <span className="text-xs bg-yellow-500/20 text-yellow-400 px-2 py-0.5 rounded-full ml-2 shrink-0">
                  +{q.points_on_correct} pts
                </span>
              </div>

              {submitted ? (
                <div className="flex items-center gap-2">
                  <span className="text-green-400 text-xs">✓ Predicted:</span>
                  <span className="text-white text-sm font-medium">{submitted.predicted_value}</span>
                  {submitted.is_correct === true && <span className="text-green-400 text-xs ml-auto">+{submitted.points_earned} pts!</span>}
                  {submitted.is_correct === false && <span className="text-red-400 text-xs ml-auto">Better luck next time</span>}
                </div>
              ) : options ? (
                <div className="grid grid-cols-2 gap-2">
                  {options.map(opt => (
                    <button
                      key={opt}
                      onClick={() => {
                        setInputs(i => ({ ...i, [q.category]: opt }))
                        submit(q.category)
                      }}
                      disabled={submitting[q.category]}
                      className={`py-2 px-3 rounded-lg text-sm border transition-all
                        ${inputs[q.category] === opt
                          ? 'bg-green-600 border-green-500 text-white'
                          : 'border-gray-700 text-gray-300 hover:border-gray-500'
                        }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Type your answer…"
                    value={inputs[q.category] || ''}
                    onChange={e => setInputs(i => ({ ...i, [q.category]: e.target.value }))}
                    onKeyDown={e => e.key === 'Enter' && submit(q.category)}
                    className="flex-1 bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-green-500"
                  />
                  <button
                    onClick={() => submit(q.category)}
                    disabled={submitting[q.category]}
                    className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-sm font-medium disabled:opacity-50"
                  >
                    {submitting[q.category] ? '…' : 'Lock'}
                  </button>
                </div>
              )}
              {errors[q.category] && <p className="text-red-400 text-xs mt-1">{errors[q.category]}</p>}
            </div>
          )
        })}
      </div>
    </div>
  )
}

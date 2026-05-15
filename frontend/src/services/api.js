import axios from 'axios'

const api = axios.create({ baseURL: '/api' })

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

export const auth = {
  register: (data) => api.post('/users/register', data),
  login: (data) => api.post('/users/login', data),
  me: () => api.get('/users/me'),
  leaderboard: () => api.get('/users/leaderboard'),
}

export const matches = {
  list: (status) => api.get('/matches', { params: status ? { status } : {} }),
  get: (id) => api.get(`/matches/${id}`),
}

export const polls = {
  list: (matchId) => api.get(`/polls/${matchId}`),
  vote: (pollId, optionIndex) => api.post(`/polls/${pollId}/vote`, { option_index: optionIndex }),
  create: (data) => api.post('/polls', data),
}

export const predictions = {
  questions: () => api.get('/predictions/questions'),
  list: (matchId) => api.get(`/predictions/${matchId}`),
  submit: (data) => api.post('/predictions', data),
}

export default api

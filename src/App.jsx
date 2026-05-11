import { useState, useEffect } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { sb } from './lib/supabase'
import Sidebar from './components/Sidebar'
import Orders from './pages/Orders'
import Production from './pages/Production'
import Profit from './pages/Profit'
import Customers from './pages/Customers'
import Closed from './pages/Closed'

// Toast sistemi
let toastFn = null
export function toast(msg, type = '') {
  if (toastFn) toastFn(msg, type)
}

function ToastContainer() {
  const [toasts, setToasts] = useState([])
  useEffect(() => {
    toastFn = (msg, type) => {
      const id = Date.now()
      setToasts(p => [...p, { id, msg, type }])
      setTimeout(() => setToasts(p => p.filter(t => t.id !== id)), 3000)
    }
  }, [])
  return (
    <div id="toast-root">
      {toasts.map(t => (
        <div key={t.id} className={`toast ${t.type ? 'toast-' + t.type : ''}`}>
          {t.msg}
        </div>
      ))}
    </div>
  )
}

// Auth ekranı
function AuthScreen({ onLogin }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleLogin(e) {
    e.preventDefault()
    setLoading(true)
    setError('')
    const { error } = await sb.auth.signInWithPassword({ email, password })
    if (error) { setError(error.message); setLoading(false); return }
    onLogin()
  }

  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      height: '100vh', background: 'var(--bg)'
    }}>
      <div style={{
        background: 'var(--surface)', border: '1px solid var(--border)',
        borderRadius: 12, padding: '36px 32px', width: '100%', maxWidth: 380
      }}>
        <div style={{ fontSize: 20, fontWeight: 800, marginBottom: 4 }}>Sipariş Takip</div>
        <div style={{ fontSize: 13, color: 'var(--text3)', marginBottom: 24 }}>Devam etmek için giriş yap</div>
        {error && (
          <div style={{
            background: 'var(--red-bg)', color: 'var(--red)',
            borderRadius: 7, padding: '8px 12px', fontSize: 13, marginBottom: 12
          }}>{error}</div>
        )}
        <form onSubmit={handleLogin}>
          <div className="form-group" style={{ marginBottom: 12 }}>
            <label className="form-label">E-posta</label>
            <input className="input" type="email" value={email}
              onChange={e => setEmail(e.target.value)} placeholder="email@example.com" autoComplete="email" />
          </div>
          <div className="form-group" style={{ marginBottom: 20 }}>
            <label className="form-label">Şifre</label>
            <input className="input" type="password" value={password}
              onChange={e => setPassword(e.target.value)} placeholder="••••••••" autoComplete="current-password" />
          </div>
          <button className="btn btn-primary" type="submit" disabled={loading}
            style={{ width: '100%', justifyContent: 'center' }}>
            {loading ? 'Giriş yapılıyor…' : 'Giriş yap'}
          </button>
        </form>
      </div>
    </div>
  )
}

export default function App() {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    sb.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })
    sb.auth.onAuthStateChange((_, s) => setSession(s))
  }, [])

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>
      <div style={{ color: 'var(--text3)' }}>Yükleniyor…</div>
    </div>
  )

  if (!session) return <AuthScreen onLogin={() => {}} />

  return (
    <div className="app">
      <Sidebar />
      <div className="main">
        <Routes>
          <Route path="/" element={<Navigate to="/orders" replace />} />
          <Route path="/orders" element={<Orders />} />
          <Route path="/production" element={<Production />} />
          <Route path="/profit" element={<Profit />} />
          <Route path="/customers" element={<Customers />} />
          <Route path="/closed" element={<Closed />} />
        </Routes>
      </div>
      <ToastContainer />
    </div>
  )
}
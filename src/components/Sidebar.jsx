import { NavLink, useNavigate } from 'react-router-dom'
import { sb } from '../lib/supabase'

const navItems = [
  {
    group: 'Yönetim',
    items: [
      { to: '/orders', label: 'Siparişler', icon: <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="2" y="3" width="14" height="12" rx="2"/><line x1="5" y1="7" x2="13" y2="7"/><line x1="5" y1="10" x2="10" y2="10"/></svg> },
      { to: '/production', label: 'Üretim / Sevk', icon: <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 14l2-4 4-2 4 2 2 4"/><circle cx="9" cy="6" r="3"/></svg> },
      { to: '/profit', label: 'Kar Payı', icon: <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M9 2v14M5 6l4-4 4 4M5 12l4 4 4-4"/></svg> },
      { to: '/customers', label: 'Cariler', icon: <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="7" cy="6" r="3"/><path d="M1 15c0-3 2.7-5 6-5s6 2 6 5"/><path d="M13 8c1.7 0 3 1.3 3 3v4"/></svg> },
    ]
  },
  {
    group: 'Arşiv',
    items: [
      { to: '/closed', label: 'Tamamlananlar', icon: <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="2" y="5" width="14" height="10" rx="2"/><path d="M5 5V4a4 4 0 018 0v1"/></svg> },
    ]
  }
]

export default function Sidebar() {
  const navigate = useNavigate()

  async function handleLogout() {
    await sb.auth.signOut()
    navigate('/')
  }

  return (
    <div style={{
      width: 210, minWidth: 210, background: 'var(--navy)',
      display: 'flex', flexDirection: 'column', height: '100vh'
    }}>
      {/* Logo */}
      <div style={{ padding: '18px 16px', borderBottom: '1px solid rgba(255,255,255,.06)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
          <div style={{
            width: 30, height: 30, background: 'rgba(255,255,255,.12)',
            borderRadius: 7, display: 'flex', alignItems: 'center',
            justifyContent: 'center', fontSize: 14, flexShrink: 0
          }}>📦</div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#fff' }}>SiparisTakip</div>
            <div style={{ fontSize: 10, color: 'rgba(255,255,255,.3)', marginTop: 1 }}>Pro Panel</div>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav style={{ flex: 1, padding: '10px 8px', display: 'flex', flexDirection: 'column', gap: 1, overflowY: 'auto' }}>
        {navItems.map(group => (
          <div key={group.group}>
            <div style={{
              fontSize: 10, fontWeight: 600, color: 'rgba(255,255,255,.25)',
              textTransform: 'uppercase', letterSpacing: '.6px', padding: '10px 10px 4px'
            }}>{group.group}</div>
            {group.items.map(item => (
              <NavLink key={item.to} to={item.to} style={({ isActive }) => ({
                display: 'flex', alignItems: 'center', gap: 9,
                padding: '8px 11px', borderRadius: 7, cursor: 'pointer',
                color: isActive ? '#fff' : 'rgba(255,255,255,.5)',
                fontSize: 13, fontWeight: isActive ? 600 : 500,
                background: isActive ? 'rgba(255,255,255,.1)' : 'transparent',
                textDecoration: 'none', transition: 'all .12s'
              })}>
                <span style={{ width: 16, height: 16, display: 'flex', flexShrink: 0, opacity: .8 }}>
                  {item.icon}
                </span>
                {item.label}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      {/* Logout */}
      <div style={{ padding: '10px 8px', borderTop: '1px solid rgba(255,255,255,.06)' }}>
        <button onClick={handleLogout} style={{
          display: 'flex', alignItems: 'center', gap: 9,
          padding: '8px 11px', borderRadius: 7, cursor: 'pointer',
          color: 'rgba(255,255,255,.4)', fontSize: 13, fontWeight: 500,
          background: 'transparent', border: 'none', width: '100%',
          fontFamily: 'Inter, sans-serif', transition: 'all .12s'
        }}>
          <svg width="16" height="16" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M12 5l5 4-5 4M17 9H7"/><path d="M7 3H3a1 1 0 00-1 1v10a1 1 0 001 1h4"/>
          </svg>
          Çıkış
        </button>
      </div>
    </div>
  )
}
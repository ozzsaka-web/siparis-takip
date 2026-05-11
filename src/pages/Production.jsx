import { useState, useEffect, useCallback } from 'react'
import { sb } from '../lib/supabase'
import { fmtNum, fmtCur } from '../utils/format'
import { toast } from '../App'

export default function Production() {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState({})

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const { data, error } = await sb
        .from('orders')
        .select(`
          *,
          customers(name),
          order_items(*, productions(*), shipments(*))
        `)
        .order('created_at', { ascending: false })
      if (error) throw error
      setOrders(data || [])
    } catch (e) { toast(e.message, 'error') }
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const filtered = orders.filter(o =>
    !search ||
    o.order_code.toLowerCase().includes(search.toLowerCase()) ||
    (o.customers?.name || '').toLowerCase().includes(search.toLowerCase())
  )

  // Müşteri bazlı grupla
  const grouped = {}
  filtered.forEach(o => {
    const name = o.customers?.name || '—'
    if (!grouped[name]) grouped[name] = []
    grouped[name].push(o)
  })

  function toggleOrder(id) {
    setOpen(p => ({ ...p, [id]: !p[id] }))
  }

  return (
    <>
      <div className="topbar">
        <div>
          <div className="topbar-title">Üretim / Sevk</div>
          <div className="topbar-sub">Tüm siparişler — bilgi ekranı</div>
        </div>
      </div>

      <div className="page-content">
        <div className="toolbar">
          <div className="search-box">
            <svg width="13" height="13" viewBox="0 0 14 14" fill="none" stroke="var(--text3)" strokeWidth="2">
              <circle cx="6" cy="6" r="4"/><line x1="9.5" y1="9.5" x2="13" y2="13"/>
            </svg>
            <input placeholder="Sipariş kodu veya müşteri…"
              value={search} onChange={e => setSearch(e.target.value)} />
          </div>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: 40, color: 'var(--text3)' }}>Yükleniyor…</div>
        ) : Object.keys(grouped).length === 0 ? (
          <div style={{ textAlign: 'center', padding: 40, color: 'var(--text3)' }}>Kayıt bulunamadı</div>
        ) : (
          Object.entries(grouped).map(([customerName, customerOrders]) => (
            <div key={customerName} style={{ marginBottom: 20 }}>
              {/* Müşteri başlığı */}
              <div style={{
                fontSize: 14, fontWeight: 800, color: 'var(--text)',
                padding: '10px 14px', background: 'var(--surface)',
                border: '1px solid var(--border)', borderRadius: '10px 10px 0 0',
                borderBottom: 'none'
              }}>
                👤 {customerName}
              </div>

              <div style={{
                border: '1px solid var(--border)',
                borderRadius: '0 0 10px 10px',
                overflow: 'hidden',
                background: 'var(--surface)'
              }}>
                {customerOrders.map((o, idx) => {
                  const isOpen = open[o.id]
                  const items = o.order_items || []
                  const statusPill = o.status === 'active'
                    ? <span className="pill pill-amber">Aktif</span>
                    : <span className="pill pill-green">Kapalı</span>

                  return (
                    <div key={o.id}>
                      {idx > 0 && <div style={{ borderTop: '2px solid var(--border)' }} />}

                      {/* Sipariş başlığı */}
                      <div
                        onClick={() => toggleOrder(o.id)}
                        style={{
                          padding: '9px 14px', display: 'flex', alignItems: 'center',
                          gap: 10, cursor: 'pointer', background: 'var(--surface2)'
                        }}
                      >
                        <span className="mono" style={{ fontSize: 13 }}>{o.order_code}</span>
                        {statusPill}
                        <span style={{ fontSize: 11, color: 'var(--text3)', marginLeft: 'auto' }}>
                          {items.length} kalem
                        </span>
                        <span style={{
                          fontSize: 11, color: 'var(--text3)',
                          transform: isOpen ? 'rotate(180deg)' : 'none',
                          transition: 'transform .18s', display: 'inline-block'
                        }}>▼</span>
                      </div>

                      {/* Kalemler */}
                      {isOpen && (
                        <div className="table-wrap">
                          <table>
                            <thead>
                              <tr>
                                <th>Ürün</th>
                                <th>Renk / Kod</th>
                                <th>Sipariş (m)</th>
                                <th>Fiyat</th>
                                <th>Üretilen (m)</th>
                                <th>Üretim Farkı</th>
                                <th>Sevk (m)</th>
                                <th>Sevk Farkı</th>
                              </tr>
                            </thead>
                            <tbody>
                              {items.map(it => {
                                const ordered  = Number(it.quantity_m)
                                const produced = (it.productions || []).reduce((s, p) => s + Number(p.quantity_m), 0)
                                const shipped  = (it.shipments  || []).reduce((s, s2) => s + Number(s2.quantity_m), 0)
                                const diffProd = produced - ordered
                                const diffShip = produced - shipped
                                return (
                                  <tr key={it.id}>
                                    <td className="mono">{it.product_code}</td>
                                    <td className="c-muted">{it.color || '—'}</td>
                                    <td className="mono">{fmtNum(ordered, 0)}</td>
                                    <td className="mono">{fmtCur(it.sale_price, it.currency)}</td>
                                    <td className={`mono ${produced >= ordered ? 'c-green' : 'c-amber'}`}>
                                      {fmtNum(produced, 0)}
                                    </td>
                                    <td className={`mono ${diffProd >= 0 ? 'c-green' : 'c-red'}`}>
                                      {diffProd >= 0 ? '+' : ''}{fmtNum(diffProd, 0)} m
                                    </td>
                                    <td className={`mono ${shipped >= produced ? 'c-green' : 'c-blue'}`}>
                                      {fmtNum(shipped, 0)}
                                    </td>
                                    <td className={`mono ${diffShip >= 0 ? 'c-green' : 'c-blue'}`}>
                                      {diffShip >= 0 ? '+' : ''}{fmtNum(diffShip, 0)} m
                                    </td>
                                  </tr>
                                )
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          ))
        )}
      </div>
    </>
  )
}
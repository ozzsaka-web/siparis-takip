import { useState, useEffect, useCallback } from 'react'
import { getClosedOrders, reopenOrder } from '../services/orders'
import { fmtNum, fmtCur, fmtDate } from '../utils/format'
import { toast } from '../App'

export default function Closed() {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState({})

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await getClosedOrders()
      setOrders(data)
    } catch (e) { toast(e.message, 'error') }
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  async function handleReopen(order) {
    if (!confirm(`"${order.order_code}" siparişini aktife almak istiyor musunuz?`)) return
    try {
      await reopenOrder(order.id)
      toast('Sipariş aktife alındı', 'success')
      load()
    } catch (e) { toast(e.message, 'error') }
  }

  function toggle(id) {
    setOpen(p => ({ ...p, [id]: !p[id] }))
  }

  return (
    <>
      <div className="topbar">
        <div>
          <div className="topbar-title">Tamamlananlar</div>
          <div className="topbar-sub">{orders.length} kapalı sipariş</div>
        </div>
      </div>

      <div className="page-content">
        {loading ? (
          <div style={{ textAlign: 'center', padding: 40, color: 'var(--text3)' }}>Yükleniyor…</div>
        ) : orders.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 40, color: 'var(--text3)' }}>
            Tamamlanan sipariş yok
          </div>
        ) : orders.map(order => {
          const items = order.order_items || []
          const isOpen = open[order.id]

          return (
            <div key={order.id} className="card card-green" style={{ marginBottom: 6 }}>
              {/* HEADER */}
              <div className="card-header" onClick={() => toggle(order.id)}>
                <span className="mono" style={{ fontSize: 13 }}>{order.order_code}</span>
                <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text2)' }}>
                  {order.customers?.name || '—'}
                </span>
                <span className="pill pill-green">Tamamlandı</span>
                <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: 11, color: 'var(--text3)' }}>
                    {fmtDate(order.closed_at)}
                  </span>
                  <div style={{ display: 'flex', gap: 5 }} onClick={e => e.stopPropagation()}>
                    <button className="btn btn-sm"
                      onClick={() => handleReopen(order)}>
                      ↩ Siparişlere Al
                    </button>
                  </div>
                  <span style={{
                    fontSize: 11, color: 'var(--text3)',
                    transform: isOpen ? 'rotate(180deg)' : 'none',
                    transition: 'transform .18s', display: 'inline-block'
                  }}>▼</span>
                </div>
              </div>

              {/* BODY */}
              {isOpen && (
                <div style={{ borderTop: '1px solid var(--border)' }}>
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
                                {fmtNum(produced, 0)} {produced >= ordered ? '✓' : ''}
                              </td>
                              <td className={`mono ${diffProd >= 0 ? 'c-green' : 'c-red'}`}>
                                {diffProd >= 0 ? '+' : ''}{fmtNum(diffProd, 0)} m
                              </td>
                              <td className={`mono ${shipped >= ordered ? 'c-green' : 'c-blue'}`}>
                                {fmtNum(shipped, 0)} {shipped >= ordered ? '✓' : ''}
                              </td>
                              <td className={`mono ${diffShip >= 0 ? 'c-green' : 'c-red'}`}>
                                {diffShip >= 0 ? '+' : ''}{fmtNum(diffShip, 0)} m
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </>
  )
}
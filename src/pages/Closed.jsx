import { useState, useEffect, useCallback } from 'react'
import { getClosedOrders, reopenOrder } from '../services/orders'
import { fmtNum, fmtCur, fmtDate } from '../utils/format'
import { effectiveSale, effectiveCost, orderedM, producedM, shippedM, pendingM } from '../utils/calc'
import { toast } from '../App'

function groupByMonth(orders) {
  const groups = {}
  orders.forEach(o => {
    const date = new Date(o.order_date || o.created_at)
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
    const label = date.toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' })
    if (!groups[key]) groups[key] = { key, label, orders: [] }
    groups[key].orders.push(o)
  })
  return Object.values(groups).sort((a, b) => b.key.localeCompare(a.key))
}

function PriceCell({ eff }) {
  if (!eff.hasData) return <span className="c-muted">—</span>
  const isOrderPrice = eff.source === 'siparis'
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
      <span className="mono" style={{ color: isOrderPrice ? 'var(--text3)' : 'var(--text)' }}>
        {fmtCur(eff.price, eff.currency)}
      </span>
      {isOrderPrice && <span style={{ fontSize: 9, color: 'var(--text3)', fontWeight: 700 }} title="Sevk yok — sipariş fiyatı">SİP</span>}
      {eff.mixed && <span style={{ fontSize: 9, color: 'var(--amber)', fontWeight: 700 }} title="Farklı fiyatlı sevkler — ağırlıklı ortalama">ORT</span>}
    </span>
  )
}

export default function Closed() {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [openMonths, setOpenMonths] = useState({})
  const [openOrders, setOpenOrders] = useState({})

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await getClosedOrders()
      setOrders(data)
      if (data.length > 0) {
        const groups = groupByMonth(data)
        if (groups.length > 0) setOpenMonths({ [groups[0].key]: true })
      }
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

  function toggleMonth(key) { setOpenMonths(p => ({ ...p, [key]: !p[key] })) }
  function toggleOrder(id) { setOpenOrders(p => ({ ...p, [id]: !p[id] })) }

  const groups = groupByMonth(orders)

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
        ) : groups.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 40, color: 'var(--text3)' }}>Tamamlanan sipariş yok</div>
        ) : (
          groups.map(group => (
            <div key={group.key} style={{ marginBottom: 8 }}>
              <div onClick={() => toggleMonth(group.key)} style={{
                display: 'flex', alignItems: 'center', gap: 10,
                padding: '10px 16px',
                background: openMonths[group.key] ? 'var(--navy)' : 'var(--navy2)',
                borderRadius: openMonths[group.key] ? '10px 10px 0 0' : 10,
                cursor: 'pointer'
              }}>
                <span style={{ fontSize: 16 }}>📁</span>
                <span style={{ fontSize: 13, fontWeight: 700, color: '#fff', flex: 1, textTransform: 'capitalize' }}>
                  {group.label}
                </span>
                <span style={{ fontSize: 11, color: 'rgba(255,255,255,.5)' }}>
                  {group.orders.length} sipariş
                </span>
                <span style={{
                  fontSize: 11, color: 'rgba(255,255,255,.5)',
                  transform: openMonths[group.key] ? 'rotate(180deg)' : 'none',
                  transition: 'transform .18s', display: 'inline-block'
                }}>▼</span>
              </div>

              {openMonths[group.key] && (
                <div style={{ border: '1px solid var(--border)', borderTop: 'none', borderRadius: '0 0 10px 10px', overflow: 'hidden' }}>
                  {group.orders.map(order => {
                    const items = order.order_items || []
                    const isOpen = openOrders[order.id]
                    return (
                      <div key={order.id} style={{ borderBottom: '1px solid var(--border)' }}>
                        <div onClick={() => toggleOrder(order.id)} style={{
                          display: 'flex', alignItems: 'center', gap: 10,
                          padding: '11px 16px', paddingLeft: 20,
                          borderLeft: '3px solid #16A34A',
                          cursor: 'pointer', background: 'var(--surface)'
                        }}>
                          <span className="mono" style={{ fontSize: 13 }}>{order.order_code}</span>
                          <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text2)' }}>
                            {order.customers?.name || '—'}
                          </span>
                          <span className="pill pill-green">Tamamlandı</span>
                          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
                            <span style={{ fontSize: 11, color: 'var(--text3)' }}>
                              {fmtDate(order.order_date || order.created_at)}
                            </span>
                            <div onClick={e => e.stopPropagation()}>
                              <button className="btn btn-sm" onClick={() => handleReopen(order)}>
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

                        {isOpen && (
                          <div style={{ borderTop: '1px solid var(--border)' }}>
                            <div className="table-wrap">
                              <table>
                                <thead>
                                  <tr>
                                    <th>Ürün</th>
                                    <th>Renk / Kod</th>
                                    <th>Sipariş (m)</th>
                                    <th>Alış Fiyatı</th>
                                    <th>Satış Fiyatı</th>
                                    <th>Üretilen (m)</th>
                                    <th>Sevk (m)</th>
                                    <th>Eksik (m)</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {items.map(it => {
                                    const ordered  = orderedM(it)
                                    const produced = producedM(it)
                                    const shipped  = shippedM(it)
                                    const pending  = pendingM(it)
                                    return (
                                      <tr key={it.id}>
                                        <td className="mono">{it.product_code}</td>
                                        <td className="c-muted">{it.color || '—'}</td>
                                        <td className="mono">{fmtNum(ordered, 0)}</td>
                                        <td><PriceCell eff={effectiveCost(it)} /></td>
                                        <td><PriceCell eff={effectiveSale(it)} /></td>
                                        <td className={`mono ${produced >= ordered ? 'c-green' : 'c-amber'}`}>
                                          {fmtNum(produced, 0)} {produced >= ordered ? '✓' : ''}
                                        </td>
                                        <td className={`mono ${shipped >= ordered ? 'c-green' : 'c-blue'}`}>
                                          {fmtNum(shipped, 0)} {shipped >= ordered ? '✓' : ''}
                                        </td>
                                        <td className={`mono ${pending === 0 ? 'c-muted' : 'c-red'}`}>
                                          {pending === 0 ? '—' : fmtNum(pending, 0)}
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
              )}
            </div>
          ))
        )}
      </div>
    </>
  )
}

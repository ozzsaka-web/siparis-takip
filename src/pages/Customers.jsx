import { useState, useEffect, useCallback } from 'react'
import { sb } from '../lib/supabase'
import { getCustomersWithBalance, addCollection, deleteCustomer } from '../services/customers'
import { fmtNum, fmtCur, fmtDate } from '../utils/format'
import { effectiveSale, orderedM, shippedM, itemRevenueTL } from '../utils/calc'
import { toast } from '../App'
import Modal from '../components/Modal'

const today = () => new Date().toISOString().split('T')[0]

function CustomerDetailModal({ customer, onClose, onSaved }) {
  const [orders, setOrders] = useState([])
  const [collections, setCollections] = useState([])
  const [loading, setLoading] = useState(true)
  const [showCol, setShowCol] = useState(false)
  const [openOrders, setOpenOrders] = useState({})

  useEffect(() => {
    async function load() {
      const { data: ordersData } = await sb
        .from('orders')
        .select('*, order_items(*, shipments(*))')
        .eq('customer_id', customer.id)
        .order('created_at', { ascending: false })
      const { data: colData } = await sb
        .from('collections')
        .select('*')
        .eq('customer_id', customer.id)
        .order('collection_date', { ascending: false })
      setOrders(ordersData || [])
      setCollections(colData || [])
      setLoading(false)
    }
    load()
  }, [customer.id])

  function calcOrderTotals(order) {
    let totalM = 0, shipped = 0, revenueTL = 0, lastShipDate = null
    ;(order.order_items || []).forEach(it => {
      totalM += orderedM(it)
      shipped += shippedM(it)
      revenueTL += itemRevenueTL(it)
      ;(it.shipments || []).forEach(s => {
        if (!lastShipDate || s.shipped_at > lastShipDate) lastShipDate = s.shipped_at
      })
    })
    return { totalM, shippedM: shipped, revenueTL, lastShipDate }
  }

  const totalSalesTL = orders.reduce((s, o) => s + calcOrderTotals(o).revenueTL, 0)
  const totalCollectedTL = collections.reduce((s, c) => s + Number(c.amount) * Number(c.exchange_rate), 0)
  const balance = totalSalesTL - totalCollectedTL

  function toggleOrder(id) {
    setOpenOrders(p => ({ ...p, [id]: !p[id] }))
  }

  return (
    <Modal
      title={customer.name}
      subtitle="Cari detay — tüm siparişler"
      onClose={onClose}
      width={760}
      footer={
        <>
          <button className="btn" onClick={onClose}>Kapat</button>
          <button className="btn btn-primary" onClick={() => setShowCol(true)}>+ Tahsilat Gir</button>
        </>
      }
    >
      {loading ? (
        <div style={{ textAlign: 'center', padding: 20, color: 'var(--text3)' }}>Yükleniyor…</div>
      ) : (
        <>
          {/* Özet */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, marginBottom: 16 }}>
            {[
              { label: 'Toplam Satış', val: `₺${fmtNum(totalSalesTL)}`, color: 'var(--text)' },
              { label: 'Tahsilat', val: `₺${fmtNum(totalCollectedTL)}`, color: 'var(--green)' },
              { label: 'Bakiye', val: `₺${fmtNum(balance)}`, color: balance > 0 ? 'var(--red)' : 'var(--green)' },
            ].map(s => (
              <div key={s.label} style={{ background: 'var(--surface2)', borderRadius: 8, padding: 12 }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.4px', marginBottom: 4 }}>{s.label}</div>
                <div className="mono" style={{ fontSize: 16, fontWeight: 800, color: s.color }}>{s.val}</div>
              </div>
            ))}
          </div>

          {/* Sipariş bazlı detay */}
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.4px', marginBottom: 8 }}>Sipariş Bazlı Detay</div>
          <div style={{ marginBottom: 16 }}>
            {orders.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 16, color: 'var(--text3)' }}>Sipariş yok</div>
            ) : orders.map(o => {
              const { shippedM: shippedTotal, totalM, revenueTL, lastShipDate } = calcOrderTotals(o)
              const isOpen = openOrders[o.id]
              return (
                <div key={o.id} style={{ border: '1px solid var(--border)', borderRadius: 8, marginBottom: 6, overflow: 'hidden' }}>
                  <div onClick={() => toggleOrder(o.id)} style={{
                    display: 'flex', alignItems: 'center', gap: 10,
                    padding: '10px 14px', cursor: 'pointer', background: 'var(--surface2)'
                  }}>
                    <span className="mono" style={{ fontSize: 13 }}>{o.order_code}</span>
                    <span className="c-muted" style={{ fontSize: 12 }}>
                      Son sevk: {lastShipDate ? fmtDate(lastShipDate) : '—'}
                    </span>
                    <span style={{ marginLeft: 'auto', display: 'flex', gap: 16, fontSize: 12, fontWeight: 600 }}>
                      <span>Sip: <strong>{fmtNum(totalM, 0)} m</strong></span>
                      <span className={shippedTotal >= totalM ? 'c-green' : 'c-blue'}>
                        Sevk: <strong>{fmtNum(shippedTotal, 0)} m</strong> {shippedTotal >= totalM ? '✓' : ''}
                      </span>
                      <span>₺{fmtNum(revenueTL)}</span>
                    </span>
                    <span style={{
                      fontSize: 11, color: 'var(--text3)',
                      transform: isOpen ? 'rotate(180deg)' : 'none',
                      transition: 'transform .18s', display: 'inline-block', marginLeft: 8
                    }}>▼</span>
                  </div>

                  {isOpen && (
                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>Ürün</th>
                            <th>Renk/Kod</th>
                            <th>Sipariş (m)</th>
                            <th>Sevk (m)</th>
                            <th>Satış Fiyatı</th>
                            <th>Tutar (TL)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(o.order_items || []).map(it => {
                            const itShipped = shippedM(it)
                            const itRevenue = itemRevenueTL(it)
                            const sale = effectiveSale(it)
                            return (
                              <tr key={it.id}>
                                <td className="mono">{it.product_code}</td>
                                <td className="c-muted">{it.color || '—'}</td>
                                <td className="mono">{fmtNum(Number(it.quantity_m), 0)} m</td>
                                <td className={`mono ${itShipped >= Number(it.quantity_m) ? 'c-green' : 'c-blue'}`}>
                                  {fmtNum(itShipped, 0)} m {itShipped >= Number(it.quantity_m) ? '✓' : ''}
                                </td>
                                <td>
                                  <span className="mono" style={{ color: sale.source === 'siparis' ? 'var(--text3)' : 'var(--text)' }}>
                                    {sale.hasData ? fmtCur(sale.price, sale.currency) : '—'}
                                  </span>
                                  {sale.source === 'siparis' && sale.hasData && (
                                    <span style={{ fontSize: 9, color: 'var(--text3)', fontWeight: 700, marginLeft: 4 }} title="Sevk yok — sipariş fiyatı">SİP</span>
                                  )}
                                  {sale.mixed && (
                                    <span style={{ fontSize: 9, color: 'var(--amber)', fontWeight: 700, marginLeft: 4 }} title="Farklı fiyatlı sevkler — ağırlıklı ortalama">ORT</span>
                                  )}
                                </td>
                                <td className="mono">₺{fmtNum(itRevenue)}</td>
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

          {/* Tahsilat geçmişi */}
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.4px', marginBottom: 8 }}>Tahsilat Geçmişi</div>
          <table>
            <thead>
              <tr><th>Tarih</th><th>Tutar</th><th>Döviz</th><th>Not</th></tr>
            </thead>
            <tbody>
              {collections.length === 0 ? (
                <tr><td colSpan={4} style={{ textAlign: 'center', padding: 16, color: 'var(--text3)' }}>Tahsilat yok</td></tr>
              ) : collections.map(c => (
                <tr key={c.id}>
                  <td className="c-muted">{c.collection_date}</td>
                  <td className="mono c-green">₺{fmtNum(Number(c.amount) * Number(c.exchange_rate))}</td>
                  <td>{c.currency}</td>
                  <td className="c-muted">{c.notes || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {showCol && (
        <CollectionModal
          customer={customer}
          onClose={() => setShowCol(false)}
          onSaved={() => { onSaved(); setShowCol(false) }}
        />
      )}
    </Modal>
  )
}

function CollectionModal({ customer, onClose, onSaved }) {
  const [amount, setAmount] = useState('')
  const [currency, setCurrency] = useState('EUR')
  const [rate, setRate] = useState('1')
  const [date, setDate] = useState(today())
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleSave() {
    if (!amount) { toast('Tutar gerekli', 'error'); return }
    setSaving(true)
    try {
      await addCollection({ customer_id: customer.id, amount: Number(amount), currency, exchange_rate: Number(rate) || 1, collection_date: date, notes })
      toast('Tahsilat kaydedildi', 'success')
      onSaved(); onClose()
    } catch (e) { toast(e.message, 'error') }
    setSaving(false)
  }

  return (
    <Modal title="Tahsilat Gir" subtitle={customer.name} onClose={onClose} width={420}
      footer={<><button className="btn" onClick={onClose}>İptal</button><button className="btn btn-primary" onClick={handleSave} disabled={saving}>{saving ? 'Kaydediliyor…' : 'Kaydet'}</button></>}>
      <div className="form-grid" style={{ gap: 12 }}>
        <div className="form-grid form-grid-3">
          <div className="form-group"><label className="form-label">Tutar</label>
            <input className="input" type="number" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" /></div>
          <div className="form-group"><label className="form-label">Döviz</label>
            <select className="input" value={currency} onChange={e => setCurrency(e.target.value)}><option>EUR</option><option>USD</option><option>TL</option></select></div>
          <div className="form-group"><label className="form-label">Kur</label>
            <input className="input" type="number" value={rate} onChange={e => setRate(e.target.value)} /></div>
        </div>
        <div className="form-group"><label className="form-label">Tarih</label>
          <input className="input" type="date" value={date} onChange={e => setDate(e.target.value)} /></div>
        <div className="form-group"><label className="form-label">Not</label>
          <input className="input" value={notes} onChange={e => setNotes(e.target.value)} placeholder="İsteğe bağlı" /></div>
      </div>
    </Modal>
  )
}

export default function Customers() {
  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(true)
  const [detailModal, setDetailModal] = useState(null)
  const [colModal, setColModal] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    try { const data = await getCustomersWithBalance(); setCustomers(data) }
    catch (e) { toast(e.message, 'error') }
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  async function handleDelete(c) {
    if (!confirm(`"${c.name}" cariyi silmek istiyor musunuz?`)) return
    try { await deleteCustomer(c.id); toast('Silindi', 'success'); load() }
    catch (e) { toast(e.message, 'error') }
  }

  function calcBalance(c) {
    let salesTL = 0, salesEUR = 0, salesUSD = 0, salesTLraw = 0
    ;(c.orders || []).forEach(o => {
      ;(o.order_items || []).forEach(it => {
        ;(it.shipments || []).forEach(s => {
          const val = Number(s.quantity_m) * Number(s.sale_price)
          salesTL += val * Number(s.exchange_rate)
          if (s.currency === 'EUR') salesEUR += val
          else if (s.currency === 'USD') salesUSD += val
          else salesTLraw += val
        })
      })
    })
    const collectedTL = (c.collections || []).reduce((s, col) => s + Number(col.amount) * Number(col.exchange_rate), 0)
    return { salesTL, collectedTL, balance: salesTL - collectedTL, salesEUR, salesUSD, salesTLraw }
  }

  return (
    <>
      <div className="topbar">
        <div>
          <div className="topbar-title">Cariler</div>
          <div className="topbar-sub">{customers.length} müşteri</div>
        </div>
      </div>
      <div className="page-content">
        {loading ? (
          <div style={{ textAlign: 'center', padding: 40, color: 'var(--text3)' }}>Yükleniyor…</div>
        ) : (
          <div className="card">
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Müşteri</th>
                    <th>Satış (Döviz)</th>
                    <th>Satış (TL)</th>
                    <th>Tahsilat (TL)</th>
                    <th>Bakiye (TL)</th>
                    <th>İşlem</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.length === 0 ? (
                    <tr><td colSpan={6} style={{ textAlign: 'center', padding: 20, color: 'var(--text3)' }}>Cari bulunamadı</td></tr>
                  ) : customers.map(c => {
                    const { salesTL, collectedTL, balance, salesEUR, salesUSD, salesTLraw } = calcBalance(c)
                    const salesStr = [
                      salesEUR > 0 ? `€${fmtNum(salesEUR)}` : '',
                      salesUSD > 0 ? `$${fmtNum(salesUSD)}` : '',
                      salesTLraw > 0 ? `₺${fmtNum(salesTLraw)}` : '',
                    ].filter(Boolean).join(' · ') || '—'
                    return (
                      <tr key={c.id}>
                        <td>
                          <span onClick={() => setDetailModal(c)} style={{
                            fontWeight: 700, cursor: 'pointer', color: 'var(--blue)',
                            textDecoration: 'underline', textUnderlineOffset: 2
                          }}>{c.name}</span>
                        </td>
                        <td className="mono">{salesStr}</td>
                        <td className="mono">₺{fmtNum(salesTL)}</td>
                        <td className="mono">₺{fmtNum(collectedTL)}</td>
                        <td className={`mono ${balance > 0 ? 'c-red' : balance < 0 ? 'c-green' : 'c-muted'}`} style={{ fontWeight: 800 }}>
                          ₺{fmtNum(balance)}
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button className="btn btn-sm" onClick={() => setColModal(c)}
                              style={{ color: 'var(--blue)', borderColor: 'var(--blue)', background: 'var(--blue-bg)' }}>
                              + Tahsilat
                            </button>
                            <button className="btn btn-sm btn-danger" onClick={() => handleDelete(c)}>✕</button>
                          </div>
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

      {detailModal && (
        <CustomerDetailModal customer={detailModal} onClose={() => setDetailModal(null)} onSaved={load} />
      )}
      {colModal && (
        <CollectionModal customer={colModal} onClose={() => setColModal(null)} onSaved={load} />
      )}
    </>
  )
}
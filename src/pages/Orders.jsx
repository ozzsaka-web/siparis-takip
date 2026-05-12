import { useState, useEffect, useCallback } from 'react'
import { getActiveOrders, createOrder, createOrderItem } from '../services/orders'
import { getOrCreateCustomer, getCustomers } from '../services/customers'
import { genOrderCode, fmtDate } from '../utils/format'
import { toast } from '../App'
import OrderCard from '../components/OrderCard'
import Modal from '../components/Modal'

const today = () => new Date().toISOString().split('T')[0]

function groupByMonth(orders) {
  const groups = {}
  orders.forEach(o => {
    const date = new Date(o.created_at)
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
    const label = date.toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' })
    if (!groups[key]) groups[key] = { key, label, orders: [] }
    groups[key].orders.push(o)
  })
  return Object.values(groups).sort((a, b) => b.key.localeCompare(a.key))
}

function NewOrderModal({ onClose, onSaved }) {
  const [code, setCode] = useState(genOrderCode())
  const [customerName, setCustomerName] = useState('')
  const [orderDate, setOrderDate] = useState(today())
  const [items, setItems] = useState([{ product_code: '', color: '', quantity_m: '', sale_price: '', currency: 'EUR' }])
  const [suggestions, setSuggestions] = useState([])
  const [allCustomers, setAllCustomers] = useState([])
  const [saving, setSaving] = useState(false)

  useEffect(() => { getCustomers().then(setAllCustomers).catch(() => {}) }, [])

  function handleCustomerInput(val) {
    const upper = val.toUpperCase()
    setCustomerName(upper)
    if (upper.length < 1) { setSuggestions([]); return }
    setSuggestions(allCustomers.filter(c => c.name.toUpperCase().includes(upper)).slice(0, 5))
  }

  function addItem() {
    setItems(p => [...p, { product_code: '', color: '', quantity_m: '', sale_price: '', currency: 'EUR' }])
  }

  function updateItem(i, field, val) {
    setItems(p => p.map((it, j) => j === i ? { ...it, [field]: field === 'product_code' || field === 'color' ? val.toUpperCase() : val } : it))
  }

  function removeItem(i) { setItems(p => p.filter((_, j) => j !== i)) }

  async function handleSave() {
    if (!code.trim()) { toast('Sipariş kodu gerekli', 'error'); return }
    if (!customerName.trim()) { toast('Müşteri adı gerekli', 'error'); return }
    setSaving(true)
    try {
      const customer = await getOrCreateCustomer(customerName)
      const order = await createOrder({ order_code: code.trim().toUpperCase(), customer_id: customer.id, order_date: orderDate })
      for (const it of items) {
        if (!it.product_code) continue
        await createOrderItem({ order_id: order.id, product_code: it.product_code, color: it.color, quantity_m: Number(it.quantity_m) || 0, sale_price: Number(it.sale_price) || 0, currency: it.currency, exchange_rate: 1 })
      }
      toast('Sipariş oluşturuldu', 'success')
      onSaved(); onClose()
    } catch (e) { toast('Hata: ' + e.message, 'error') }
    setSaving(false)
  }

  return (
    <Modal title="Yeni Sipariş" onClose={onClose} width={760}
      footer={<><button className="btn" onClick={onClose}>İptal</button><button className="btn btn-primary" onClick={handleSave} disabled={saving}>{saving ? 'Kaydediliyor…' : 'Oluştur'}</button></>}>
      <div className="form-grid form-grid-3" style={{ marginBottom: 16 }}>
        <div className="form-group">
          <label className="form-label">Sipariş Kodu</label>
          <input className="input mono" value={code} onChange={e => setCode(e.target.value.toUpperCase())} />
        </div>
        <div className="form-group" style={{ position: 'relative' }}>
          <label className="form-label">Müşteri</label>
          <input className="input" value={customerName} onChange={e => handleCustomerInput(e.target.value)}
            onBlur={() => setTimeout(() => setSuggestions([]), 150)} placeholder="Müşteri adı yaz…" autoComplete="off" />
          {suggestions.length > 0 && (
            <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 7, zIndex: 100, boxShadow: '0 4px 12px rgba(0,0,0,.1)' }}>
              {suggestions.map(c => (
                <div key={c.id} onMouseDown={() => { setCustomerName(c.name); setSuggestions([]) }}
                  style={{ padding: '8px 12px', cursor: 'pointer', fontSize: 13, fontWeight: 600, borderBottom: '1px solid var(--border)' }}
                  onMouseOver={e => e.currentTarget.style.background = 'var(--surface2)'}
                  onMouseOut={e => e.currentTarget.style.background = ''}>{c.name}</div>
              ))}
            </div>
          )}
        </div>
        <div className="form-group">
          <label className="form-label">Sipariş Tarihi</label>
          <input className="input" type="date" value={orderDate} onChange={e => setOrderDate(e.target.value)} />
        </div>
      </div>

      <label className="form-label" style={{ display: 'block', marginBottom: 8 }}>Kalemler</label>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>{['Ürün Kodu', 'Renk / Kod', 'Miktar (m)', 'Fiyat', 'Döviz', ''].map(h => (
              <th key={h} style={{ padding: '7px 8px', textAlign: 'left', fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.4px', background: 'var(--surface2)', borderBottom: '1px solid var(--border)' }}>{h}</th>
            ))}</tr>
          </thead>
          <tbody>
            {items.map((it, i) => (
              <tr key={i}>
                <td style={{ padding: '5px 4px' }}><input className="input input-sm" value={it.product_code} onChange={e => updateItem(i, 'product_code', e.target.value)} placeholder="PU-7821" style={{ minWidth: 100 }} /></td>
                <td style={{ padding: '5px 4px' }}><input className="input input-sm" value={it.color} onChange={e => updateItem(i, 'color', e.target.value)} placeholder="LACİVERT" style={{ minWidth: 90 }} /></td>
                <td style={{ padding: '5px 4px' }}><input className="input input-sm" type="number" value={it.quantity_m} onChange={e => updateItem(i, 'quantity_m', e.target.value)} placeholder="0" style={{ minWidth: 80, textAlign: 'right' }} /></td>
                <td style={{ padding: '5px 4px' }}><input className="input input-sm" type="number" value={it.sale_price} onChange={e => updateItem(i, 'sale_price', e.target.value)} placeholder="0.00" style={{ minWidth: 80, textAlign: 'right' }} /></td>
                <td style={{ padding: '5px 4px' }}><select className="input input-sm" value={it.currency} onChange={e => updateItem(i, 'currency', e.target.value)} style={{ minWidth: 70 }}><option>EUR</option><option>USD</option><option>TL</option></select></td>
                <td style={{ padding: '5px 4px' }}><button onClick={() => removeItem(i)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', fontSize: 16, padding: '2px 6px', borderRadius: 4 }}>×</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button className="btn btn-sm" style={{ marginTop: 8 }} onClick={addItem}>+ Satır Ekle</button>
    </Modal>
  )
}

function MonthGroup({ group, onRefresh }) {
  const [open, setOpen] = useState(group.isCurrent)

  return (
    <div style={{ marginBottom: 8 }}>
      <div onClick={() => setOpen(o => !o)} style={{
        display: 'flex', alignItems: 'center', gap: 10,
        padding: '10px 16px', background: 'var(--navy)',
        borderRadius: open ? '10px 10px 0 0' : 10,
        cursor: 'pointer'
      }}>
        <span style={{ fontSize: 16 }}>📁</span>
        <span style={{ fontSize: 13, fontWeight: 700, color: '#fff', flex: 1, textTransform: 'capitalize' }}>{group.label}</span>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', fontSize: 11, color: 'rgba(255,255,255,.5)' }}>
          <span>{group.orders.length} sipariş</span>
        </div>
        <span style={{ fontSize: 11, color: 'rgba(255,255,255,.5)', transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .18s', display: 'inline-block' }}>▼</span>
      </div>
      {open && (
        <div style={{ border: '1px solid var(--border)', borderTop: 'none', borderRadius: '0 0 10px 10px', overflow: 'hidden' }}>
          {group.orders.map(order => (
            <OrderCard key={order.id} order={order} onRefresh={onRefresh} />
          ))}
        </div>
      )}
    </div>
  )
}

export default function Orders() {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [showNew, setShowNew] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try { const data = await getActiveOrders(); setOrders(data) }
    catch (e) { toast(e.message, 'error') }
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const filtered = orders.filter(o =>
    !search || o.order_code.toLowerCase().includes(search.toLowerCase()) ||
    (o.customers?.name || '').toLowerCase().includes(search.toLowerCase())
  )

  const currentMonth = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`
  const groups = groupByMonth(filtered).map(g => ({ ...g, isCurrent: g.key === currentMonth }))

  return (
    <>
      <div className="topbar">
        <div>
          <div className="topbar-title">Siparişler</div>
          <div className="topbar-sub">{orders.length} aktif sipariş</div>
        </div>
        <button className="btn btn-primary" onClick={() => setShowNew(true)}>+ Yeni Sipariş</button>
      </div>
      <div className="page-content">
        <div className="toolbar">
          <div className="search-box">
            <svg width="13" height="13" viewBox="0 0 14 14" fill="none" stroke="var(--text3)" strokeWidth="2"><circle cx="6" cy="6" r="4"/><line x1="9.5" y1="9.5" x2="13" y2="13"/></svg>
            <input placeholder="Sipariş kodu veya müşteri…" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
        </div>
        {loading ? (
          <div style={{ textAlign: 'center', padding: 40, color: 'var(--text3)' }}>Yükleniyor…</div>
        ) : groups.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 40, color: 'var(--text3)' }}>Henüz sipariş yok</div>
        ) : (
          groups.map(group => <MonthGroup key={group.key} group={group} onRefresh={load} />)
        )}
      </div>
      {showNew && <NewOrderModal onClose={() => setShowNew(false)} onSaved={load} />}
    </>
  )
}
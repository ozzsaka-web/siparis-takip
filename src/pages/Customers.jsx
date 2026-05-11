import { useState, useEffect, useCallback } from 'react'
import { getCustomersWithBalance, addCollection, deleteCustomer } from '../services/customers'
import { fmtNum } from '../utils/format'
import { toast } from '../App'
import Modal from '../components/Modal'

const today = () => new Date().toISOString().split('T')[0]

export default function Customers() {
  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(true)
  const [colModal, setColModal] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await getCustomersWithBalance()
      setCustomers(data)
    } catch (e) { toast(e.message, 'error') }
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  async function handleDelete(c) {
    if (!confirm(`"${c.name}" cariyi silmek istiyor musunuz?`)) return
    try {
      await deleteCustomer(c.id)
      toast('Silindi', 'success')
      load()
    } catch (e) { toast(e.message, 'error') }
  }

  function calcBalance(c) {
    let salesTL = 0, collectedTL = 0
    let salesEUR = 0, salesUSD = 0, salesTLraw = 0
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
    ;(c.collections || []).forEach(col => {
      collectedTL += Number(col.amount) * Number(col.exchange_rate)
    })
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
                        <td style={{ fontWeight: 700 }}>{c.name}</td>
                        <td className="mono">{salesStr}</td>
                        <td className="mono">₺{fmtNum(salesTL)}</td>
                        <td className="mono">₺{fmtNum(collectedTL)}</td>
                        <td className={`mono ${balance > 0 ? 'c-red' : balance < 0 ? 'c-green' : 'c-muted'}`}
                          style={{ fontWeight: 800 }}>
                          ₺{fmtNum(balance)}
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button className="btn btn-sm"
                              onClick={() => setColModal(c)}
                              style={{ color: 'var(--blue)', borderColor: 'var(--blue)', background: 'var(--blue-bg)' }}>
                              + Tahsilat
                            </button>
                            <button className="btn btn-sm btn-danger"
                              onClick={() => handleDelete(c)}>✕</button>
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

      {colModal && (
        <CollectionModal
          customer={colModal}
          onClose={() => setColModal(null)}
          onSaved={load}
        />
      )}
    </>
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
      await addCollection({
        customer_id: customer.id,
        amount: Number(amount),
        currency,
        exchange_rate: Number(rate) || 1,
        collection_date: date,
        notes,
      })
      toast('Tahsilat kaydedildi', 'success')
      onSaved()
      onClose()
    } catch (e) { toast(e.message, 'error') }
    setSaving(false)
  }

  return (
    <Modal
      title="Tahsilat Gir"
      subtitle={customer.name}
      onClose={onClose}
      width={420}
      footer={
        <>
          <button className="btn" onClick={onClose}>İptal</button>
          <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Kaydediliyor…' : 'Kaydet'}
          </button>
        </>
      }
    >
      <div className="form-grid" style={{ gap: 12 }}>
        <div className="form-grid form-grid-3">
          <div className="form-group">
            <label className="form-label">Tutar</label>
            <input className="input" type="number" value={amount}
              onChange={e => setAmount(e.target.value)} placeholder="0.00" />
          </div>
          <div className="form-group">
            <label className="form-label">Döviz</label>
            <select className="input" value={currency} onChange={e => setCurrency(e.target.value)}>
              <option>EUR</option><option>USD</option><option>TL</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Kur</label>
            <input className="input" type="number" value={rate}
              onChange={e => setRate(e.target.value)} />
          </div>
        </div>
        <div className="form-group">
          <label className="form-label">Tarih</label>
          <input className="input" type="date" value={date}
            onChange={e => setDate(e.target.value)} />
        </div>
        <div className="form-group">
          <label className="form-label">Not</label>
          <input className="input" value={notes}
            onChange={e => setNotes(e.target.value)} placeholder="İsteğe bağlı" />
        </div>
      </div>
    </Modal>
  )
}
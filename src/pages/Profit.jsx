import { useState, useEffect, useCallback } from 'react'
import { sb } from '../lib/supabase'
import { fmtNum } from '../utils/format'
import { toast } from '../App'
import Modal from '../components/Modal'

const today = () => new Date().toISOString().split('T')[0]

export default function Profit() {
  const [orders, setOrders] = useState([])
  const [expenses, setExpenses] = useState([])
  const [withdrawals, setWithdrawals] = useState([])
  const [loading, setLoading] = useState(true)
  const [showExpense, setShowExpense] = useState(false)
  const [showWithdrawal, setShowWithdrawal] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [ordersRes, expRes, wdRes] = await Promise.all([
        sb.from('orders').select('*, customers(name), order_items(*, productions(*), shipments(*))').order('created_at', { ascending: false }),
        sb.from('profit_expenses').select('*').order('expense_date', { ascending: false }),
        sb.from('profit_withdrawals').select('*').order('withdrawal_date', { ascending: false }),
      ])
      if (ordersRes.error) throw ordersRes.error
      setOrders(ordersRes.data || [])
      setExpenses(expRes.data || [])
      setWithdrawals(wdRes.data || [])
    } catch (e) { toast(e.message, 'error') }
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  // TL bazlı kar hesabı
  let myShareTL = 0
  const profitRows = orders.map(o => {
    const items = o.order_items || []
    let revTL = 0, costTL = 0
    items.forEach(it => {
      ;(it.shipments || []).forEach(s => {
        revTL += Number(s.quantity_m) * Number(s.sale_price) * Number(s.exchange_rate)
      })
      ;(it.productions || []).forEach(p => {
        costTL += Number(p.quantity_m) * Number(p.unit_cost) * Number(p.exchange_rate)
      })
    })
    const gross = revTL - costTL
    const share = gross / 2
    myShareTL += share
    if (revTL === 0 && costTL === 0) return null
    return { o, revTL, costTL, gross, share }
  }).filter(Boolean)

  const totalExpTL = expenses.reduce((s, e) => s + Number(e.amount) * Number(e.exchange_rate), 0)
  const totalWdTL  = withdrawals.reduce((s, w) => s + Number(w.amount) * Number(w.exchange_rate), 0)
  const balanceTL  = myShareTL - totalExpTL - totalWdTL

  async function deleteExpense(id) {
    if (!confirm('Bu gideri silmek istiyor musunuz?')) return
    await sb.from('profit_expenses').delete().eq('id', id)
    toast('Silindi', 'success')
    load()
  }

  async function deleteWithdrawal(id) {
    if (!confirm('Bu kaydı silmek istiyor musunuz?')) return
    await sb.from('profit_withdrawals').delete().eq('id', id)
    toast('Silindi', 'success')
    load()
  }

  return (
    <>
      <div className="topbar">
        <div>
          <div className="topbar-title">Kar Payı</div>
          <div className="topbar-sub">TL bazlı hesaplama</div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn" onClick={() => setShowExpense(true)}>+ Gider Gir</button>
          <button className="btn btn-primary" onClick={() => setShowWithdrawal(true)}>+ Pay Al</button>
        </div>
      </div>

      <div className="page-content">
        {loading ? (
          <div style={{ textAlign: 'center', padding: 40, color: 'var(--text3)' }}>Yükleniyor…</div>
        ) : (
          <>
            {/* Özet */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 12, marginBottom: 20 }}>
              {[
                { label: 'Toplam Payım', val: `₺${fmtNum(myShareTL)}`, color: 'var(--green)' },
                { label: 'Toplam Gider', val: `₺${fmtNum(totalExpTL)}`, color: 'var(--amber)' },
                { label: 'Alınan Pay', val: `₺${fmtNum(totalWdTL)}`, color: 'var(--amber)' },
                { label: 'Net Bakiyem', val: `₺${fmtNum(balanceTL)}`, color: balanceTL >= 0 ? 'var(--green)' : 'var(--red)' },
              ].map(s => (
                <div key={s.label} className="card" style={{ padding: '14px 16px' }}>
                  <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.4px', marginBottom: 6 }}>{s.label}</div>
                  <div className="mono" style={{ fontSize: 20, fontWeight: 800, color: s.color }}>{s.val}</div>
                </div>
              ))}
            </div>

            {/* Sipariş bazlı */}
            <div className="card" style={{ marginBottom: 16 }}>
              <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', fontWeight: 700 }}>Sipariş Bazlı Kar</div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Sipariş</th><th>Müşteri</th><th>Durum</th>
                      <th>Satış (TL)</th><th>Maliyet (TL)</th>
                      <th>Brüt Kar</th><th>Payım</th>
                    </tr>
                  </thead>
                  <tbody>
                    {profitRows.length === 0 ? (
                      <tr><td colSpan={7} style={{ textAlign: 'center', padding: 20, color: 'var(--text3)' }}>Henüz sevk yapılmamış</td></tr>
                    ) : profitRows.map(({ o, revTL, costTL, gross, share }) => (
                      <tr key={o.id}>
                        <td className="mono">{o.order_code}</td>
                        <td className="c-muted">{o.customers?.name || '—'}</td>
                        <td><span className={`pill ${o.status === 'active' ? 'pill-amber' : 'pill-green'}`}>{o.status === 'active' ? 'Açık' : 'Kapalı'}</span></td>
                        <td className="mono">₺{fmtNum(revTL)}</td>
                        <td className="mono">₺{fmtNum(costTL)}</td>
                        <td className={`mono ${gross >= 0 ? 'c-green' : 'c-red'}`}>₺{fmtNum(gross)}</td>
                        <td className={`mono ${share >= 0 ? 'c-green' : 'c-red'}`} style={{ fontWeight: 800 }}>₺{fmtNum(share)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Giderler ve Alınan Paylar */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              <div className="card">
                <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', fontWeight: 700 }}>Ortak Giderler</div>
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>Tarih</th><th>Açıklama</th><th>Tutar (TL)</th><th></th></tr></thead>
                    <tbody>
                      {expenses.length === 0 ? (
                        <tr><td colSpan={4} style={{ textAlign: 'center', padding: 16, color: 'var(--text3)' }}>Kayıt yok</td></tr>
                      ) : expenses.map(e => (
                        <tr key={e.id}>
                          <td className="c-muted">{e.expense_date}</td>
                          <td>{e.description}</td>
                          <td className="mono c-red">₺{fmtNum(Number(e.amount) * Number(e.exchange_rate))}</td>
                          <td><button className="btn btn-sm btn-danger" onClick={() => deleteExpense(e.id)}>✕</button></td>
                        </tr>
                      ))}
                      {expenses.length > 0 && (
                        <tr><td colSpan={2} style={{ fontWeight: 700, padding: '8px 12px' }}>Toplam</td>
                          <td className="mono c-red" style={{ fontWeight: 800 }}>₺{fmtNum(totalExpTL)}</td><td /></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="card">
                <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', fontWeight: 700 }}>Alınan Paylar</div>
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>Tarih</th><th>Not</th><th>Tutar (TL)</th><th></th></tr></thead>
                    <tbody>
                      {withdrawals.length === 0 ? (
                        <tr><td colSpan={4} style={{ textAlign: 'center', padding: 16, color: 'var(--text3)' }}>Kayıt yok</td></tr>
                      ) : withdrawals.map(w => (
                        <tr key={w.id}>
                          <td className="c-muted">{w.withdrawal_date}</td>
                          <td>{w.notes || '—'}</td>
                          <td className="mono c-red">₺{fmtNum(Number(w.amount) * Number(w.exchange_rate))}</td>
                          <td><button className="btn btn-sm btn-danger" onClick={() => deleteWithdrawal(w.id)}>✕</button></td>
                        </tr>
                      ))}
                      {withdrawals.length > 0 && (
                        <tr><td colSpan={2} style={{ fontWeight: 700, padding: '8px 12px' }}>Toplam</td>
                          <td className="mono c-red" style={{ fontWeight: 800 }}>₺{fmtNum(totalWdTL)}</td><td /></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {showExpense && <ExpenseModal onClose={() => setShowExpense(false)} onSaved={load} />}
      {showWithdrawal && <WithdrawalModal onClose={() => setShowWithdrawal(false)} onSaved={load} />}
    </>
  )
}

function ExpenseModal({ onClose, onSaved }) {
  const [desc, setDesc] = useState('')
  const [amount, setAmount] = useState('')
  const [currency, setCurrency] = useState('TL')
  const [rate, setRate] = useState('1')
  const [date, setDate] = useState(today())
  const [saving, setSaving] = useState(false)

  async function handleSave() {
    if (!desc) { toast('Açıklama gerekli', 'error'); return }
    if (!amount) { toast('Tutar gerekli', 'error'); return }
    setSaving(true)
    try {
      await sb.from('profit_expenses').insert({ description: desc, amount: Number(amount), currency, exchange_rate: Number(rate) || 1, expense_date: date })
      toast('Gider kaydedildi', 'success')
      onSaved(); onClose()
    } catch (e) { toast(e.message, 'error') }
    setSaving(false)
  }

  return (
    <Modal title="Gider Gir" onClose={onClose} width={420}
      footer={<><button className="btn" onClick={onClose}>İptal</button><button className="btn btn-primary" onClick={handleSave} disabled={saving}>Kaydet</button></>}>
      <div className="form-grid" style={{ gap: 12 }}>
        <div className="form-group"><label className="form-label">Açıklama</label>
          <input className="input" value={desc} onChange={e => setDesc(e.target.value)} placeholder="Kira, fatura…" /></div>
        <div className="form-grid form-grid-3">
          <div className="form-group"><label className="form-label">Tutar</label>
            <input className="input" type="number" value={amount} onChange={e => setAmount(e.target.value)} /></div>
          <div className="form-group"><label className="form-label">Döviz</label>
            <select className="input" value={currency} onChange={e => setCurrency(e.target.value)}><option>TL</option><option>EUR</option><option>USD</option></select></div>
          <div className="form-group"><label className="form-label">Kur</label>
            <input className="input" type="number" value={rate} onChange={e => setRate(e.target.value)} /></div>
        </div>
        <div className="form-group"><label className="form-label">Tarih</label>
          <input className="input" type="date" value={date} onChange={e => setDate(e.target.value)} /></div>
      </div>
    </Modal>
  )
}

function WithdrawalModal({ onClose, onSaved }) {
  const [amount, setAmount] = useState('')
  const [currency, setCurrency] = useState('TL')
  const [rate, setRate] = useState('1')
  const [date, setDate] = useState(today())
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleSave() {
    if (!amount) { toast('Tutar gerekli', 'error'); return }
    setSaving(true)
    try {
      await sb.from('profit_withdrawals').insert({ amount: Number(amount), currency, exchange_rate: Number(rate) || 1, withdrawal_date: date, notes })
      toast('Pay alımı kaydedildi', 'success')
      onSaved(); onClose()
    } catch (e) { toast(e.message, 'error') }
    setSaving(false)
  }

  return (
    <Modal title="Pay Al" onClose={onClose} width={420}
      footer={<><button className="btn" onClick={onClose}>İptal</button><button className="btn btn-primary" onClick={handleSave} disabled={saving}>Kaydet</button></>}>
      <div className="form-grid" style={{ gap: 12 }}>
        <div className="form-grid form-grid-3">
          <div className="form-group"><label className="form-label">Tutar</label>
            <input className="input" type="number" value={amount} onChange={e => setAmount(e.target.value)} /></div>
          <div className="form-group"><label className="form-label">Döviz</label>
            <select className="input" value={currency} onChange={e => setCurrency(e.target.value)}><option>TL</option><option>EUR</option><option>USD</option></select></div>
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
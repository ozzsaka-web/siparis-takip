import { useState, useEffect, useCallback } from 'react'
import { sb } from '../lib/supabase'
import { fmtNum } from '../utils/format'
import { orderProfit, PROFIT_SHARE_RATE } from '../utils/calc'
import { toast } from '../App'
import Modal from '../components/Modal'

const today = () => new Date().toISOString().split('T')[0]

function printKarRaporu(orders, expenses, withdrawals) {
  const profitRows = orders.map(o => {
    const { revTL, costTL, gross, share } = orderProfit(o)
    if (revTL === 0 && costTL === 0) return null
    return { o, revTL, costTL, gross, share }
  }).filter(Boolean)

  const totalShare = profitRows.reduce((s, r) => s + r.share, 0)
  const totalExpTL = expenses.reduce((s, e) => s + Number(e.amount) * Number(e.exchange_rate), 0)
  const totalWdTL = withdrawals.reduce((s, w) => s + Number(w.amount) * Number(w.exchange_rate), 0)
  const balance = totalShare - totalExpTL - totalWdTL
  const tarih = new Date().toLocaleDateString('tr-TR')

  const sipRows = profitRows.map((r, i) => `<tr>
    <td>${r.o.order_code}</td>
    <td>${r.o.customers?.name || '—'}</td>
    <td class="tr">${fmtNum(r.revTL)}</td>
    <td class="tr">${fmtNum(r.costTL)}</td>
    <td class="tr">${fmtNum(r.gross)}</td>
    <td class="tr">${fmtNum(r.share)}</td>
  </tr>`).join('')

  const expRows = expenses.map(e => `<tr>
    <td>${e.description}</td>
    <td>${e.expense_date}</td>
    <td class="tr">${fmtNum(Number(e.amount) * Number(e.exchange_rate))}</td>
  </tr>`).join('')

  const wdRows = withdrawals.map(w => `<tr>
    <td>${w.notes || '—'}</td>
    <td>${w.withdrawal_date}</td>
    <td class="tr">${fmtNum(Number(w.amount) * Number(w.exchange_rate))}</td>
  </tr>`).join('')

  const win = window.open('', '_blank', 'width=900,height=700')
  win.document.write(`<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8">
  <title>Kar Payı Formu</title>
  <style>
    * { box-sizing:border-box; margin:0; padding:0; }
    body { font-family:'Courier New',monospace; font-size:9.5pt; color:#000; background:#fff; }
    .a4 { width:210mm; min-height:297mm; padding:15mm 15mm 20mm 20mm; position:relative; margin:0 auto; }
    .header { text-align:center; margin-bottom:2mm; }
    .firma { font-size:15pt; font-weight:bold; letter-spacing:2px; }
    .subtitle { font-size:9pt; }
    hr.single { border:none; border-top:1px solid #000; margin:2mm 0; }
    hr.double { border:none; border-top:3px double #000; margin:2mm 0; }
    .title { font-size:12pt; font-weight:bold; text-align:center; margin:2mm 0; letter-spacing:3px; text-decoration:underline; }
    .info td { padding:0.3mm 0; font-size:9.5pt; line-height:1.4; }
    .info td:first-child { width:40mm; font-weight:bold; }
    .section-title { font-size:9.5pt; font-weight:bold; text-decoration:underline; margin:3mm 0 1mm; }
    table.t { width:100%; border-collapse:collapse; margin:1mm 0; font-size:9pt; }
    table.t th { border-top:1px solid #000; border-bottom:1px solid #000; padding:0.5mm 1.5mm; font-weight:bold; white-space:nowrap; }
    table.t td { padding:0.3mm 1.5mm; white-space:nowrap; line-height:1.3; }
    table.t .total td { border-top:1px solid #000; font-weight:bold; padding-top:1mm; }
    table.t .last td { border-bottom:1px solid #000; }
    .tr { text-align:right; }
    .garib { border:2px solid #000; padding:3mm 5mm; margin-top:5mm; display:flex; justify-content:space-between; align-items:center; }
    .garib-label { font-size:13pt; font-weight:bold; letter-spacing:1px; }
    .garib-val { font-size:15pt; font-weight:bold; letter-spacing:2px; }
    .footer { position:absolute; bottom:12mm; left:20mm; right:15mm; display:flex; justify-content:space-between; align-items:flex-end; }
    .imza { text-align:center; }
    .imza-line { border-top:1px solid #000; width:50mm; margin:0 auto 1mm; }
    .imza-name { font-size:9.5pt; font-weight:bold; }
    @media print { body{margin:0} .no-print{display:none} }
  </style></head><body>
  <div class="no-print" style="padding:10px;font-family:Arial">
    <button onclick="window.print()" style="padding:8px 16px;cursor:pointer">🖨 Yazdır</button>
  </div>
  <div class="a4">
    <div class="header">
      <div class="firma">DERİSAN TİCARET</div>
      <div class="subtitle">Suni Deri ve Hammaddeleri</div>
    </div>
    <hr class="double">
    <div class="title">K A R &nbsp; P A Y I &nbsp; F O R M U</div>
    <hr class="single">
    <table class="info" style="margin-bottom:3mm">
      <tr><td>Tarih</td><td>: ${tarih}</td></tr>
      <tr><td>Hazırlayan</td><td>: Özdemir SAKA</td></tr>
    </table>
    <hr class="single">

    <div class="section-title">SİPARİŞ BAZLI KAR</div>
    <table class="t">
      <thead><tr>
        <th style="width:28mm">Sipariş No</th>
        <th>Müşteri</th>
        <th style="width:28mm" class="tr">Satış (TL)</th>
        <th style="width:28mm" class="tr">Maliyet (TL)</th>
        <th style="width:26mm" class="tr">Brüt Kar</th>
        <th style="width:26mm" class="tr">Payım (%${Math.round(PROFIT_SHARE_RATE * 100)})</th>
      </tr></thead>
      <tbody>
        ${sipRows}
        <tr class="total">
          <td colspan="2">TOPLAM</td>
          <td class="tr">${fmtNum(profitRows.reduce((s,r)=>s+r.revTL,0))}</td>
          <td class="tr">${fmtNum(profitRows.reduce((s,r)=>s+r.costTL,0))}</td>
          <td class="tr">${fmtNum(profitRows.reduce((s,r)=>s+r.gross,0))}</td>
          <td class="tr">${fmtNum(totalShare)}</td>
        </tr>
      </tbody>
    </table>
    <hr class="single">

    <div class="section-title">ORTAK GİDERLER</div>
    <table class="t">
      <thead><tr>
        <th>Açıklama</th>
        <th style="width:28mm">Tarih</th>
        <th style="width:32mm" class="tr">Tutar (TL)</th>
      </tr></thead>
      <tbody>
        ${expRows || '<tr><td colspan="3" style="text-align:center">Kayıt yok</td></tr>'}
        <tr class="total">
          <td colspan="2">TOPLAM GİDER</td>
          <td class="tr">${fmtNum(totalExpTL)}</td>
        </tr>
      </tbody>
    </table>
    <hr class="single">

    <div class="section-title">ALINAN PAYLAR</div>
    <table class="t">
      <thead><tr>
        <th>Not</th>
        <th style="width:28mm">Tarih</th>
        <th style="width:32mm" class="tr">Tutar (TL)</th>
      </tr></thead>
      <tbody>
        ${wdRows || '<tr><td colspan="3" style="text-align:center">Kayıt yok</td></tr>'}
        <tr class="total">
          <td colspan="2">TOPLAM ALINAN</td>
          <td class="tr">${fmtNum(totalWdTL)}</td>
        </tr>
      </tbody>
    </table>
    <hr class="single">

    <div class="garib">
      <span class="garib-label">BÖLÜNMÜŞ PAY =</span>
      <span class="garib-val">${fmtNum(balance)} TL</span>
    </div>

    <div class="footer">
      <div style="font-size:8.5pt">Payım (${fmtNum(totalShare)}) − Gider (${fmtNum(totalExpTL)}) − Alınan (${fmtNum(totalWdTL)}) = ${fmtNum(balance)} TL</div>
      <div class="imza">
        <div class="imza-line"></div>
        <div class="imza-name">Özdemir SAKA</div>
      </div>
    </div>
  </div>
  </body></html>`)
  win.document.close()
}

export default function Profit() {
  const [orders, setOrders] = useState([])
  const [expenses, setExpenses] = useState([])
  const [withdrawals, setWithdrawals] = useState([])
  const [loading, setLoading] = useState(true)
  const [showExpense, setShowExpense] = useState(false)
  const [showWithdrawal, setShowWithdrawal] = useState(false)
  const [showOrders, setShowOrders] = useState(false)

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

  let myShareTL = 0
  const profitRows = orders.map(o => {
    const { revTL, costTL, gross, share } = orderProfit(o)
    myShareTL += share
    if (revTL === 0 && costTL === 0) return null
    return { o, revTL, costTL, gross, share }
  }).filter(Boolean)

  const totalExpTL = expenses.reduce((s, e) => s + Number(e.amount) * Number(e.exchange_rate), 0)
  const totalWdTL = withdrawals.reduce((s, w) => s + Number(w.amount) * Number(w.exchange_rate), 0)
  const balanceTL = myShareTL - totalExpTL - totalWdTL

  async function deleteExpense(id) {
    if (!confirm('Bu gideri silmek istiyor musunuz?')) return
    await sb.from('profit_expenses').delete().eq('id', id)
    toast('Silindi', 'success'); load()
  }

  async function deleteWithdrawal(id) {
    if (!confirm('Bu kaydı silmek istiyor musunuz?')) return
    await sb.from('profit_withdrawals').delete().eq('id', id)
    toast('Silindi', 'success'); load()
  }

  return (
    <>
      <div className="topbar">
        <div>
          <div className="topbar-title">Kar Payı</div>
          <div className="topbar-sub">TL bazlı hesaplama</div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn" onClick={() => printKarRaporu(orders, expenses, withdrawals)}>🖨 Rapor Al</button>
          <button className="btn" onClick={() => setShowExpense(true)}>+ Gider Gir</button>
          <button className="btn btn-primary" onClick={() => setShowWithdrawal(true)}>+ Pay Al</button>
        </div>
      </div>

      <div className="page-content">
        {loading ? (
          <div style={{ textAlign: 'center', padding: 40, color: 'var(--text3)' }}>Yükleniyor…</div>
        ) : (
          <>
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

            <div className="card" style={{ marginBottom: 16 }}>
              <div onClick={() => setShowOrders(o => !o)} style={{
                padding: '12px 16px', fontWeight: 700, cursor: 'pointer',
                display: 'flex', alignItems: 'center', gap: 10,
                borderBottom: showOrders ? '1px solid var(--border)' : 'none'
              }}>
                <span>Sipariş Bazlı Kar</span>
                <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text3)' }}>{profitRows.length} sipariş</span>
                <span style={{
                  marginLeft: 'auto', fontSize: 11, color: 'var(--text3)',
                  transform: showOrders ? 'rotate(180deg)' : 'none',
                  transition: 'transform .18s', display: 'inline-block'
                }}>▼</span>
              </div>
              {showOrders && <div className="table-wrap">
                <table>
                  <thead><tr><th>Sipariş</th><th>Müşteri</th><th>Durum</th><th>Satış (TL)</th><th>Maliyet (TL)</th><th>Brüt Kar</th><th>Payım</th></tr></thead>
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
              </div>}
            </div>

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
      toast('Gider kaydedildi', 'success'); onSaved(); onClose()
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
      toast('Pay alımı kaydedildi', 'success'); onSaved(); onClose()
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
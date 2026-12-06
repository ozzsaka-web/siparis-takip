import { useState, useEffect, useCallback } from 'react'
import { sb } from '../lib/supabase'
import * as XLSX from 'xlsx'
import { fmtNum, fmtCur, fmtDate } from '../utils/format'
import Modal from '../components/Modal'
import { effectiveSale, effectiveCost, orderedM, producedM, shippedM, orderProfit } from '../utils/calc'
import { exportProductionExcel } from '../utils/exportExcel'
import { toast } from '../App'

function PriceCell({ eff }) {
  if (!eff.hasData) return <span className="c-muted">—</span>
  const isOrderPrice = eff.source === 'siparis'
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
      <span className="mono" style={{ color: isOrderPrice ? 'var(--text3)' : 'var(--text)' }}>
        {fmtCur(eff.price, eff.currency)}
      </span>
      {isOrderPrice && (
        <span style={{ fontSize: 9, color: 'var(--text3)', fontWeight: 700 }} title="Henüz sevk yok — sipariş fiyatı gösteriliyor">
          SİP
        </span>
      )}
      {eff.mixed && (
        <span style={{ fontSize: 9, color: 'var(--amber)', fontWeight: 700 }} title="Sevkler farklı fiyatlardan — ağırlıklı ortalama">
          ORT
        </span>
      )}
    </span>
  )
}

const ymd = d =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

function periodPreset(kind) {
  const n = new Date()
  const y = n.getFullYear(), m = n.getMonth()
  if (kind === 'month')     return { from: ymd(new Date(y, m, 1)),     to: ymd(new Date(y, m + 1, 0)) }
  if (kind === 'lastmonth') return { from: ymd(new Date(y, m - 1, 1)), to: ymd(new Date(y, m, 0)) }
  if (kind === 'year')      return { from: ymd(new Date(y, 0, 1)),     to: ymd(new Date(y, 11, 31)) }
  return { from: '', to: '' }
}

function buildSummary(orders, from, to) {
  const rows = []
  orders.forEach(o => {
    const d = String(o.order_date || o.created_at || '').slice(0, 10)
    if (from && d < from) return
    if (to && d > to) return
    const items = o.order_items || []
    const { revTL, gross } = orderProfit(o)
    rows.push({
      id: o.id,
      customer: o.customers?.name || '—',
      code: o.order_code || '',
      date: d,
      ordered: items.reduce((s, it) => s + orderedM(it), 0),
      shipped: items.reduce((s, it) => s + shippedM(it), 0),
      revTL,
      profitTL: gross,
    })
  })
  rows.sort((a, b) => a.date.localeCompare(b.date) || a.code.localeCompare(b.code, 'tr'))
  const totals = rows.reduce((t, r) => ({
    ordered: t.ordered + r.ordered,
    shipped: t.shipped + r.shipped,
    revTL: t.revTL + r.revTL,
    profitTL: t.profitTL + r.profitTL,
  }), { ordered: 0, shipped: 0, revTL: 0, profitTL: 0 })
  return { rows, totals }
}

function SummaryModal({ orders, onClose }) {
  const init = periodPreset('month')
  const [kind, setKind] = useState('month')
  const [from, setFrom] = useState(init.from)
  const [to, setTo] = useState(init.to)

  const { rows, totals } = buildSummary(orders, from, to)

  function pick(k) {
    const p = periodPreset(k)
    setKind(k); setFrom(p.from); setTo(p.to)
  }

  function handleExcel() {
    if (rows.length === 0) { toast('Bu dönemde kayıt yok', 'error'); return }
    const head = ['Müşteri', 'Sipariş', 'Sipariş Tarihi', 'Sipariş Miktarı (m)', 'Sevk Miktarı (m)', 'Tutar (TL)', 'Kar (TL)']
    const body = rows.map(r => [
      r.customer, r.code, r.date.split('-').reverse().join('.'),
      r.ordered, r.shipped, r.revTL, r.profitTL,
    ])
    const foot = ['TOPLAM', '', '', totals.ordered, totals.shipped, totals.revTL, totals.profitTL]
    const ws = XLSX.utils.aoa_to_sheet([head, ...body, foot])
    ws['!cols'] = [{ wch: 28 }, { wch: 16 }, { wch: 14 }, { wch: 18 }, { wch: 16 }, { wch: 16 }, { wch: 16 }]
    const last = body.length + 1
    for (let r = 1; r <= last; r++) {
      ;[3, 4].forEach(c => { const cell = ws[XLSX.utils.encode_cell({ r, c })]; if (cell) cell.z = '#,##0' })
      ;[5, 6].forEach(c => { const cell = ws[XLSX.utils.encode_cell({ r, c })]; if (cell) cell.z = '#,##0.00' })
    }
    ws['!autofilter'] = { ref: `A1:G${body.length + 1}` }
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Özet Rapor')
    XLSX.writeFile(wb, `Ozet-Rapor_${from || 'baslangic'}_${to || 'bugun'}.xlsx`)
  }

  const chips = [['month', 'Bu ay'], ['lastmonth', 'Geçen ay'], ['year', 'Bu yıl'], ['all', 'Tümü']]
  const th = { padding: '8px 12px', fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.5px', background: 'var(--surface2)', borderBottom: '1px solid var(--border)', whiteSpace: 'nowrap' }

  return (
    <Modal title="Özet Rapor" subtitle={`${rows.length} sipariş`} onClose={onClose} width={920}
      footer={<>
        <button className="btn" onClick={onClose}>Kapat</button>
        <button className="btn btn-primary" onClick={handleExcel}>📊 Excel'e Aktar</button>
      </>}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
        {chips.map(([k, label]) => (
          <button key={k} className={`chip ${kind === k ? 'active' : ''}`} onClick={() => pick(k)}>{label}</button>
        ))}
        <span style={{ fontSize: 11, color: 'var(--text3)', marginLeft: 8 }}>Sipariş tarihi:</span>
        <input className="input input-sm" type="date" value={from} style={{ width: 140 }}
          onChange={e => { setFrom(e.target.value); setKind('custom') }} />
        <span style={{ color: 'var(--text3)' }}>–</span>
        <input className="input input-sm" type="date" value={to} style={{ width: 140 }}
          onChange={e => { setTo(e.target.value); setKind('custom') }} />
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th style={{ ...th, textAlign: 'left' }}>Müşteri</th>
              <th style={{ ...th, textAlign: 'left' }}>Sipariş</th>
              <th style={{ ...th, textAlign: 'left' }}>Sipariş Tarihi</th>
              <th style={{ ...th, textAlign: 'right' }}>Sipariş (m)</th>
              <th style={{ ...th, textAlign: 'right' }}>Sevk (m)</th>
              <th style={{ ...th, textAlign: 'right' }}>Tutar (TL)</th>
              <th style={{ ...th, textAlign: 'right' }}>Kar (TL)</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={7} style={{ textAlign: 'center', color: 'var(--text3)', padding: 24 }}>Bu dönemde sipariş yok</td></tr>
            )}
            {rows.map(r => (
              <tr key={r.id}>
                <td style={{ fontWeight: 600 }}>{r.customer}</td>
                <td className="mono">{r.code}</td>
                <td>{fmtDate(r.date)}</td>
                <td className="mono text-right">{fmtNum(r.ordered, 0)}</td>
                <td className="mono text-right">{fmtNum(r.shipped, 0)}</td>
                <td className="mono text-right">{fmtNum(r.revTL, 2)}</td>
                <td className={`mono text-right ${r.profitTL < 0 ? 'c-red' : 'c-green'}`}>{fmtNum(r.profitTL, 2)}</td>
              </tr>
            ))}
          </tbody>
          {rows.length > 0 && (
            <tfoot>
              <tr style={{ background: 'var(--surface2)' }}>
                <td colSpan={3} style={{ padding: '10px 12px', fontWeight: 800, borderTop: '2px solid var(--border2)' }}>TOPLAM</td>
                <td className="mono text-right" style={{ padding: '10px 12px', borderTop: '2px solid var(--border2)' }}>{fmtNum(totals.ordered, 0)}</td>
                <td className="mono text-right" style={{ padding: '10px 12px', borderTop: '2px solid var(--border2)' }}>{fmtNum(totals.shipped, 0)}</td>
                <td className="mono text-right" style={{ padding: '10px 12px', borderTop: '2px solid var(--border2)' }}>{fmtNum(totals.revTL, 2)}</td>
                <td className={`mono text-right ${totals.profitTL < 0 ? 'c-red' : 'c-green'}`} style={{ padding: '10px 12px', borderTop: '2px solid var(--border2)' }}>{fmtNum(totals.profitTL, 2)}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </Modal>
  )
}

export default function Production() {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState({})
  const [showSummary, setShowSummary] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const { data, error } = await sb
        .from('orders')
        .select('*, customers(name), order_items(*, productions(*), shipments(*))')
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

  const grouped = {}
  filtered.forEach(o => {
    const name = o.customers?.name || '—'
    if (!grouped[name]) grouped[name] = []
    grouped[name].push(o)
  })

  function toggleOrder(id) {
    setOpen(p => ({ ...p, [id]: !p[id] }))
  }

  function handleExcel() {
    try {
      const n = exportProductionExcel(orders)
      toast(`${n} satır Excel'e aktarıldı`, 'success')
    } catch (e) {
      toast(e.message, 'error')
    }
  }

  function calcTotals(items) {
    let totalOrdered = 0, totalProduced = 0, totalShipped = 0
    items.forEach(it => {
      totalOrdered  += orderedM(it)
      totalProduced += producedM(it)
      totalShipped  += shippedM(it)
    })
    return { totalOrdered, totalProduced, totalShipped }
  }

  return (
    <>
      <div className="topbar">
        <div>
          <div className="topbar-title">Üretim / Sevk</div>
          <div className="topbar-sub">Tüm siparişler — bilgi ekranı</div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn" onClick={() => setShowSummary(true)} disabled={loading || orders.length === 0}>
            📋 Özet Rapor
          </button>
          <button className="btn btn-primary" onClick={handleExcel} disabled={loading || orders.length === 0}>
            📊 Excel Raporu
          </button>
        </div>
      </div>

      <div className="page-content">
        <div className="toolbar">
          <div className="search-box">
            <svg width="13" height="13" viewBox="0 0 14 14" fill="none" stroke="var(--text3)" strokeWidth="2">
              <circle cx="6" cy="6" r="4"/><line x1="9.5" y1="9.5" x2="13" y2="13"/>
            </svg>
            <input placeholder="Sipariş kodu veya müşteri…" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: 40, color: 'var(--text3)' }}>Yükleniyor…</div>
        ) : Object.keys(grouped).length === 0 ? (
          <div style={{ textAlign: 'center', padding: 40, color: 'var(--text3)' }}>Kayıt bulunamadı</div>
        ) : (
          Object.entries(grouped).map(([customerName, customerOrders]) => (
            <div key={customerName} style={{ marginBottom: 20 }}>
              <div style={{
                fontSize: 14, fontWeight: 800, color: 'var(--text)',
                padding: '10px 14px', background: 'var(--surface)',
                border: '1px solid var(--border)', borderRadius: '10px 10px 0 0', borderBottom: 'none'
              }}>
                👤 {customerName}
              </div>
              <div style={{ border: '1px solid var(--border)', borderRadius: '0 0 10px 10px', overflow: 'hidden', background: 'var(--surface)' }}>
                {customerOrders.map((o, idx) => {
                  const isOpen = open[o.id]
                  const items = o.order_items || []
                  const { totalOrdered, totalProduced, totalShipped } = calcTotals(items)
                  const statusPill = o.status === 'active'
                    ? <span className="pill pill-amber">Aktif</span>
                    : <span className="pill pill-green">Kapalı</span>

                  return (
                    <div key={o.id}>
                      {idx > 0 && <div style={{ borderTop: '2px solid var(--border)' }} />}
                      <div onClick={() => toggleOrder(o.id)} style={{
                        padding: '9px 14px', display: 'flex', alignItems: 'center',
                        gap: 10, cursor: 'pointer', background: 'var(--surface2)', flexWrap: 'wrap'
                      }}>
                        <span className="mono" style={{ fontSize: 13 }}>{o.order_code}</span>
                        {statusPill}

                        <div style={{
                          display: 'inline-flex', alignItems: 'center', gap: 10,
                          fontSize: 11, fontWeight: 600, background: 'var(--surface)',
                          border: '1px solid var(--border)', borderRadius: 6, padding: '4px 10px'
                        }}>
                          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                            <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--text3)', display: 'inline-block' }}></span>
                            Sip: <strong>{fmtNum(totalOrdered, 0)} m</strong>
                          </span>
                          <span style={{ color: 'var(--border2)' }}>|</span>
                          <span style={{ display: 'flex', alignItems: 'center', gap: 4, color: totalProduced >= totalOrdered ? 'var(--green)' : 'var(--amber)' }}>
                            <span style={{ width: 7, height: 7, borderRadius: '50%', background: totalProduced >= totalOrdered ? '#16A34A' : '#D97706', display: 'inline-block' }}></span>
                            Ürt: <strong>{fmtNum(totalProduced, 0)} m</strong>
                          </span>
                          <span style={{ color: 'var(--border2)' }}>|</span>
                          <span style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--blue)' }}>
                            <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#3B82F6', display: 'inline-block' }}></span>
                            Sevk: <strong>{fmtNum(totalShipped, 0)} m</strong>
                          </span>
                        </div>

                        <span style={{
                          fontSize: 11, color: 'var(--text3)', marginLeft: 'auto',
                          transform: isOpen ? 'rotate(180deg)' : 'none',
                          transition: 'transform .18s', display: 'inline-block'
                        }}>▼</span>
                      </div>

                      {isOpen && (
                        <div className="table-wrap">
                          <table>
                            <thead>
                              <tr>
                                <th>Ürün</th><th>Renk / Kod</th>
                                <th>Sipariş (m)</th><th>Alış Fiyatı</th><th>Satış Fiyatı</th>
                                <th>Üretilen (m)</th><th>Üretim Farkı</th>
                                <th>Sevk (m)</th><th>Sevk Farkı</th>
                              </tr>
                            </thead>
                            <tbody>
                              {items.map(it => {
                                const ordered  = orderedM(it)
                                const produced = producedM(it)
                                const shipped  = shippedM(it)
                                const diffProd = produced - ordered
                                const diffShip = produced - shipped
                                const sale = effectiveSale(it)
                                const cost = effectiveCost(it)
                                return (
                                  <tr key={it.id}>
                                    <td className="mono">{it.product_code}</td>
                                    <td className="c-muted">{it.color || '—'}</td>
                                    <td className="mono">{fmtNum(ordered, 0)}</td>
                                    <td><PriceCell eff={cost} /></td>
                                    <td><PriceCell eff={sale} /></td>
                                    <td className={`mono ${produced >= ordered ? 'c-green' : 'c-amber'}`}>{fmtNum(produced, 0)}</td>
                                    <td className={`mono ${diffProd >= 0 ? 'c-green' : 'c-red'}`}>{diffProd >= 0 ? '+' : ''}{fmtNum(diffProd, 0)} m</td>
                                    <td className={`mono ${shipped >= produced ? 'c-green' : 'c-blue'}`}>{fmtNum(shipped, 0)}</td>
                                    <td className={`mono ${diffShip >= 0 ? 'c-green' : 'c-blue'}`}>{diffShip >= 0 ? '+' : ''}{fmtNum(diffShip, 0)} m</td>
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
      {showSummary && <SummaryModal orders={orders} onClose={() => setShowSummary(false)} />}
    </>
  )
}

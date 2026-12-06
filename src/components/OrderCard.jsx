import { useState } from 'react'
import { fmtNum, fmtCur, fmtDate } from '../utils/format'
import { effectiveSale, effectiveCost, orderedM, producedM, shippedM } from '../utils/calc'
import { deleteOrder, closeOrder, deleteOrderItem, createOrderItem } from '../services/orders'
import { toast } from '../App'
import ProductionModal from './ProductionModal'
import Modal from './Modal'

function printProforma(order) {
  const items = order.order_items || []
  const totalM = items.reduce((s, it) => s + Number(it.quantity_m), 0)
  const itemRows = items.map((it, i) => {
    const tutar = Number(it.quantity_m) * Number(it.sale_price)
    return `<tr>
      <td>${i + 1}</td>
      <td>${it.product_code}</td>
      <td>${it.color || '—'}</td>
      <td style="text-align:right">${fmtNum(Number(it.quantity_m), 0)} m</td>
      <td style="text-align:right">${fmtNum(it.sale_price, 4)} ${it.currency}</td>
      <td style="text-align:right">${fmtNum(tutar, 2)} ${it.currency}</td>
    </tr>`
  }).join('')
  const toplamTutar = items.reduce((s, it) => s + Number(it.quantity_m) * Number(it.sale_price), 0)
  const currency = items[0]?.currency || 'EUR'
  const tarih = new Date().toLocaleDateString('tr-TR')
  const win = window.open('', '_blank', 'width=900,height=700')
  win.document.write(`<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8">
  <title>Proforma - ${order.order_code}</title>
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
    table.items { width:100%; border-collapse:collapse; margin:2mm 0; font-size:9pt; }
    table.items th { border-top:1px solid #000; border-bottom:1px solid #000; padding:0.5mm 1.5mm; font-weight:bold; white-space:nowrap; }
    table.items td { padding:0.3mm 1.5mm; white-space:nowrap; line-height:1.3; }
    table.items .total td { border-top:1px solid #000; font-weight:bold; padding-top:1mm; }
    .text-right { text-align:right; }
    .warning { border:2px solid #000; padding:2mm 3mm; margin-top:4mm; font-size:10pt; font-weight:bold; text-align:center; letter-spacing:1px; }
    .footer { position:absolute; bottom:12mm; left:20mm; right:15mm; display:flex; justify-content:space-between; align-items:flex-end; }
    .imza { text-align:center; }
    .imza-line { border-top:1px solid #000; width:50mm; margin:0 auto 1mm; }
    .imza-name { font-size:9.5pt; font-weight:bold; }
    @media print { body { margin:0; } .no-print { display:none; } }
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
    <div class="title">P R O F O R M A</div>
    <hr class="single">
    <table class="info" style="margin-bottom:3mm">
      <tr><td>Sayın</td><td>: <strong>${order.customers?.name || '—'}</strong></td></tr>
      <tr><td>Sipariş No</td><td>: <strong>${order.order_code}</strong></td></tr>
      <tr><td>Tarih</td><td>: ${tarih}</td></tr>
      <tr><td>Üretim Süresi</td><td>: <strong>20 İş Günü</strong></td></tr>
    </table>
    <hr class="single">
    <table class="items">
      <thead>
        <tr>
          <th style="width:8mm">S.No</th>
          <th>Ürün Adı</th>
          <th style="width:22mm">Renk/Kod</th>
          <th style="width:22mm" class="text-right">Miktar (m)</th>
          <th style="width:24mm" class="text-right">B.Fiyat</th>
          <th style="width:28mm" class="text-right">Tutar</th>
        </tr>
      </thead>
      <tbody>
        ${itemRows}
        <tr class="total">
          <td colspan="3">TOPLAM</td>
          <td class="text-right">${fmtNum(totalM, 0)} m</td>
          <td></td>
          <td class="text-right">${fmtNum(toplamTutar, 2)} ${currency}</td>
        </tr>
      </tbody>
    </table>
    <hr class="single">
    <div class="warning">ÜRÜNLERİ KONTROL ETMEDEN KESMEYİNİZ</div>
    <div class="footer">
      <div style="font-size:8.5pt">Fiyatlarımız EXW İstanbul olup KDV dahil değildir.</div>
      <div class="imza">
        <div class="imza-line"></div>
        <div class="imza-name">Özdemir SAKA</div>
        <div style="font-size:8.5pt">DERİSAN TİCARET</div>
      </div>
    </div>
  </div>
  </body></html>`)
  win.document.close()
}

function printUretim(order) {
  const items = order.order_items || []
  const totalM = items.reduce((s, it) => s + Number(it.quantity_m), 0)
  const itemRows = items.map((it, i) => `<tr>
    <td>${i + 1}</td>
    <td>${it.product_code}</td>
    <td>${it.color || '—'}</td>
    <td style="text-align:right">${fmtNum(Number(it.quantity_m), 0)} m</td>
  </tr>`).join('')
  const tarih = new Date().toLocaleDateString('tr-TR')
  const win = window.open('', '_blank', 'width=900,height=700')
  win.document.write(`<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8">
  <title>Üretim Fişi - ${order.order_code}</title>
  <style>
    * { box-sizing:border-box; margin:0; padding:0; }
    body { font-family:'Courier New',monospace; font-size:9.5pt; color:#000; background:#fff; }
    .a4 { width:210mm; min-height:297mm; padding:15mm 15mm 20mm 20mm; position:relative; margin:0 auto; }
    .header { text-align:center; margin-bottom:2mm; }
    .firma { font-size:15pt; font-weight:bold; letter-spacing:2px; }
    hr.single { border:none; border-top:1px solid #000; margin:2mm 0; }
    hr.double { border:none; border-top:3px double #000; margin:2mm 0; }
    .title { font-size:12pt; font-weight:bold; text-align:center; margin:2mm 0; letter-spacing:3px; text-decoration:underline; }
    .info td { padding:0.3mm 0; font-size:9.5pt; line-height:1.4; }
    .info td:first-child { width:40mm; font-weight:bold; }
    table.items { width:100%; border-collapse:collapse; margin:2mm 0; font-size:9pt; }
    table.items th { border-top:1px solid #000; border-bottom:1px solid #000; padding:0.5mm 1.5mm; font-weight:bold; white-space:nowrap; }
    table.items td { padding:0.3mm 1.5mm; white-space:nowrap; line-height:1.3; }
    table.items .total td { border-top:1px solid #000; font-weight:bold; padding-top:1mm; }
    .text-right { text-align:right; }
    .imza-grid { margin-top:8mm; }
    .imza-grid table { width:100%; }
    .imza-grid td { padding:0.5mm 0; font-size:9.5pt; }
    .imza-grid td:first-child { width:40mm; font-weight:bold; }
    @media print { body { margin:0; } .no-print { display:none; } }
  </style></head><body>
  <div class="no-print" style="padding:10px;font-family:Arial">
    <button onclick="window.print()" style="padding:8px 16px;cursor:pointer">🖨 Yazdır</button>
  </div>
  <div class="a4">
    <div class="header">
      <div class="firma">DERİSAN TİCARET</div>
    </div>
    <hr class="double">
    <div class="title">Ü R E T İ M &nbsp; F İ Ş İ</div>
    <hr class="single">
    <table class="info" style="margin-bottom:3mm">
      <tr><td>Sipariş No</td><td>: <strong>${order.order_code}</strong></td></tr>
      <tr><td>Tarih</td><td>: ${tarih}</td></tr>
      <tr><td>Üretim Süresi</td><td>: <strong>20 İş Günü</strong></td></tr>
    </table>
    <hr class="single">
    <table class="items">
      <thead>
        <tr>
          <th style="width:8mm">S.No</th>
          <th>Ürün Adı</th>
          <th style="width:30mm">Renk/Kod</th>
          <th style="width:30mm" class="text-right">Miktar (m)</th>
        </tr>
      </thead>
      <tbody>
        ${itemRows}
        <tr class="total">
          <td colspan="3">TOPLAM</td>
          <td class="text-right">${fmtNum(totalM, 0)} m</td>
        </tr>
      </tbody>
    </table>
    <hr class="single">
    <div class="imza-grid">
      <table>
        <tr><td>Teslim Tarihi</td><td>: ____________________</td></tr>
        <tr><td>Teslim Alan</td><td>: ____________________</td></tr>
        <tr><td>İmza</td><td>: ____________________</td></tr>
      </table>
    </div>
  </div>
  </body></html>`)
  win.document.close()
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

function AddItemModal({ order, onClose, onSaved }) {
  const [rows, setRows] = useState([{ product_code: '', color: '', quantity_m: '', sale_price: '', currency: 'EUR' }])
  const [saving, setSaving] = useState(false)

  function upd(i, field, val) {
    setRows(p => p.map((r, j) => j === i
      ? { ...r, [field]: field === 'product_code' || field === 'color' ? val.toUpperCase() : val }
      : r))
  }
  function addRow() {
    setRows(p => [...p, { product_code: '', color: '', quantity_m: '', sale_price: '', currency: p[p.length - 1]?.currency || 'EUR' }])
  }
  function removeRow(i) { setRows(p => p.filter((_, j) => j !== i)) }

  async function handleSave() {
    const valid = rows.filter(r => r.product_code.trim())
    if (valid.length === 0) { toast('En az bir ürün kodu girin', 'error'); return }
    setSaving(true)
    try {
      for (const r of valid) {
        await createOrderItem({
          order_id: order.id,
          product_code: r.product_code.trim(),
          color: r.color.trim(),
          quantity_m: Number(r.quantity_m) || 0,
          sale_price: Number(r.sale_price) || 0,
          currency: r.currency,
          exchange_rate: 1,
        })
      }
      toast(`${valid.length} kalem eklendi`, 'success')
      onSaved()
      onClose()
    } catch (e) {
      toast('Hata: ' + e.message, 'error')
    }
    setSaving(false)
  }

  return (
    <Modal title="Kalem Ekle" subtitle={`${order.order_code} — ${order.customers?.name || ''}`} onClose={onClose} width={760}
      footer={<>
        <button className="btn" onClick={onClose}>İptal</button>
        <button className="btn btn-primary" onClick={handleSave} disabled={saving}>{saving ? 'Kaydediliyor…' : 'Ekle'}</button>
      </>}>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>{['Ürün Kodu', 'Renk / Kod', 'Miktar (m)', 'Fiyat', 'Döviz', ''].map(h => (
              <th key={h} style={{ padding: '7px 8px', textAlign: 'left', fontSize: 10, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.4px', background: 'var(--surface2)', borderBottom: '1px solid var(--border)' }}>{h}</th>
            ))}</tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                <td style={{ padding: '5px 4px' }}><input className="input input-sm" value={r.product_code} onChange={e => upd(i, 'product_code', e.target.value)} placeholder="PU-7821" style={{ minWidth: 100 }} /></td>
                <td style={{ padding: '5px 4px' }}><input className="input input-sm" value={r.color} onChange={e => upd(i, 'color', e.target.value)} placeholder="LACİVERT" style={{ minWidth: 90 }} /></td>
                <td style={{ padding: '5px 4px' }}><input className="input input-sm" type="number" value={r.quantity_m} onChange={e => upd(i, 'quantity_m', e.target.value)} placeholder="0" style={{ minWidth: 80, textAlign: 'right' }} /></td>
                <td style={{ padding: '5px 4px' }}><input className="input input-sm" type="number" value={r.sale_price} onChange={e => upd(i, 'sale_price', e.target.value)} placeholder="0.00" style={{ minWidth: 80, textAlign: 'right' }} /></td>
                <td style={{ padding: '5px 4px' }}><select className="input input-sm" value={r.currency} onChange={e => upd(i, 'currency', e.target.value)} style={{ minWidth: 70 }}><option>EUR</option><option>USD</option><option>TL</option></select></td>
                <td style={{ padding: '5px 4px' }}>{rows.length > 1 && <button onClick={() => removeRow(i)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', fontSize: 16, padding: '2px 6px' }}>×</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button className="btn btn-sm" style={{ marginTop: 8 }} onClick={addRow}>+ Satır Ekle</button>
    </Modal>
  )
}

export default function OrderCard({ order, onRefresh }) {
  const [open, setOpen] = useState(false)
  const [modalItem, setModalItem] = useState(null)
  const [showAdd, setShowAdd] = useState(false)
  const items = order.order_items || []

  async function handleClose() {
    if (!confirm(`"${order.order_code}" siparişini kapatmak istiyor musunuz?`)) return
    try { await closeOrder(order.id); toast('Sipariş kapatıldı', 'success'); onRefresh() }
    catch (e) { toast(e.message, 'error') }
  }

  async function handleDelete() {
    if (!confirm(`"${order.order_code}" siparişini silmek istiyor musunuz?\nTüm kayıtlar silinir.`)) return
    try { await deleteOrder(order.id); toast('Sipariş silindi', 'success'); onRefresh() }
    catch (e) { toast(e.message, 'error') }
  }

  async function handleDeleteItem(item) {
    if (!confirm(`"${item.product_code}" kalemini silmek istiyor musunuz?`)) return
    try { await deleteOrderItem(item.id); toast('Kalem silindi', 'success'); onRefresh() }
    catch (e) { toast(e.message, 'error') }
  }

  const allProduced = items.every(it => producedM(it) >= orderedM(it))
  const statusClass = allProduced ? 'card-green' : 'card-amber'
  const statusPill = allProduced
    ? <span className="pill pill-green">Sevke Hazır</span>
    : <span className="pill pill-amber">Üretimde</span>

  return (
    <>
      <div className={`card ${statusClass}`} style={{ marginBottom: 0, borderRadius: 0, borderBottom: '1px solid var(--border)' }}>
        <div className="card-header" onClick={() => setOpen(o => !o)}>
          <span className="mono" style={{ fontSize: 13 }}>{order.order_code}</span>
          <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text2)' }}>{order.customers?.name || '—'}</span>
          {statusPill}
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 11, color: 'var(--text3)' }}>{items.length} kalem</span>
            <span style={{ fontSize: 11, color: 'var(--text3)' }}>{fmtDate(order.order_date || order.created_at)}</span>
            <div style={{ display: 'flex', gap: 5 }} onClick={e => e.stopPropagation()}>
              <button className="btn btn-sm" onClick={() => printProforma(order)} title="Müşteri proforma">🖨 Proforma</button>
              <button className="btn btn-sm" onClick={() => printUretim(order)} title="Üretim fişi">📋 Üretim Fişi</button>
              <button className="btn btn-sm btn-danger" onClick={handleDelete}>🗑</button>
              <button className="btn btn-sm btn-primary" onClick={handleClose}>✓ Kayıt</button>
            </div>
            <span style={{ fontSize: 11, color: 'var(--text3)', transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .18s', display: 'inline-block' }}>▼</span>
          </div>
        </div>

        {open && (
          <div style={{ borderTop: '1px solid var(--border)' }}>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Ürün</th><th>Renk / Kod</th>
                    <th>Sipariş (m)</th><th>Alış Fiyatı</th><th>Satış Fiyatı</th>
                    <th>Üretim (m)</th><th>Sevk (m)</th><th>İşlem</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map(it => {
                    const produced = producedM(it)
                    const shipped = shippedM(it)
                    const ordered = orderedM(it)
                    const sale = effectiveSale(it)
                    const cost = effectiveCost(it)
                    return (
                      <tr key={it.id}>
                        <td className="mono">{it.product_code}</td>
                        <td className="c-muted">{it.color || '—'}</td>
                        <td className="mono">{fmtNum(ordered, 0)}</td>
                        <td><PriceCell eff={cost} /></td>
                        <td><PriceCell eff={sale} /></td>
                        <td className={`mono ${produced >= ordered ? 'c-green' : 'c-amber'}`}>
                          {fmtNum(produced, 0)} {produced >= ordered ? '✓' : ''}
                        </td>
                        <td className={`mono ${shipped >= ordered ? 'c-green' : 'c-blue'}`}>
                          {fmtNum(shipped, 0)} {shipped >= ordered ? '✓' : ''}
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 5 }}>
                            <button className="btn btn-sm"
                              onClick={() => setModalItem(it)}
                              style={{ color: 'var(--green)', borderColor: 'var(--green)', background: 'var(--green-bg)' }}>
                              📦 Üretim/Sevk
                            </button>
                            <button className="btn btn-sm btn-danger" onClick={() => handleDeleteItem(it)}>✕</button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                  {items.length === 0 && (
                    <tr><td colSpan={8} style={{ textAlign: 'center', color: 'var(--text3)', padding: 20 }}>Kalem eklenmemiş</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            <div style={{ padding: '10px 16px', borderTop: '1px solid var(--border)' }}>
              <button className="btn btn-sm" onClick={() => setShowAdd(true)}
                style={{ borderStyle: 'dashed' }}>+ Kalem Ekle</button>
            </div>
          </div>
        )}
      </div>

      {showAdd && (
        <AddItemModal order={order} onClose={() => setShowAdd(false)} onSaved={onRefresh} />
      )}

      {modalItem && (
        <ProductionModal
          item={modalItem}
          orderCode={order.order_code}
          onClose={() => setModalItem(null)}
          onSaved={onRefresh}
        />
      )}
    </>
  )
}
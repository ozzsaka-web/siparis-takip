import { useState } from 'react'
import Modal from './Modal'
import { addProduction, updateProduction, deleteProduction } from '../services/productions'
import { addShipment, updateShipment, deleteShipment } from '../services/shipments'
import { fmtNum } from '../utils/format'
import { toast } from '../App'

const today = () => new Date().toISOString().split('T')[0]

function EntryRow({ num, entry, onChange, onDelete, color }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
      <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', minWidth: 20 }}>{num}.</span>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 80px 80px 90px', gap: 4, flex: 1 }}>
        <input className="input input-sm" type="number" placeholder="Metre" min="0" step="0.01"
          value={entry.quantity_m}
          onChange={e => onChange({ ...entry, quantity_m: e.target.value })}
          style={{ background: color === 'green' ? 'var(--green-bg)' : 'var(--blue-bg)', textAlign: 'center' }} />
        <input className="input input-sm" type="number" placeholder="Fiyat" min="0" step="0.0001"
          value={entry.price}
          onChange={e => onChange({ ...entry, price: e.target.value })}
          style={{ background: color === 'green' ? 'var(--green-bg)' : 'var(--blue-bg)', textAlign: 'center' }} />
        <input className="input input-sm" type="number" placeholder="Kur" min="0" step="0.0001"
          value={entry.exchange_rate}
          onChange={e => onChange({ ...entry, exchange_rate: e.target.value })}
          style={{ background: color === 'green' ? 'var(--green-bg)' : 'var(--blue-bg)', textAlign: 'center' }} />
        <input className="input input-sm" type="date"
          value={entry.date}
          onChange={e => onChange({ ...entry, date: e.target.value })}
          style={{ background: color === 'green' ? 'var(--green-bg)' : 'var(--blue-bg)' }} />
      </div>
      <button onClick={onDelete} style={{
        background: 'none', border: 'none', cursor: 'pointer',
        color: 'var(--text3)', fontSize: 16, padding: '2px 4px', borderRadius: 4, lineHeight: 1
      }}>×</button>
    </div>
  )
}

function newEntry() {
  return { id: null, quantity_m: '', price: '', exchange_rate: '', date: today(), currency: 'EUR', isNew: true }
}

export default function ProductionModal({ item, orderCode, onClose, onSaved }) {
  const [productions, setProductions] = useState(
    (item.productions || []).map(p => ({
      id: p.id, quantity_m: p.quantity_m, price: p.unit_cost,
      exchange_rate: p.exchange_rate, date: p.production_date,
      currency: p.currency, isNew: false
    }))
  )
  const [shipments, setShipments] = useState(
    (item.shipments || []).map(s => ({
      id: s.id, quantity_m: s.quantity_m, price: s.sale_price,
      exchange_rate: s.exchange_rate, date: s.shipped_at,
      currency: s.currency, isNew: false
    }))
  )
  const [prodCur, setProdCur] = useState(item.productions?.[0]?.currency || 'EUR')
  const [shipCur, setShipCur] = useState(item.shipments?.[0]?.currency || 'EUR')
  const [saving, setSaving] = useState(false)

  const totalProd = productions.reduce((s, p) => s + (Number(p.quantity_m) || 0), 0)
  const totalShip = shipments.reduce((s, sh) => s + (Number(sh.quantity_m) || 0), 0)

  async function handleSave() {
    setSaving(true)
    try {
      // Üretimler
      for (const p of productions) {
        if (!p.quantity_m) continue
        if (p.isNew) {
          await addProduction({
            order_item_id: item.id,
            quantity_m: Number(p.quantity_m),
            unit_cost: Number(p.price),
            currency: prodCur,
            exchange_rate: Number(p.exchange_rate) || 1,
            production_date: p.date,
          })
        } else {
          await updateProduction(p.id, {
            quantity_m: Number(p.quantity_m),
            unit_cost: Number(p.price),
            currency: prodCur,
            exchange_rate: Number(p.exchange_rate) || 1,
            production_date: p.date,
          })
        }
      }
      // Sevkler
      for (const s of shipments) {
        if (!s.quantity_m) continue
        if (s.isNew) {
          await addShipment({
            order_item_id: item.id,
            quantity_m: Number(s.quantity_m),
            sale_price: Number(s.price),
            currency: shipCur,
            exchange_rate: Number(s.exchange_rate) || 1,
            shipped_at: s.date,
          })
        } else {
          await updateShipment(s.id, {
            quantity_m: Number(s.quantity_m),
            sale_price: Number(s.price),
            currency: shipCur,
            exchange_rate: Number(s.exchange_rate) || 1,
            shipped_at: s.date,
          })
        }
      }
      toast('Kaydedildi', 'success')
      onSaved()
      onClose()
    } catch (e) {
      toast('Hata: ' + e.message, 'error')
    }
    setSaving(false)
  }

  async function handleDeleteProd(entry) {
    if (entry.id) {
      await deleteProduction(entry.id)
      toast('Üretim silindi', 'success')
      onSaved()
    }
    setProductions(p => p.filter(x => x !== entry))
  }

  async function handleDeleteShip(entry) {
    if (entry.id) {
      await deleteShipment(entry.id)
      toast('Sevk silindi', 'success')
      onSaved()
    }
    setShipments(s => s.filter(x => x !== entry))
  }

  const colTitle = (label, color, cur, setCur) => (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      marginBottom: 12, paddingBottom: 8, borderBottom: `2px solid var(--${color})`
    }}>
      <span style={{ fontSize: 11, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '.5px', color: `var(--${color})` }}>
        {label}
      </span>
      <select className="input input-sm" value={cur} onChange={e => setCur(e.target.value)}
        style={{ width: 70, background: color === 'green' ? 'var(--green-bg)' : 'var(--blue-bg)' }}>
        <option>EUR</option><option>USD</option><option>TL</option>
      </select>
    </div>
  )

  const subHeader = (
    <div style={{ display: 'grid', gridTemplateColumns: '20px 1fr 80px 80px 90px 24px', gap: 4, marginBottom: 6 }}>
      <span />
      <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textAlign: 'center' }}>Metre</span>
      <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textAlign: 'center' }}>Fiyat</span>
      <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textAlign: 'center' }}>Kur</span>
      <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text3)', textAlign: 'center' }}>Tarih</span>
      <span />
    </div>
  )

  return (
    <Modal
      title={`${orderCode} — ${item.product_code}`}
      subtitle={`${item.color || ''} · Sipariş: ${fmtNum(item.quantity_m, 0)} m`}
      onClose={onClose}
      width={900}
      footer={
        <>
          <button className="btn" onClick={onClose}>Kapat</button>
          <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Kaydediliyor…' : '💾 Kaydet'}
          </button>
        </>
      }
    >
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
        {/* ÜRETİM */}
        <div>
          {colTitle('📦 Üretim Girişleri', 'green', prodCur, setProdCur)}
          {subHeader}
          {productions.map((p, i) => (
            <EntryRow key={i} num={i + 1} entry={p} color="green"
              onChange={val => setProductions(prev => prev.map((x, j) => j === i ? val : x))}
              onDelete={() => handleDeleteProd(p)}
            />
          ))}
          <button className="btn btn-sm" style={{ width: '100%', marginTop: 4, borderStyle: 'dashed', color: 'var(--green)', borderColor: 'var(--green)' }}
            onClick={() => setProductions(p => [...p, newEntry()])}>
            + Üretim Ekle
          </button>
          <div style={{ marginTop: 10, padding: '8px 12px', background: 'var(--green-bg)', borderRadius: 7, display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 12, color: 'var(--text3)', fontWeight: 600 }}>Toplam üretim</span>
            <span className="mono c-green">{fmtNum(totalProd, 0)} m</span>
          </div>
        </div>

        {/* SEVK */}
        <div>
          {colTitle('🚚 Sevk Girişleri', 'blue', shipCur, setShipCur)}
          {subHeader}
          {shipments.map((s, i) => (
            <EntryRow key={i} num={i + 1} entry={s} color="blue"
              onChange={val => setShipments(prev => prev.map((x, j) => j === i ? val : x))}
              onDelete={() => handleDeleteShip(s)}
            />
          ))}
          <button className="btn btn-sm" style={{ width: '100%', marginTop: 4, borderStyle: 'dashed', color: 'var(--blue)', borderColor: 'var(--blue)' }}
            onClick={() => setShipments(s => [...s, newEntry()])}>
            + Sevk Ekle
          </button>
          <div style={{ marginTop: 10, padding: '8px 12px', background: 'var(--blue-bg)', borderRadius: 7, display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 12, color: 'var(--text3)', fontWeight: 600 }}>Toplam sevk</span>
            <span className="mono c-blue">{fmtNum(totalShip, 0)} m</span>
          </div>
        </div>
      </div>
    </Modal>
  )
}
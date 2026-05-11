import { useState } from 'react'
import { fmtNum, fmtCur, fmtDate } from '../utils/format'
import { deleteOrder, closeOrder, deleteOrderItem } from '../services/orders'
import { toast } from '../App'
import ProductionModal from './ProductionModal'

export default function OrderCard({ order, onRefresh }) {
  const [open, setOpen] = useState(false)
  const [modalItem, setModalItem] = useState(null)

  const items = order.order_items || []

  async function handleClose() {
    if (!confirm(`"${order.order_code}" siparişini kapatmak istiyor musunuz?`)) return
    try {
      await closeOrder(order.id)
      toast('Sipariş kapatıldı', 'success')
      onRefresh()
    } catch (e) { toast(e.message, 'error') }
  }

  async function handleDelete() {
    if (!confirm(`"${order.order_code}" siparişini silmek istiyor musunuz?\nTüm kayıtlar silinir.`)) return
    try {
      await deleteOrder(order.id)
      toast('Sipariş silindi', 'success')
      onRefresh()
    } catch (e) { toast(e.message, 'error') }
  }

  async function handleDeleteItem(item) {
    if (!confirm(`"${item.product_code}" kalemini silmek istiyor musunuz?`)) return
    try {
      await deleteOrderItem(item.id)
      toast('Kalem silindi', 'success')
      onRefresh()
    } catch (e) { toast(e.message, 'error') }
  }

  // Durum hesapla
  const allProduced = items.every(it => {
    const prod = (it.productions || []).reduce((s, p) => s + Number(p.quantity_m), 0)
    return prod >= Number(it.quantity_m)
  })
  const statusClass = allProduced ? 'card-green' : 'card-amber'
  const statusPill = allProduced
    ? <span className="pill pill-green">Sevke Hazır</span>
    : <span className="pill pill-amber">Üretimde</span>

  return (
    <>
      <div className={`card ${statusClass}`} style={{ marginBottom: 6 }}>
        {/* HEADER */}
        <div className="card-header" onClick={() => setOpen(o => !o)}>
          <span className="mono" style={{ fontSize: 13 }}>{order.order_code}</span>
          <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text2)' }}>
            {order.customers?.name || '—'}
          </span>
          {statusPill}
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 11, color: 'var(--text3)' }}>{items.length} kalem</span>
            <span style={{ fontSize: 11, color: 'var(--text3)' }}>{fmtDate(order.created_at)}</span>
            <div style={{ display: 'flex', gap: 5 }} onClick={e => e.stopPropagation()}>
              <button className="btn btn-sm btn-danger" onClick={handleDelete}>🗑</button>
              <button className="btn btn-sm btn-primary" onClick={handleClose}>✓ Kayıt</button>
            </div>
            <span style={{
              fontSize: 11, color: 'var(--text3)',
              transform: open ? 'rotate(180deg)' : 'none',
              transition: 'transform .18s', display: 'inline-block'
            }}>▼</span>
          </div>
        </div>

        {/* BODY */}
        {open && (
          <div style={{ borderTop: '1px solid var(--border)' }}>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Ürün</th>
                    <th>Renk / Kod</th>
                    <th>Sipariş (m)</th>
                    <th>Fiyat</th>
                    <th>Döviz</th>
                    <th>Üretim (m)</th>
                    <th>Sevk (m)</th>
                    <th>İşlem</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map(it => {
                    const produced = (it.productions || []).reduce((s, p) => s + Number(p.quantity_m), 0)
                    const shipped = (it.shipments || []).reduce((s, s2) => s + Number(s2.quantity_m), 0)
                    const ordered = Number(it.quantity_m)
                    const prodOk = produced >= ordered
                    const shipOk = shipped >= ordered
                    return (
                      <tr key={it.id}>
                        <td className="mono">{it.product_code}</td>
                        <td className="c-muted">{it.color || '—'}</td>
                        <td className="mono">{fmtNum(ordered, 0)}</td>
                        <td className="mono">{fmtCur(it.sale_price, it.currency)}</td>
                        <td className="c-muted">{it.currency}</td>
                        <td className={`mono ${prodOk ? 'c-green' : 'c-amber'}`}>
                          {fmtNum(produced, 0)} {prodOk ? '✓' : ''}
                        </td>
                        <td className={`mono ${shipOk ? 'c-green' : 'c-blue'}`}>
                          {fmtNum(shipped, 0)} {shipOk ? '✓' : ''}
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 5 }}>
                            <button className="btn btn-sm"
                              onClick={() => setModalItem(it)}
                              style={{ color: 'var(--green)', borderColor: 'var(--green)', background: 'var(--green-bg)' }}>
                              📦 Üretim / Sevk
                            </button>
                            <button className="btn btn-sm btn-danger"
                              onClick={() => handleDeleteItem(it)}>
                              ✕
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                  {items.length === 0 && (
                    <tr>
                      <td colSpan={8} style={{ textAlign: 'center', color: 'var(--text3)', padding: 20 }}>
                        Kalem eklenmemiş
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* MODAL */}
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
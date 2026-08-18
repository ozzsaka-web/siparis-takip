// src/utils/calc.js
// Tüm ekranların fiyat / maliyet / metraj hesabı buradan okunur.
// Amaç: aynı sayının iki ekranda farklı çıkmasını engellemek.

function num(v) {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

// Ağırlıklı ortalama fiyat (metraja göre)
function weighted(rows, priceField) {
  const totalM = rows.reduce((s, r) => s + num(r.quantity_m), 0)
  if (totalM === 0) return null
  const totalVal = rows.reduce((s, r) => s + num(r.quantity_m) * num(r[priceField]), 0)
  return { price: totalVal / totalM, totalM, totalVal }
}

function currencyOf(rows) {
  const set = [...new Set(rows.map(r => r.currency).filter(Boolean))]
  if (set.length === 0) return null
  if (set.length === 1) return set[0]
  return 'KARMA'
}

/**
 * Geçerli SATIŞ fiyatı.
 * Sevk varsa → sevklerdeki gerçekleşen fiyatın ağırlıklı ortalaması.
 * Sevk yoksa → sipariş açılışındaki teklif fiyatı.
 */
export function effectiveSale(item) {
  const rows = (item?.shipments || []).filter(s => num(s.quantity_m) > 0)
  const w = weighted(rows, 'sale_price')
  if (!w) {
    return {
      price: num(item?.sale_price),
      currency: item?.currency || 'EUR',
      source: 'siparis',
      mixed: false,
      hasData: num(item?.sale_price) > 0,
    }
  }
  const distinct = [...new Set(rows.map(r => num(r.sale_price)))]
  return {
    price: w.price,
    currency: currencyOf(rows) || item?.currency || 'EUR',
    source: 'sevk',
    mixed: distinct.length > 1,
    hasData: true,
  }
}

/**
 * Geçerli ALIŞ (maliyet) fiyatı — üretim kayıtlarından.
 */
export function effectiveCost(item) {
  const rows = (item?.productions || []).filter(p => num(p.quantity_m) > 0)
  const w = weighted(rows, 'unit_cost')
  if (!w) {
    return { price: 0, currency: null, source: 'yok', mixed: false, hasData: false }
  }
  const distinct = [...new Set(rows.map(r => num(r.unit_cost)))]
  return {
    price: w.price,
    currency: currencyOf(rows),
    source: 'uretim',
    mixed: distinct.length > 1,
    hasData: true,
  }
}

// ---- Metraj ----

export const orderedM  = item => num(item?.quantity_m)
export const producedM = item => (item?.productions || []).reduce((s, p) => s + num(p.quantity_m), 0)
export const shippedM  = item => (item?.shipments   || []).reduce((s, x) => s + num(x.quantity_m), 0)

/** Sevk edilmeyi bekleyen metraj (sipariş − sevk), eksi değer 0'a kırpılır. */
export const pendingM = item => Math.max(0, orderedM(item) - shippedM(item))

/** Üretim eksiği (sipariş − üretim), eksi değer 0'a kırpılır. */
export const missingProdM = item => Math.max(0, orderedM(item) - producedM(item))

// ---- TL karşılıkları (kur dahil) ----

export const itemRevenueTL = item =>
  (item?.shipments || []).reduce((s, x) => s + num(x.quantity_m) * num(x.sale_price) * num(x.exchange_rate), 0)

export const itemCostTL = item =>
  (item?.productions || []).reduce((s, p) => s + num(p.quantity_m) * num(p.unit_cost) * num(p.exchange_rate), 0)

export const orderRevenueTL = order =>
  (order?.order_items || []).reduce((s, it) => s + itemRevenueTL(it), 0)

export const orderCostTL = order =>
  (order?.order_items || []).reduce((s, it) => s + itemCostTL(it), 0)

/** Sipariş bazlı brüt kar ve pay. Oran tek yerden yönetilir. */
export const PROFIT_SHARE_RATE = 0.5

export function orderProfit(order) {
  const revTL = orderRevenueTL(order)
  const costTL = orderCostTL(order)
  const gross = revTL - costTL
  return { revTL, costTL, gross, share: gross * PROFIT_SHARE_RATE }
}

// ---- Tarihler ----

export function firstShipDate(order) {
  const dates = (order?.order_items || [])
    .flatMap(it => (it.shipments || []).map(s => s.shipped_at))
    .filter(Boolean)
    .sort()
  return dates[0] || null
}

export function lastShipDate(order) {
  const dates = (order?.order_items || [])
    .flatMap(it => (it.shipments || []).map(s => s.shipped_at))
    .filter(Boolean)
    .sort()
  return dates[dates.length - 1] || null
}

export function firstProdDate(order) {
  const dates = (order?.order_items || [])
    .flatMap(it => (it.productions || []).map(p => p.production_date))
    .filter(Boolean)
    .sort()
  return dates[0] || null
}

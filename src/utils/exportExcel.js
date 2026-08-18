// src/utils/exportExcel.js
// Üretim/Sevk sayfasındaki "Excel Raporu" butonunun motoru.
// Her sipariş kalemi TEK SATIR. Tüm bilgiler yan yana. Sipariş tarihine göre sıralı.

import * as XLSX from 'xlsx'
import {
  effectiveSale, effectiveCost,
  orderedM, producedM, shippedM, pendingM,
  itemRevenueTL, itemCostTL,
  PROFIT_SHARE_RATE,
} from './calc'

function num(v) {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

// Metraja göre ağırlıklı ortalama kur
function weightedRate(rows) {
  const totalM = rows.reduce((s, r) => s + num(r.quantity_m), 0)
  if (totalM === 0) return 0
  return rows.reduce((s, r) => s + num(r.quantity_m) * num(r.exchange_rate), 0) / totalM
}

function toDate(v) {
  if (!v) return null
  const d = new Date(v)
  return isNaN(d.getTime()) ? null : d
}

function sortedDates(rows, field) {
  return rows.map(r => r[field]).filter(Boolean).sort()
}

/** Siparişleri düz satır listesine çevirir. */
export function buildRows(orders) {
  const rows = []

  orders.forEach(o => {
    const items = o.order_items || []
    const orderDate = o.order_date || o.created_at

    items.forEach(it => {
      const prods = (it.productions || []).filter(p => num(p.quantity_m) > 0)
      const ships = (it.shipments || []).filter(s => num(s.quantity_m) > 0)

      const sale = effectiveSale(it)
      const cost = effectiveCost(it)

      const prodDates = sortedDates(prods, 'production_date')
      const shipDates = sortedDates(ships, 'shipped_at')

      const cirTL = itemRevenueTL(it)
      const malTL = itemCostTL(it)
      const brut = cirTL - malTL

      rows.push({
        'Müşteri': o.customers?.name || '—',
        'Sipariş Kodu': o.order_code || '',
        'Sipariş Tarihi': toDate(orderDate),
        'Durum': o.status === 'active' ? 'Aktif' : 'Tamamlandı',
        'Ürün Kodu': it.product_code || '',
        'Renk / Kod': it.color || '',

        'Sipariş (m)': orderedM(it),
        'Üretilen (m)': producedM(it),
        'Sevk Edilen (m)': shippedM(it),
        'Eksik Metraj (m)': pendingM(it),

        'Alış Fiyatı': cost.hasData ? cost.price : null,
        'Alış Dövizi': cost.hasData ? cost.currency : '',
        'Alış Kuru': prods.length ? weightedRate(prods) : null,

        'Satış Fiyatı': sale.hasData ? sale.price : null,
        'Satış Dövizi': sale.hasData ? sale.currency : '',
        'Satış Kuru': ships.length ? weightedRate(ships) : null,
        'Fiyat Kaynağı': sale.source === 'sevk' ? (sale.mixed ? 'Sevk (ortalama)' : 'Sevk') : 'Sipariş',

        'İlk Üretim Tarihi': toDate(prodDates[0]),
        'İlk Sevk Tarihi': toDate(shipDates[0]),
        'Son Sevk Tarihi': toDate(shipDates[shipDates.length - 1]),

        'Maliyet (TL)': malTL,
        'Ciro (TL)': cirTL,
        'Brüt Kar (TL)': brut,
        'Kar Payı (TL)': brut * PROFIT_SHARE_RATE,
      })
    })
  })

  // Sipariş tarihine göre eskiden yeniye; aynı tarihte sipariş kodu + ürün
  rows.sort((a, b) => {
    const ta = a['Sipariş Tarihi'] ? a['Sipariş Tarihi'].getTime() : 0
    const tb = b['Sipariş Tarihi'] ? b['Sipariş Tarihi'].getTime() : 0
    if (ta !== tb) return ta - tb
    const c = String(a['Sipariş Kodu']).localeCompare(String(b['Sipariş Kodu']), 'tr')
    if (c !== 0) return c
    return String(a['Ürün Kodu']).localeCompare(String(b['Ürün Kodu']), 'tr')
  })

  return rows
}

const COL_WIDTHS = {
  'Müşteri': 26, 'Sipariş Kodu': 14, 'Sipariş Tarihi': 13, 'Durum': 12,
  'Ürün Kodu': 14, 'Renk / Kod': 14,
  'Sipariş (m)': 11, 'Üretilen (m)': 12, 'Sevk Edilen (m)': 14, 'Eksik Metraj (m)': 15,
  'Alış Fiyatı': 11, 'Alış Dövizi': 11, 'Alış Kuru': 10,
  'Satış Fiyatı': 12, 'Satış Dövizi': 12, 'Satış Kuru': 11, 'Fiyat Kaynağı': 15,
  'İlk Üretim Tarihi': 16, 'İlk Sevk Tarihi': 15, 'Son Sevk Tarihi': 15,
  'Maliyet (TL)': 14, 'Ciro (TL)': 14, 'Brüt Kar (TL)': 14, 'Kar Payı (TL)': 14,
}

const FMT_DATE  = 'dd.mm.yyyy'
const FMT_M     = '#,##0'
const FMT_PRICE = '#,##0.0000'
const FMT_RATE  = '#,##0.0000'
const FMT_TL    = '#,##0.00'

const COL_FORMATS = {
  'Sipariş Tarihi': FMT_DATE, 'İlk Üretim Tarihi': FMT_DATE,
  'İlk Sevk Tarihi': FMT_DATE, 'Son Sevk Tarihi': FMT_DATE,
  'Sipariş (m)': FMT_M, 'Üretilen (m)': FMT_M, 'Sevk Edilen (m)': FMT_M, 'Eksik Metraj (m)': FMT_M,
  'Alış Fiyatı': FMT_PRICE, 'Satış Fiyatı': FMT_PRICE,
  'Alış Kuru': FMT_RATE, 'Satış Kuru': FMT_RATE,
  'Maliyet (TL)': FMT_TL, 'Ciro (TL)': FMT_TL, 'Brüt Kar (TL)': FMT_TL, 'Kar Payı (TL)': FMT_TL,
}

/** Excel dosyasını oluşturur ve indirir. */
export function exportProductionExcel(orders) {
  const rows = buildRows(orders)
  if (rows.length === 0) {
    throw new Error('Aktarılacak kayıt bulunamadı')
  }

  const headers = Object.keys(rows[0])
  const ws = XLSX.utils.json_to_sheet(rows, { header: headers, cellDates: true })

  // Kolon genişlikleri
  ws['!cols'] = headers.map(h => ({ wch: COL_WIDTHS[h] || 12 }))

  // Hücre biçimleri (başlık satırı hariç)
  const range = XLSX.utils.decode_range(ws['!ref'])
  headers.forEach((h, c) => {
    const fmt = COL_FORMATS[h]
    if (!fmt) return
    for (let r = 1; r <= range.e.r; r++) {
      const addr = XLSX.utils.encode_cell({ r, c })
      const cell = ws[addr]
      if (cell && cell.v !== null && cell.v !== undefined) cell.z = fmt
    }
  })

  // Başlık satırına filtre okları
  ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: range.e.r, c: range.e.c } }) }

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Üretim-Sevk')

  const d = new Date()
  const stamp = `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`
  XLSX.writeFile(wb, `Uretim-Sevk-Raporu_${stamp}.xlsx`, { cellDates: true })

  return rows.length
}

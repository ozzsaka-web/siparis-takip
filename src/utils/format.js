export function fmtNum(n, dec = 2) {
  if (n === null || n === undefined || n === '') return '—'
  return Number(n).toLocaleString('tr-TR', {
    minimumFractionDigits: dec,
    maximumFractionDigits: dec,
  })
}

export function fmtCur(amount, currency) {
  if (!amount && amount !== 0) return '—'
  const symbols = { EUR: '€', USD: '$', TL: '₺' }
  return `${symbols[currency] || ''}${fmtNum(amount)}`
}

export function fmtDate(dateStr) {
  if (!dateStr) return '—'
  return new Date(dateStr).toLocaleDateString('tr-TR', {
    day: '2-digit', month: 'short', year: 'numeric'
  })
}

export function genOrderCode() {
  const y = new Date().getFullYear()
  const r = Math.floor(Math.random() * 9000) + 1000
  return `SP-${y}-${r}`
}
// src/handlers/helpers.js
// Yordamchi funksiyalar

const fmt = n => Number(n || 0).toLocaleString('uz-UZ') + " so'm"
const fmtNum = n => Number(n || 0).toLocaleString('uz-UZ')

// Sahifalash — massivni bo'laklarga ajratish
export function paginate(arr, page = 1, perPage = 8) {
  const totalPages = Math.max(1, Math.ceil(arr.length / perPage))
  const p = Math.min(Math.max(1, page), totalPages)
  const start = (p - 1) * perPage
  return {
    items: arr.slice(start, start + perPage),
    page: p,
    totalPages,
    total: arr.length,
    hasPrev: p > 1,
    hasNext: p < totalPages,
  }
}

// Inline keyboard yaratuvchi — sahifalash tugmalari
export function pageButtons(prefix, page, totalPages) {
  const row = []
  if (page > 1) row.push({ text: '⬅️ Oldingi', callback_data: `${prefix}:page:${page - 1}` })
  row.push({ text: `${page}/${totalPages}`, callback_data: 'noop' })
  if (page < totalPages) row.push({ text: 'Keyingi ➡️', callback_data: `${prefix}:page:${page + 1}` })
  return row
}

// Emoji status xaritasi
export const STATUS_EMOJI = {
  'Yangi': '🆕',
  'Tayyor': '✅',
  'Jarayonda': '👨‍🍳',
  'Kutilmoqda': '⏳',
  'Bajarildi': '✅',
  'Bekor': '❌',
  'Rad etildi': '❌',
  'Faol': '🟢',
  'Nofaol': '🔴',
}

export function statusEmoji(status) {
  return STATUS_EMOJI[status] || '⚪'
}

export { fmt, fmtNum }

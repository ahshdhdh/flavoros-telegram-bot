// src/handlers/analytics.js
// Analitika va tahlil (API orqali)

import { fmt, statusEmoji } from './helpers.js'

export default function registerAnalytics(bot, { apiGet, safeSend }) {
  bot.onText(/\/analytics/, async msg => {
    const chatId = msg.chat.id

    await safeSend(chatId, `📊 <b>Analitika</b>\n\nDavr tanlang:`, {
      parse_mode: 'HTML',
      reply_markup: {
        inline_keyboard: [
          [
            { text: '🌅 Bugun', callback_data: 'analytics:today' },
            { text: '📅 Hafta', callback_data: 'analytics:week' },
          ],
          [
            { text: '📆 Oy', callback_data: 'analytics:month' },
            { text: '📊 Hammasi', callback_data: 'analytics:all' },
          ],
        ],
      },
    })
  })

  // ─── Callback query handler ───
  bot.on('callback_query', async query => {
    const chatId = query.message?.chat.id
    const data = query.data
    if (!chatId || !data) return

    if (!data.startsWith('analytics:')) return

    try { await bot.answerCallbackQuery(query.id) } catch {}
    const period = data.split(':')[1]

    let orders = []
    let foods = []
    let workers = []
    try {
      [orders, foods, workers] = await Promise.all([
        apiGet('/orders'),
        apiGet('/foods'),
        apiGet('/workers'),
      ])
    } catch (err) {
      console.error('Analitika uchun ma\'lumotlarni olishda xatolik:', err.message)
      return safeSend(chatId, '❌ Analitika ma\'lumotlarini yuklab bo\'lmadi.')
    }

    const now = new Date()

    // Davr bo'yicha filter
    const filtered = orders.filter(o => {
      const d = new Date(o.createdAt)
      if (isNaN(d.getTime())) return period === 'all'
      if (period === 'today') {
        return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()
      }
      if (period === 'week') {
        return (now - d) <= 7 * 24 * 60 * 60 * 1000
      }
      if (period === 'month') {
        return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
      }
      return true
    })

    const totalRevenue = filtered.reduce((s, o) => s + (o.totalAmount || 0), 0)
    const totalOrders = filtered.length
    const completedOrders = filtered.filter(o => o.status === 'Tayyor' || o.status === 'Bajarildi').length
    const pendingOrders = filtered.filter(o => ['Yangi', 'Jarayonda', 'Kutilmoqda'].includes(o.status)).length
    const cancelledOrders = filtered.filter(o => o.status === 'Bekor' || o.status === 'Rad etildi').length

    const periodLabels = { today: '🌅 Bugun', week: '📅 Haftalik', month: '📆 Oylik', all: '📊 Umumiy' }

    // Kategoriyalar bo'yicha daromad
    const foodCatMap = {}
    foods.forEach(f => { if (f.name) foodCatMap[f.name.toLowerCase()] = f.category })
    const catRevenue = {}
    filtered.forEach(o => {
      (o.items || []).forEach(item => {
        const cat = foodCatMap[(item.name || '').toLowerCase()] || 'Boshqa'
        catRevenue[cat] = (catRevenue[cat] || 0) + (item.price || 0) * (item.quantity || 1)
      })
    })

    // Eng ko'p sotilgan taomlar
    const itemCount = {}
    filtered.forEach(o => {
      (o.items || []).forEach(item => {
        const name = item.name || "Noma'lum"
        itemCount[name] = (itemCount[name] || 0) + (item.quantity || 1)
      })
    })
    const topItems = Object.entries(itemCount)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)

    const lines = [
      `📊 <b>${periodLabels[period] || period} Tahlil</b>\n`,
      `💰 <b>Daromad:</b> ${fmt(totalRevenue)}`,
      `📦 <b>Buyurtmalar:</b> ${totalOrders} ta`,
      `   ✅ Bajarildi: ${completedOrders}`,
      `   ⏳ Kutilmoqda: ${pendingOrders}`,
      `   ❌ Bekor: ${cancelledOrders}`,
    ]

    if (totalOrders > 0) {
      lines.push(`\n📈 <b>O'rtacha buyurtma:</b> ${fmt(totalRevenue / totalOrders)}`)
    }

    if (topItems.length > 0) {
      lines.push(`\n🏆 <b>Eng ko'p sotilgan:</b>`)
      topItems.forEach(([name, count], i) => {
        const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `  ${i + 1}.`
        lines.push(`   ${medal} ${name} — ${count} ta`)
      })
    }

    const catEntries = Object.entries(catRevenue).sort((a, b) => b[1] - a[1])
    if (catEntries.length > 0) {
      lines.push(`\n📂 <b>Kategoriyalar bo'yicha:</b>`)
      catEntries.forEach(([cat, rev]) => {
        const pct = totalRevenue > 0 ? Math.round((rev / totalRevenue) * 100) : 0
        lines.push(`   • ${cat}: ${fmt(rev)} (${pct}%)`)
      })
    }

    // Faol xodimlar
    const activeWorkers = workers.filter(w => w.status).length
    lines.push(`\n👥 <b>Xodimlar:</b> ${workers.length} (${activeWorkers} faol)`)

    const kb = [
      [
        { text: '🌅 Bugun', callback_data: 'analytics:today' },
        { text: '📅 Hafta', callback_data: 'analytics:week' },
      ],
      [
        { text: '📆 Oy', callback_data: 'analytics:month' },
        { text: '📊 Hammasi', callback_data: 'analytics:all' },
      ],
    ]

    await safeSend(chatId, lines.join('\n'), {
      parse_mode: 'HTML',
      reply_markup: { inline_keyboard: kb },
    })
  })
}

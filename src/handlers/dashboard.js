// src/handlers/dashboard.js
// Dashboard — bosh sahifa statistikasi

import { fmt, fmtNum, statusEmoji } from './helpers.js'

export default function registerDashboard(bot, { apiGet, safeSend }) {
  bot.onText(/\/dashboard/, async msg => {
    const chatId = msg.chat.id

    try {
      const orders = await apiGet('/orders')
      const workers = await apiGet('/workers')
      const foods = await apiGet('/foods')
      const branches = await apiGet('/branches')

      // Bugungi buyurtmalar
      const today = new Date()
      const todayOrders = orders.filter(o => {
        const d = new Date(o.createdAt)
        return d.getFullYear() === today.getFullYear() &&
          d.getMonth() === today.getMonth() &&
          d.getDate() === today.getDate()
      })

      // Oylik buyurtmalar
      const monthOrders = orders.filter(o => {
        const d = new Date(o.createdAt)
        return d.getFullYear() === today.getFullYear() &&
          d.getMonth() === today.getMonth()
      })

      const totalRevenue = orders.reduce((s, o) => s + (o.totalAmount || 0), 0)
      const monthRevenue = monthOrders.reduce((s, o) => s + (o.totalAmount || 0), 0)
      const todayRevenue = todayOrders.reduce((s, o) => s + (o.totalAmount || 0), 0)
      const activeWorkers = workers.filter(w => w.status).length
      const activeBranches = branches.filter(b => b.status === 'Faol').length

      // Eng ko'p sotilgan taomlar
      const itemCount = {}
      orders.forEach(o => {
        (o.items || []).forEach(item => {
          const name = item.name || "Noma'lum"
          itemCount[name] = (itemCount[name] || 0) + (item.quantity || 1)
        })
      })
      const topItems = Object.entries(itemCount)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)

      // So'nggi 5 ta buyurtma
      const recentOrders = [...orders]
        .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
        .slice(0, 5)

      const text = [
        `📊 <b>Dashboard</b>\n`,
        `💰 <b>Jami daromad:</b> ${fmt(totalRevenue)}`,
        `📅 <b>Oylik:</b> ${fmt(monthRevenue)} (${monthOrders.length} ta buyurtma)`,
        `🌅 <b>Bugun:</b> ${fmt(todayRevenue)} (${todayOrders.length} ta buyurtma)`,
        ``,
        `📦 <b>Jami buyurtmalar:</b> ${orders.length}`,
        `👥 <b>Xodimlar:</b> ${workers.length} (${activeWorkers} faol)`,
        `🍽 <b>Taomlar:</b> ${foods.length}`,
        `🏢 <b>Filiallar:</b> ${branches.length} (${activeBranches} faol)`,
      ]

      if (topItems.length > 0) {
        text.push(``, `🏆 <b>Eng ko'p sotilgan:</b>`)
        topItems.forEach(([name, count], i) => {
          const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `  ${i + 1}.`
          text.push(`   ${medal} ${name} — ${count} ta`)
        })
      }

      if (recentOrders.length > 0) {
        text.push(``, `📋 <b>So'nggi buyurtmalar:</b>`)
        recentOrders.forEach(o => {
          const emoji = statusEmoji(o.status)
          text.push(`   ${emoji} #${(o.id || '').slice(0, 6)} | ${o.customer || 'Mijoz'} | ${fmt(o.totalAmount)} | ${o.status || '—'}`)
        })
      }

      await safeSend(chatId, text.join('\n'), { parse_mode: 'HTML' })
    } catch (err) {
      console.error('Dashboard xatolik:', err.message)
      await safeSend(chatId, '❌ Dashboard ma\'lumotlarini yuklab bo\'lmadi.')
    }
  })
}

// src/handlers/orders.js
// Buyurtmalarni boshqarish (API orqali)

import { fmt, paginate, pageButtons, statusEmoji } from './helpers.js'

export default function registerOrders(bot, { apiGet, apiPatch, apiDelete, safeSend }) {
  // ─── /orders — buyurtmalar ro'yxati ───
  bot.onText(/\/orders/, async msg => {
    await showOrdersList(msg.chat.id, 1)
  })

  // ─── Callback handler — faqat order-related ni qayta ishlaydi ───
  bot.on('callback_query', async query => {
    const chatId = query.message?.chat.id
    const data = query.data
    if (!chatId || !data) return

    // Faqat order-related callbacklarni qayta ishla
    const handled =
      data.startsWith('orderslist:') ||
      data.startsWith('orderdetail:') ||
      data.startsWith('setstatus:') ||
      data.startsWith('delorder:')
    if (!handled) return

    try { await bot.answerCallbackQuery(query.id) } catch {}

    // ── Sahifalash ──
    if (data.startsWith('orderslist:page:')) {
      const page = parseInt(data.split(':')[2])
      if (!isNaN(page)) await showOrdersList(chatId, page)
      return
    }

    // ── Buyurtma tafsilotlari ──
    if (data.startsWith('orderdetail:')) {
      const orderId = data.split(':')[1]
      let order
      try {
        order = await apiGet(`/orders/${orderId}`)
      } catch {
        return safeSend(chatId, '❌ Buyurtma topilmadi.')
      }

      const items = (order.items || []).map(
        (it, i) => `   ${i + 1}. ${it.name} x${it.quantity} = ${fmt((it.price || 0) * (it.quantity || 1))}`
      ).join('\n')

      const text = [
        `📋 <b>Buyurtma #${(order.id || '').slice(0, 8)}</b>`,
        ``,
        `👤 Mijoz: <b>${order.customer || 'Mijoz'}</b>`,
        `🧑‍💼 Kassa: ${order.cashierName || '—'}`,
        `📅 Sana: ${order.createdAt ? new Date(order.createdAt).toLocaleString('uz-UZ') : '—'}`,
        `${statusEmoji(order.status)} Holat: <b>${order.status || '—'}</b>`,
        ``,
        `🍽 <b>Mahsulotlar:</b>`,
        items || '   (bo\'sh)',
        ``,
        `💰 <b>Jami: ${fmt(order.totalAmount)}</b>`,
      ].join('\n')

      const statusOptions = ['Yangi', 'Jarayonda', 'Kutilmoqda', 'Tayyor', 'Bajarildi', 'Bekor']
      const statusButtons = statusOptions.map(s => ({
        text: `${statusEmoji(s)} ${s}`,
        callback_data: `setstatus:${order.id}:${s}`,
      }))

      const statusRows = []
      for (let i = 0; i < statusButtons.length; i += 2) {
        const row = [statusButtons[i]]
        if (statusButtons[i + 1]) row.push(statusButtons[i + 1])
        statusRows.push(row)
      }
      statusRows.push([{ text: '🗑 O\'chirish', callback_data: `delorder:${order.id}` }])
      statusRows.push([{ text: '⬅️ Orqaga', callback_data: 'orderslist:page:1' }])

      await safeSend(chatId, text, {
        parse_mode: 'HTML',
        reply_markup: { inline_keyboard: statusRows },
      })
      return
    }

    // ── Holat o'zgartirish ──
    if (data.startsWith('setstatus:')) {
      const parts = data.split(':')
      const orderId = parts[1]
      const newStatus = parts.slice(2).join(':')
      try {
        await apiPatch(`/orders/${orderId}`, { status: newStatus })
        await safeSend(chatId, `✅ Buyurtma #${(orderId || '').slice(0, 6)} holati: <b>${newStatus}</b>`, { parse_mode: 'HTML' })
      } catch (err) {
        console.error('Buyurtma holatini o\'zgartirishda xatolik:', err.message)
        await safeSend(chatId, '❌ Buyurtma holatini o\'zgartirib bo\'lmadi.')
      }
      return
    }

    // ── Buyurtma o'chirish tasdiqlash ──
    if (data.startsWith('delorder:') && data.endsWith(':confirm')) {
      const orderId = data.split(':')[1]
      try {
        await apiDelete(`/orders/${orderId}`)
        await safeSend(chatId, `🗑 Buyurtma o'chirildi.`)
      } catch (err) {
        console.error('Buyurtma o\'chirishda xatolik:', err.message)
        await safeSend(chatId, '❌ Buyurtmani o\'chirib bo\'lmadi.')
      }
      return
    }

    // ── Buyurtma o'chirish (tasdiqlash so'rash) ──
    if (data.startsWith('delorder:')) {
      const orderId = data.split(':')[1]
      let order
      try {
        order = await apiGet(`/orders/${orderId}`)
      } catch {
        return safeSend(chatId, '❌ Buyurtma topilmadi.')
      }

      await safeSend(chatId, `⚠️ Buyurtmani o'chirishni xohlaysizmi?\n📋 #${(order.id || '').slice(0, 6)} | ${order.customer || 'Mijoz'}`, {
        reply_markup: {
          inline_keyboard: [[
            { text: '✅ Ha, o\'chirish', callback_data: `delorder:${orderId}:confirm` },
            { text: '❌ Bekor', callback_data: 'noop' },
          ]],
        },
      })
      return
    }
  })

  // ─── Ro'yxatni ko'rsatish ───
  async function showOrdersList(chatId, page) {
    let orders = []
    try {
      orders = await apiGet('/orders')
    } catch (err) {
      console.error('Buyurtmalarni olishda xatolik:', err.message)
      return safeSend(chatId, '❌ Buyurtmalarni yuklab bo\'lmadi.')
    }

    orders = [...orders].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))

    if (orders.length === 0) {
      return safeSend(chatId, '📦 Buyurtmalar mavjud emas.')
    }

    const { items, page: p, totalPages, total } = paginate(orders, page)

    const lines = [`📦 <b>Buyurtmalar</b> (${total} ta)\n`]
    items.forEach((o, i) => {
      const emoji = statusEmoji(o.status)
      const date = o.createdAt ? new Date(o.createdAt).toLocaleString('uz-UZ', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—'
      lines.push(
        `${(p - 1) * 8 + i + 1}. ${emoji} <b>#${(o.id || '').slice(0, 6)}</b>\n` +
        `   👤 ${o.customer || 'Mijoz'} | 💰 ${fmt(o.totalAmount)}\n` +
        `   📅 ${date} | ${o.status || '—'}`
      )
    })

    const kb = []
    items.forEach(o => {
      kb.push([{
        text: `📋 #${(o.id || '').slice(0, 6)} | ${o.customer || 'Mijoz'}`,
        callback_data: `orderdetail:${o.id}`,
      }])
    })

    if (totalPages > 1) {
      kb.push(pageButtons('orderslist', p, totalPages))
    }

    await safeSend(chatId, lines.join('\n'), {
      parse_mode: 'HTML',
      reply_markup: { inline_keyboard: kb },
    })
  }
}

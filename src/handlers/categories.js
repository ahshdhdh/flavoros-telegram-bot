// src/handlers/categories.js
// Kategoriyalarni boshqarish — CRUD (API orqali)

import { statusEmoji, paginate, pageButtons } from './helpers.js'

export default function registerCategories(bot, { apiGet, apiPost, apiPatch, apiDelete, safeSend }) {
  // ─── /categories — kategoriyalar ro'yxati ───
  bot.onText(/\/categories/, async msg => {
    await showCategoriesList(msg.chat.id, 1)
  })

  // ─── /addcategory — yangi kategoriya ───
  bot.onText(/\/addcategory/, async msg => {
    const chatId = msg.chat.id
    await safeSend(chatId, `➕ <b>Yangi kategoriya</b>\n\nKategoriya nomini kiriting:`, { parse_mode: 'HTML' })

    bot.once('message', async catMsg => {
      if (catMsg.text?.startsWith('/')) return
      const name = catMsg.text?.trim()
      if (!name) return safeSend(chatId, '❌ Nom kiritilmadi.')

      let categories = []
      try {
        categories = await apiGet('/category')
      } catch {
        categories = []
      }
      const exists = categories.find(c => (c.name || c).toLowerCase() === name.toLowerCase())
      if (exists) return safeSend(chatId, `❌ "${name}" allaqachon mavjud.`)

      const newCat = { id: String(Date.now().toString(36)), name, status: 'Faol' }
      try {
        await apiPost('/category', newCat)
        await safeSend(chatId, `✅ Kategoriya qo'shildi: <b>${name}</b>`, { parse_mode: 'HTML' })
      } catch (err) {
        console.error('Kategoriya qo\'shishda xatolik:', err.message)
        await safeSend(chatId, '❌ Kategoriya qo\'shishda xatolik yuz berdi.')
      }
    })
  })

  // ─── Callback handler — faqat category-related ───
  bot.on('callback_query', async query => {
    const chatId = query.message?.chat.id
    const data = query.data
    if (!chatId || !data) return

    const handled =
      data.startsWith('catslist:') ||
      data.startsWith('editcat:') ||
      data.startsWith('togglecat:') ||
      data.startsWith('delcat:')
    if (!handled) return

    try { await bot.answerCallbackQuery(query.id) } catch {}

    // ── Sahifalash ──
    if (data.startsWith('catslist:page:')) {
      const page = parseInt(data.split(':')[2])
      if (!isNaN(page)) await showCategoriesList(chatId, page)
      return
    }

    // ── Kategoriya tahrirlash ──
    if (data.startsWith('editcat:')) {
      const catId = data.split(':')[1]
      let cat
      try {
        cat = await apiGet(`/category/${catId}`)
      } catch {
        return safeSend(chatId, '❌ Kategoriya topilmadi.')
      }

      await safeSend(chatId, `✏️ <b>${cat.name}</b>\n\nYangi nom kiriting:`, {
        parse_mode: 'HTML',
        reply_markup: {
          inline_keyboard: [
            [
              { text: cat.status === 'Faol' ? '🔴 Nofaol' : '🟢 Faol', callback_data: `togglecat:${catId}` },
            ],
            [
              { text: '🗑 O\'chirish', callback_data: `delcat:${catId}` },
              { text: '❌ Bekor', callback_data: 'noop' },
            ],
          ],
        },
      })

      bot.once('message', async fieldMsg => {
        if (fieldMsg.text?.startsWith('/')) return
        const val = fieldMsg.text?.trim()
        if (!val) return

        try {
          await apiPatch(`/category/${catId}`, { name: val })
          await safeSend(chatId, `✅ Yangilandi: <b>${val}</b>`, { parse_mode: 'HTML' })
        } catch (err) {
          console.error('Kategoriya yangilashda xatolik:', err.message)
          await safeSend(chatId, '❌ Kategoriya yangilashda xatolik yuz berdi.')
        }
      })
      return
    }

    // ── Kategoriya status ──
    if (data.startsWith('togglecat:')) {
      const catId = data.split(':')[1]
      let cat
      try {
        cat = await apiGet(`/category/${catId}`)
      } catch {
        return safeSend(chatId, '❌ Kategoriya topilmadi.')
      }

      const newStatus = cat.status === 'Faol' ? 'Nofaol' : 'Faol'
      try {
        await apiPatch(`/category/${catId}`, { status: newStatus })
        await safeSend(chatId, `✅ ${cat.name} — ${newStatus === 'Faol' ? '🟢 Faol' : '🔴 Nofaol'}`)
      } catch (err) {
        console.error('Kategoriya status o\'zgartirishda xatolik:', err.message)
        await safeSend(chatId, '❌ Kategoriya statusini o\'zgartirib bo\'lmadi.')
      }
      return
    }

    // ── Kategoriya o'chirish tasdiqlash ──
    if (data.startsWith('delcat:') && data.endsWith(':confirm')) {
      const catId = data.split(':')[1]
      let cat
      try {
        cat = await apiGet(`/category/${catId}`)
      } catch {
        return safeSend(chatId, '❌ Kategoriya topilmadi.')
      }

      const name = cat.name
      try {
        await apiDelete(`/category/${catId}`)
        await safeSend(chatId, `🗑 <b>"${name}"</b> o'chirildi.`, { parse_mode: 'HTML' })
      } catch (err) {
        console.error('Kategoriya o\'chirishda xatolik:', err.message)
        await safeSend(chatId, '❌ Kategoriya o\'chirishda xatolik yuz berdi.')
      }
      return
    }

    // ── Kategoriya o'chirish (tasdiqlash so'rash) ──
    if (data.startsWith('delcat:')) {
      const catId = data.split(':')[1]
      let cat
      try {
        cat = await apiGet(`/category/${catId}`)
      } catch {
        return safeSend(chatId, '❌ Kategoriya topilmadi.')
      }

      await safeSend(chatId, `⚠️ <b>"${cat.name}"</b> kategoriyasini o'chirishni xohlaysizmi?`, {
        parse_mode: 'HTML',
        reply_markup: {
          inline_keyboard: [[
            { text: '✅ Ha, o\'chirish', callback_data: `delcat:${catId}:confirm` },
            { text: '❌ Bekor', callback_data: 'noop' },
          ]],
        },
      })
      return
    }
  })

  // ─── Ro'yxatni ko'rsatish ───
  async function showCategoriesList(chatId, page) {
    let categories = []
    try {
      categories = await apiGet('/category')
    } catch (err) {
      console.error('Kategoriyalarni olishda xatolik:', err.message)
      return safeSend(chatId, '❌ Kategoriyalarni yuklab bo\'lmadi.')
    }

    if (categories.length === 0) {
      return safeSend(chatId, '📂 Kategoriyalar mavjud emas.\n\n➕ Yangi qo\'shish: /addcategory')
    }

    const { items, page: p, totalPages, total } = paginate(categories, page)

    const lines = [`📂 <b>Kategoriyalar</b> (${total} ta)\n`]
    items.forEach((c, i) => {
      const emoji = statusEmoji(c.status)
      lines.push(`${(p - 1) * 8 + i + 1}. ${emoji} <b>${c.name || c}</b>`)
    })

    const kb = []
    items.forEach(c => {
      kb.push([
        { text: `✏️ ${c.name || c}`, callback_data: `editcat:${c.id}` },
        { text: `🗑`, callback_data: `delcat:${c.id}` },
      ])
    })

    if (totalPages > 1) {
      kb.push(pageButtons('catslist', p, totalPages))
    }

    kb.push([{ text: '➕ Yangi kategoriya', callback_data: 'addcat_cmd' }])

    await safeSend(chatId, lines.join('\n'), {
      parse_mode: 'HTML',
      reply_markup: { inline_keyboard: kb },
    })
  }
}

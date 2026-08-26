// src/handlers/foods.js
// Taomlarni boshqarish — CRUD (API orqali)

import { fmt, paginate, pageButtons } from './helpers.js'

export default function registerFoods(bot, { apiGet, apiPost, apiPatch, apiDelete, safeSend }) {
  // ─── /foods — taomlar ro'yxati ───
  bot.onText(/\/foods/, async msg => {
    await showFoodsList(msg.chat.id, 1)
  })

  // ─── /addfood — yangi taom qo'shish ───
  bot.onText(/\/addfood/, async msg => {
    const chatId = msg.chat.id
    await bot.sendMessage(
      chatId,
      `➕ <b>Yangi taom qo'shish</b>\n\nTaom nomini kiriting:`,
      { parse_mode: 'HTML' }
    )
    bot.once('message', async addMsg => {
      if (addMsg.text?.startsWith('/')) return
      const foodName = addMsg.text?.trim()
      if (!foodName) return safeSend(chatId, '❌ Nom kiritilmadi.')

      let categories = []
      try {
        categories = await apiGet('/category')
      } catch {
        categories = []
      }
      const catButtons = categories.map(c => [{ text: c.name || c, callback_data: `addfood:${foodName}|cat|${c.name || c}` }])
      if (categories.length === 0) {
        catButtons.push([{ text: 'Kategoriya yo\'q — davom etish', callback_data: `addfood:${foodName}|cat|Boshqa` }])
      }

      await safeSend(chatId, `🍽 Taom: <b>${foodName}</b>\n\nKategoriya tanlang:`, {
        parse_mode: 'HTML',
        reply_markup: { inline_keyboard: catButtons },
      })
    })
  })

  // ─── Callback handler — faqat food-related ni qayta ishlaydi ───
  bot.on('callback_query', async query => {
    const chatId = query.message?.chat.id
    const data = query.data
    if (!chatId || !data) return

    const handled =
      data.startsWith('foods:') ||
      data.startsWith('addfood:') ||
      data.startsWith('editfood:') ||
      data.startsWith('delfood:')
    if (!handled) return

    try { await bot.answerCallbackQuery(query.id) } catch {}

    // ── Sahifalash ──
    if (data.startsWith('foods:page:')) {
      const page = parseInt(data.split(':')[2])
      if (!isNaN(page)) await showFoodsList(chatId, page)
      return
    }

    // ── Taom qo'shish jarayoni: kategoriya tanlash ──
    if (data.startsWith('addfood:') && data.includes('|cat|')) {
      const catIdx = data.indexOf('|cat|')
      const foodName = data.slice(8, catIdx)
      const category = data.slice(catIdx + 5) || 'Boshqa'

      await safeSend(chatId, `🍽 <b>${foodName}</b> (${category})\n\nNarxini kiriting (so'm):`, { parse_mode: 'HTML' })
      bot.once('message', async priceMsg => {
        if (priceMsg.text?.startsWith('/')) return
        const price = parseInt(priceMsg.text?.trim(), 10)
        if (!price || price <= 0) return safeSend(chatId, '❌ Noto\'g\'ri narx.')

        const newFood = {
          id: String(Date.now().toString(36)),
          name: foodName,
          category,
          price: String(price),
          photo: '',
        }
        try {
          await apiPost('/foods', newFood)
          await safeSend(chatId, `✅ <b>${foodName}</b> qo'shildi!\n💰 Narx: ${fmt(price)}\n📂 Kategoriya: ${category}`, { parse_mode: 'HTML' })
        } catch (err) {
          console.error('Taom qo\'shishda xatolik:', err.message)
          await safeSend(chatId, '❌ Taom qo\'shishda xatolik yuz berdi.')
        }
      })
      return
    }

    // ── Taom tahrirlash: maydon tanlash ──
    if (data.startsWith('editfood:') && data.split(':').length === 3) {
      const [, foodId, field] = data.split(':')
      let food
      try {
        food = await apiGet(`/foods/${foodId}`)
      } catch {
        return safeSend(chatId, '❌ Taom topilmadi.')
      }

      const fieldLabels = { name: 'Yangi nom', category: 'Yangi kategoriya', price: 'Yangi narx (so\'m)' }
      await safeSend(chatId, `✏️ <b>${food.name}</b> — ${fieldLabels[field] || field} kiriting:`, { parse_mode: 'HTML' })

      bot.once('message', async fieldMsg => {
        if (fieldMsg.text?.startsWith('/')) return
        const val = fieldMsg.text?.trim()
        if (!val) return safeSend(chatId, '❌ Qiymat kiritilmadi.')

        const updateData = {}
        updateData[field] = field === 'price' ? String(parseInt(val, 10) || food.price) : val
        try {
          await apiPatch(`/foods/${foodId}`, updateData)
          await safeSend(chatId, `✅ Yangilandi!\n🍽 ${food.name}\n📂 ${food.category}\n💰 ${fmt(food.price)}`, { parse_mode: 'HTML' })
        } catch (err) {
          console.error('Taom yangilashda xatolik:', err.message)
          await safeSend(chatId, '❌ Taom yangilashda xatolik yuz berdi.')
        }
      })
      return
    }

    // ── Taom tahrirlash ──
    if (data.startsWith('editfood:')) {
      const foodId = data.split(':')[1]
      let food
      try {
        food = await apiGet(`/foods/${foodId}`)
      } catch {
        return safeSend(chatId, '❌ Taom topilmadi.')
      }

      const text = [
        `✏️ <b>Tahrirlash:</b> ${food.name}`,
        `📂 Kategoriya: ${food.category || 'Boshqa'}`,
        `💰 Narx: ${fmt(food.price)}`,
        ``,
        `Qaysi maydonni o'zgartirasiz?`,
      ].join('\n')

      await safeSend(chatId, text, {
        parse_mode: 'HTML',
        reply_markup: {
          inline_keyboard: [
            [{ text: '📝 Nom', callback_data: `editfood:${foodId}:name` }],
            [{ text: '📂 Kategoriya', callback_data: `editfood:${foodId}:category` }],
            [{ text: '💰 Narx', callback_data: `editfood:${foodId}:price` }],
            [{ text: '❌ Bekor qilish', callback_data: 'noop' }],
          ],
        },
      })
      return
    }

    // ── Taom o'chirish tasdiqlash ──
    if (data.startsWith('delfood:') && data.endsWith(':confirm')) {
      const foodId = data.split(':')[1]
      let food
      try {
        food = await apiGet(`/foods/${foodId}`)
      } catch {
        return safeSend(chatId, '❌ Taom topilmadi.')
      }

      const name = food.name
      try {
        await apiDelete(`/foods/${foodId}`)
        await safeSend(chatId, `🗑 <b>"${name}"</b> o'chirildi.`, { parse_mode: 'HTML' })
      } catch (err) {
        console.error('Taom o\'chirishda xatolik:', err.message)
        await safeSend(chatId, '❌ Taom o\'chirishda xatolik yuz berdi.')
      }
      return
    }

    // ── Taom o'chirish (tasdiqlash so'rash) ──
    if (data.startsWith('delfood:')) {
      const foodId = data.split(':')[1]
      let food
      try {
        food = await apiGet(`/foods/${foodId}`)
      } catch {
        return safeSend(chatId, '❌ Taom topilmadi.')
      }

      await safeSend(chatId, `⚠️ <b>"${food.name}"</b> ni o'chirishni xohlaysizmi?`, {
        parse_mode: 'HTML',
        reply_markup: {
          inline_keyboard: [
            [
              { text: '✅ Ha, o\'chirish', callback_data: `delfood:${foodId}:confirm` },
              { text: '❌ Bekor', callback_data: 'noop' },
            ],
          ],
        },
      })
      return
    }
  })

  // ─── Ro'yxatni ko'rsatish ───
  async function showFoodsList(chatId, page) {
    let foods = []
    try {
      foods = await apiGet('/foods')
    } catch (err) {
      console.error('Taomlarni olishda xatolik:', err.message)
      return safeSend(chatId, '❌ Taomlarni yuklab bo\'lmadi.')
    }

    if (foods.length === 0) {
      return safeSend(chatId, '🍽 Taomlar mavjud emas.\n\n➕ Yangi qo\'shish: /addfood')
    }

    const { items, page: p, totalPages, total } = paginate(foods, page)

    const lines = [`🍽 <b>Taomlar</b> (${total} ta)\n`]
    items.forEach((f, i) => {
      lines.push(`${(p - 1) * 8 + i + 1}. <b>${f.name}</b> — ${fmt(f.price)}\n   📂 ${f.category || 'Boshqa'}`)
    })

    const kb = []
    items.forEach(f => {
      kb.push([
        { text: `✏️ ${f.name}`, callback_data: `editfood:${f.id}` },
        { text: `🗑`, callback_data: `delfood:${f.id}` },
      ])
    })

    if (totalPages > 1) {
      kb.push(pageButtons('foods', p, totalPages))
    }

    kb.push([{ text: '➕ Yangi taom', callback_data: 'addfood_cmd' }])

    await safeSend(chatId, lines.join('\n'), {
      parse_mode: 'HTML',
      reply_markup: { inline_keyboard: kb },
    })
  }
}

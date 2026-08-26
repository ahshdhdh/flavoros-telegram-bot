// src/handlers/branches.js
// Filiallarni boshqarish — CRUD (API orqali)

import { fmt, statusEmoji, paginate, pageButtons } from './helpers.js'

export default function registerBranches(bot, { apiGet, apiPost, apiPatch, apiDelete, safeSend }) {
  // ─── /branches — filiallar ro'yxati ───
  bot.onText(/\/branches/, async msg => {
    await showBranchesList(msg.chat.id, 1)
  })

  // ─── /addbranch — yangi filial ───
  bot.onText(/\/addbranch/, async msg => {
    const chatId = msg.chat.id
    await safeSend(chatId, `➕ <b>Yangi filial qo'shish</b>\n\nFilial nomini kiriting:`, { parse_mode: 'HTML' })

    const state = { step: 'name' }
    const form = {}

    // Named function — removeListener to'g'ri ishlaydi
    const handler = async function addBranchHandler(bMsg) {
      if (bMsg.text?.startsWith('/')) {
        bot.removeListener('message', handler)
        return
      }
      const val = bMsg.text?.trim()
      if (!val) return safeSend(chatId, '❌ Qiymat kiritilmadi.')

      switch (state.step) {
        case 'name':
          form.name = val
          state.step = 'address'
          await safeSend(chatId, `📍 Manzil:`)
          break
        case 'address':
          form.address = val
          state.step = 'phone'
          await safeSend(chatId, `📞 Telefon:`)
          break
        case 'phone':
          form.phone = val
          state.step = 'email'
          await safeSend(chatId, `📧 Email:`)
          break
        case 'email':
          form.email = val
          form.openTime = '09:00'
          form.closeTime = '22:00'
          form.status = 'Faol'

          const newBranch = { id: String(Date.now().toString(36)), ...form }

          bot.removeListener('message', handler)
          try {
            await apiPost('/branches', newBranch)
            await safeSend(chatId,
              `✅ <b>Filial qo'shildi!</b>\n\n🏢 ${form.name}\n📍 ${form.address}\n📞 ${form.phone}\n📧 ${form.email}\n⏰ ${form.openTime} — ${form.closeTime}`,
              { parse_mode: 'HTML' }
            )
          } catch (err) {
            console.error('Filial qo\'shishda xatolik:', err.message)
            await safeSend(chatId, '❌ Filial qo\'shishda xatolik yuz berdi.')
          }
          break
      }
    }

    bot.on('message', handler)
  })

  // ─── Callback handler — faqat branch-related ───
  bot.on('callback_query', async query => {
    const chatId = query.message?.chat.id
    const data = query.data
    if (!chatId || !data) return

    const handled =
      data.startsWith('brancheslist:') ||
      data.startsWith('editbranch:') ||
      data.startsWith('togglebranch:') ||
      data.startsWith('delbranch:')
    if (!handled) return

    try { await bot.answerCallbackQuery(query.id) } catch {}

    // ── Sahifalash ──
    if (data.startsWith('brancheslist:page:')) {
      const page = parseInt(data.split(':')[2])
      if (!isNaN(page)) await showBranchesList(chatId, page)
      return
    }

    // ── Filial tahrirlash: maydon ──
    if (data.startsWith('editbranch:') && data.split(':').length === 3) {
      const [, bId, field] = data.split(':')
      let b
      try {
        b = await apiGet(`/branches/${bId}`)
      } catch {
        return safeSend(chatId, '❌ Filial topilmadi.')
      }

      const labels = { name: 'Nom', address: 'Manzil', phone: 'Telefon', email: 'Email', openTime: 'Boshlanish vaqti', closeTime: 'Tugash vaqti' }
      await safeSend(chatId, `✏️ <b>${b.name}</b> — yangi ${labels[field] || field}:`, { parse_mode: 'HTML' })

      bot.once('message', async fieldMsg => {
        if (fieldMsg.text?.startsWith('/')) return
        const val = fieldMsg.text?.trim()
        if (!val) return safeSend(chatId, '❌ Qiymat kiritilmadi.')

        const updateData = {}
        updateData[field] = val
        try {
          await apiPatch(`/branches/${bId}`, updateData)
          await safeSend(chatId, `✅ Yangilandi!\n🏢 ${b.name}\n${labels[field]}: ${b[field]}`, { parse_mode: 'HTML' })
        } catch (err) {
          console.error('Filial yangilashda xatolik:', err.message)
          await safeSend(chatId, '❌ Filial yangilashda xatolik yuz berdi.')
        }
      })
      return
    }

    // ── Filial tahrirlash ──
    if (data.startsWith('editbranch:')) {
      const bId = data.split(':')[1]
      let b
      try {
        b = await apiGet(`/branches/${bId}`)
      } catch {
        return safeSend(chatId, '❌ Filial topilmadi.')
      }

      const text = [
        `🏢 <b>${b.name}</b>`,
        `📍 ${b.address || '—'}`,
        `📞 ${b.phone || '—'}`,
        `📧 ${b.email || '—'}`,
        `⏰ ${b.openTime || '09:00'} — ${b.closeTime || '22:00'}`,
        `${statusEmoji(b.status)} ${b.status || '—'}`,
        ``,
        `Qaysi maydonni o'zgartirasiz?`,
      ].join('\n')

      await safeSend(chatId, text, {
        parse_mode: 'HTML',
        reply_markup: {
          inline_keyboard: [
            [{ text: '📝 Nom', callback_data: `editbranch:${bId}:name` }, { text: '📍 Manzil', callback_data: `editbranch:${bId}:address` }],
            [{ text: '📞 Telefon', callback_data: `editbranch:${bId}:phone` }, { text: '📧 Email', callback_data: `editbranch:${bId}:email` }],
            [{ text: '⏰ Boshlanish', callback_data: `editbranch:${bId}:openTime` }, { text: '⏰ Tugash', callback_data: `editbranch:${bId}:closeTime` }],
            [{ text: b.status === 'Faol' ? '🔴 Nofaol' : '🟢 Faol', callback_data: `togglebranch:${bId}` }],
            [{ text: '🗑 O\'chirish', callback_data: `delbranch:${bId}` }],
            [{ text: '❌ Bekor', callback_data: 'noop' }],
          ],
        },
      })
      return
    }

    // ── Filial status ──
    if (data.startsWith('togglebranch:')) {
      const bId = data.split(':')[1]
      let b
      try {
        b = await apiGet(`/branches/${bId}`)
      } catch {
        return safeSend(chatId, '❌ Filial topilmadi.')
      }

      const newStatus = b.status === 'Faol' ? 'Nofaol' : 'Faol'
      try {
        await apiPatch(`/branches/${bId}`, { status: newStatus })
        await safeSend(chatId, `✅ ${b.name} — ${newStatus === 'Faol' ? '🟢 Faol' : '🔴 Nofaol'}`)
      } catch (err) {
        console.error('Filial status o\'zgartirishda xatolik:', err.message)
        await safeSend(chatId, '❌ Filial statusini o\'zgartirib bo\'lmadi.')
      }
      return
    }

    // ── Filial o'chirish tasdiqlash ──
    if (data.startsWith('delbranch:') && data.endsWith(':confirm')) {
      const bId = data.split(':')[1]
      let b
      try {
        b = await apiGet(`/branches/${bId}`)
      } catch {
        return safeSend(chatId, '❌ Filial topilmadi.')
      }

      const name = b.name
      try {
        await apiDelete(`/branches/${bId}`)
        await safeSend(chatId, `🗑 <b>"${name}"</b> o'chirildi.`, { parse_mode: 'HTML' })
      } catch (err) {
        console.error('Filial o\'chirishda xatolik:', err.message)
        await safeSend(chatId, '❌ Filial o\'chirishda xatolik yuz berdi.')
      }
      return
    }

    // ── Filial o'chirish (tasdiqlash so'rash) ──
    if (data.startsWith('delbranch:')) {
      const bId = data.split(':')[1]
      let b
      try {
        b = await apiGet(`/branches/${bId}`)
      } catch {
        return safeSend(chatId, '❌ Filial topilmadi.')
      }

      await safeSend(chatId, `⚠️ <b>"${b.name}"</b> filialini o'chirishni xohlaysizmi?`, {
        parse_mode: 'HTML',
        reply_markup: {
          inline_keyboard: [[
            { text: '✅ Ha, o\'chirish', callback_data: `delbranch:${bId}:confirm` },
            { text: '❌ Bekor', callback_data: 'noop' },
          ]],
        },
      })
      return
    }
  })

  // ─── Ro'yxatni ko'rsatish ───
  async function showBranchesList(chatId, page) {
    let branches = []
    try {
      branches = await apiGet('/branches')
    } catch (err) {
      console.error('Filiallarni olishda xatolik:', err.message)
      return safeSend(chatId, '❌ Filiallarni yuklab bo\'lmadi.')
    }

    if (branches.length === 0) {
      return safeSend(chatId, '🏢 Filiallar mavjud emas.\n\n➕ Yangi qo\'shish: /addbranch')
    }

    const { items, page: p, totalPages, total } = paginate(branches, page)

    const lines = [`🏢 <b>Filiallar</b> (${total} ta)\n`]
    items.forEach((b, i) => {
      const emoji = statusEmoji(b.status)
      lines.push(
        `${(p - 1) * 8 + i + 1}. ${emoji} <b>${b.name}</b>\n` +
        `   📍 ${b.address || '—'} | 📞 ${b.phone || '—'}\n` +
        `   ⏰ ${b.openTime || '09:00'} — ${b.closeTime || '22:00'}`
      )
    })

    const kb = []
    items.forEach(b => {
      kb.push([
        { text: `✏️ ${b.name}`, callback_data: `editbranch:${b.id}` },
        { text: `🗑`, callback_data: `delbranch:${b.id}` },
      ])
    })

    if (totalPages > 1) {
      kb.push(pageButtons('brancheslist', p, totalPages))
    }

    kb.push([{ text: '➕ Yangi filial', callback_data: 'addbranch_cmd' }])

    await safeSend(chatId, lines.join('\n'), {
      parse_mode: 'HTML',
      reply_markup: { inline_keyboard: kb },
    })
  }
}

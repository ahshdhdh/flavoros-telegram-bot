// src/handlers/workers.js
// Xodimlarni boshqarish — CRUD (API orqali)

import { fmt, fmtNum, paginate, pageButtons, statusEmoji } from './helpers.js'

const ROLE_LABELS = {
  chief: 'Bosh oshpaz', waiter: 'Ofitsiant', chef: 'Oshpaz',
  manager: 'Menejer', cashier: 'Kassir', delivery: 'Yetkazuvchi',
  cleaner: 'Tozalovchi',
}

export default function registerWorkers(bot, { apiGet, apiPost, apiPatch, apiDelete, safeSend }) {
  // ─── /workers — xodimlar ro'yxati ───
  bot.onText(/\/workers/, async msg => {
    await showWorkersList(msg.chat.id, 1)
  })

  // ─── /addworker — yangi xodim ───
  bot.onText(/\/addworker/, async msg => {
    const chatId = msg.chat.id
    await safeSend(chatId,
      `➕ <b>Yangi xodim qo'shish</b>\n\nIsmni kiriting:`,
      { parse_mode: 'HTML' }
    )

    const state = { step: 'firstname' }
    const form = {}

    // Named function — removeListener to'g'ri ishlaydi
    const handler = async function addWorkerHandler(wMsg) {
      if (wMsg.text?.startsWith('/')) {
        bot.removeListener('message', handler)
        return
      }
      const val = wMsg.text?.trim()
      if (!val) return safeSend(chatId, '❌ Qiymat kiritilmadi.')

      switch (state.step) {
        case 'firstname':
          form.firstname = val
          state.step = 'lastname'
          await safeSend(chatId, `👤 Familiya:`)
          break
        case 'lastname':
          form.lastname = val
          state.step = 'email'
          await safeSend(chatId, `📧 Email:`)
          break
        case 'email':
          form.email = val
          state.step = 'password'
          await safeSend(chatId, `🔒 Parol:`)
          break
        case 'password':
          form.password = val
          state.step = 'phone'
          await safeSend(chatId, `📞 Telefon (masalan: +998901234567):`)
          break
        case 'phone':
          form.phone = val
          state.step = 'role'
          const roles = Object.entries(ROLE_LABELS).map(([k, v]) => `- <b>${k}</b> — ${v}`).join('\n')
          await safeSend(chatId, `👔 Lavozim:\n${roles}\n\nLavozim kodini kiriting:`, { parse_mode: 'HTML' })
          break
        case 'role':
          form.role = ROLE_LABELS[val] ? val : 'waiter'
          state.step = 'branch'
          let branches = []
          try {
            branches = await apiGet('/branches')
          } catch {
            branches = []
          }
          if (branches.length > 0) {
            const bText = branches.map((b, i) => `${i + 1}. ${b.name}`).join('\n')
            await safeSend(chatId, `🏢 Filial:\n${bText}\n\nRaqamni kiriting:`)
          } else {
            form.branch = ''
            state.step = 'salary'
            await safeSend(chatId, `💰 Oylik maosh (so'm):`)
          }
          break
        case 'branch': {
          let brs = []
          try {
            brs = await apiGet('/branches')
          } catch {
            brs = []
          }
          const idx = parseInt(val, 10) - 1
          form.branch = brs[idx]?.name || val
          state.step = 'salary'
          await safeSend(chatId, `💰 Oylik maosh (so'm):`)
          break
        }
        case 'salary':
          form.fixSalary = String(parseInt(val, 10) || 0)
          form.age = ''
          form.gender = 'male'
          form.workTimeStart = '09:00'
          form.workTimeEnd = '18:00'
          form.status = true

          const newWorker = {
            id: String(Date.now().toString(36)),
            ...form,
          }

          bot.removeListener('message', handler)
          try {
            await apiPost('/workers', newWorker)
            await safeSend(chatId,
              `✅ <b>Xodim qo'shildi!</b>\n\n👤 ${form.firstname} ${form.lastname}\n📧 ${form.email}\n👔 ${ROLE_LABELS[form.role] || form.role}\n🏢 ${form.branch || '—'}\n💰 ${fmt(form.fixSalary)}`,
              { parse_mode: 'HTML' }
            )
          } catch (err) {
            console.error('Xodim qo\'shishda xatolik:', err.message)
            await safeSend(chatId, '❌ Xodim qo\'shishda xatolik yuz berdi.')
          }
          break
      }
    }

    bot.on('message', handler)
  })

  // ─── Callback handler — faqat worker-related ───
  bot.on('callback_query', async query => {
    const chatId = query.message?.chat.id
    const data = query.data
    if (!chatId || !data) return

    const handled =
      data.startsWith('workers:') ||
      data.startsWith('editworker:') ||
      data.startsWith('toggleworker:') ||
      data.startsWith('delworker:')
    if (!handled) return

    try { await bot.answerCallbackQuery(query.id) } catch {}

    // ── Sahifalash ──
    if (data.startsWith('workers:page:')) {
      const page = parseInt(data.split(':')[2])
      if (!isNaN(page)) await showWorkersList(chatId, page)
      return
    }

    // ── Xodim tahrirlash: maydon tanlash ──
    if (data.startsWith('editworker:') && data.split(':').length === 3) {
      const [, wId, field] = data.split(':')
      let w
      try {
        w = await apiGet(`/workers/${wId}`)
      } catch {
        return safeSend(chatId, '❌ Xodim topilmadi.')
      }

      const labels = { firstname: 'Ism', lastname: 'Familiya', email: 'Email', phone: 'Telefon', role: 'Lavozim', branch: 'Filial', fixSalary: 'Maosh (so\'m)' }
      await safeSend(chatId, `✏️ <b>${w.firstname} ${w.lastname}</b> — yangi ${labels[field] || field}:`, { parse_mode: 'HTML' })

      bot.once('message', async fieldMsg => {
        if (fieldMsg.text?.startsWith('/')) return
        const val = fieldMsg.text?.trim()
        if (!val) return safeSend(chatId, '❌ Qiymat kiritilmadi.')

        const updateData = {}
        if (field === 'role') {
          updateData[field] = ROLE_LABELS[val] ? val : val
        } else if (field === 'fixSalary') {
          updateData[field] = String(parseInt(val, 10) || 0)
        } else {
          updateData[field] = val
        }
        try {
          await apiPatch(`/workers/${wId}`, updateData)
          await safeSend(chatId, `✅ Yangilandi!\n👤 ${w.firstname} ${w.lastname}\n${labels[field]}: ${w[field]}`, { parse_mode: 'HTML' })
        } catch (err) {
          console.error('Xodim yangilashda xatolik:', err.message)
          await safeSend(chatId, '❌ Xodim yangilashda xatolik yuz berdi.')
        }
      })
      return
    }

    // ── Xodim tahrirlash ──
    if (data.startsWith('editworker:')) {
      const wId = data.split(':')[1]
      let w
      try {
        w = await apiGet(`/workers/${wId}`)
      } catch {
        return safeSend(chatId, '❌ Xodim topilmadi.')
      }

      const text = [
        `✏️ <b>${w.firstname} ${w.lastname}</b>`,
        `📧 ${w.email}`,
        `📞 ${w.phone || '—'}`,
        `👔 ${ROLE_LABELS[w.role] || w.role || '—'}`,
        `🏢 ${w.branch || '—'}`,
        `💰 ${fmt(w.fixSalary)}`,
        `${statusEmoji(w.status ? 'Faol' : 'Nofaol')} ${w.status ? 'Faol' : 'Nofaol'}`,
        ``,
        `Qaysi maydonni o'zgartirasiz?`,
      ].join('\n')

      await safeSend(chatId, text, {
        parse_mode: 'HTML',
        reply_markup: {
          inline_keyboard: [
            [{ text: '📝 Ism', callback_data: `editworker:${wId}:firstname` }, { text: '📝 Familiya', callback_data: `editworker:${wId}:lastname` }],
            [{ text: '📧 Email', callback_data: `editworker:${wId}:email` }, { text: '📞 Telefon', callback_data: `editworker:${wId}:phone` }],
            [{ text: '👔 Lavozim', callback_data: `editworker:${wId}:role` }, { text: '🏢 Filial', callback_data: `editworker:${wId}:branch` }],
            [{ text: '💰 Maosh', callback_data: `editworker:${wId}:fixSalary` }],
            [{ text: w.status ? '🔴 Nofaol qilish' : '🟢 Faol qilish', callback_data: `toggleworker:${wId}` }],
            [{ text: '❌ Bekor', callback_data: 'noop' }],
          ],
        },
      })
      return
    }

    // ── Xodim status o'zgartirish ──
    if (data.startsWith('toggleworker:')) {
      const wId = data.split(':')[1]
      let w
      try {
        w = await apiGet(`/workers/${wId}`)
      } catch {
        return safeSend(chatId, '❌ Xodim topilmadi.')
      }

      try {
        await apiPatch(`/workers/${wId}`, { status: !w.status })
        await safeSend(chatId, `✅ ${w.firstname} ${w.lastname} — ${!w.status ? '🟢 Faol' : '🔴 Nofaol'}`, { parse_mode: 'HTML' })
      } catch (err) {
        console.error('Xodim status o\'zgartirishda xatolik:', err.message)
        await safeSend(chatId, '❌ Xodim statusini o\'zgartirib bo\'lmadi.')
      }
      return
    }

    // ── Xodim o'chirish tasdiqlash ──
    if (data.startsWith('delworker:') && data.endsWith(':confirm')) {
      const wId = data.split(':')[1]
      let w
      try {
        w = await apiGet(`/workers/${wId}`)
      } catch {
        return safeSend(chatId, '❌ Xodim topilmadi.')
      }

      const name = `${w.firstname} ${w.lastname}`
      try {
        await apiDelete(`/workers/${wId}`)
        await safeSend(chatId, `🗑 <b>"${name}"</b> o'chirildi.`, { parse_mode: 'HTML' })
      } catch (err) {
        console.error('Xodim o\'chirishda xatolik:', err.message)
        await safeSend(chatId, '❌ Xodim o\'chirishda xatolik yuz berdi.')
      }
      return
    }

    // ── Xodim o'chirish (tasdiqlash so'rash) ──
    if (data.startsWith('delworker:')) {
      const wId = data.split(':')[1]
      let w
      try {
        w = await apiGet(`/workers/${wId}`)
      } catch {
        return safeSend(chatId, '❌ Xodim topilmadi.')
      }

      await safeSend(chatId, `⚠️ <b>"${w.firstname} ${w.lastname}"</b> ni o'chirishni xohlaysizmi?`, {
        parse_mode: 'HTML',
        reply_markup: {
          inline_keyboard: [[
            { text: '✅ Ha, o\'chirish', callback_data: `delworker:${wId}:confirm` },
            { text: '❌ Bekor', callback_data: 'noop' },
          ]],
        },
      })
      return
    }
  })

  // ─── Ro'yxatni ko'rsatish ───
  async function showWorkersList(chatId, page) {
    let workers = []
    try {
      workers = await apiGet('/workers')
    } catch (err) {
      console.error('Xodimlarni olishda xatolik:', err.message)
      return safeSend(chatId, '❌ Xodimlarni yuklab bo\'lmadi.')
    }

    if (workers.length === 0) {
      return safeSend(chatId, '👥 Xodimlar mavjud emas.\n\n➕ Yangi qo\'shish: /addworker')
    }

    const { items, page: p, totalPages, total } = paginate(workers, page)

    const lines = [`👥 <b>Xodimlar</b> (${total} ta)\n`]
    items.forEach((w, i) => {
      const emoji = statusEmoji(w.status ? 'Faol' : 'Nofaol')
      lines.push(
        `${(p - 1) * 8 + i + 1}. ${emoji} <b>${w.firstname} ${w.lastname}</b>\n` +
        `   📧 ${w.email} | 📞 ${w.phone || '—'}\n` +
        `   👔 ${ROLE_LABELS[w.role] || w.role || '—'} | 🏢 ${w.branch || '—'}\n` +
        `   💰 ${fmt(w.fixSalary)}`
      )
    })

    const kb = []
    items.forEach(w => {
      kb.push([
        { text: `✏️ ${w.firstname}`, callback_data: `editworker:${w.id}` },
        { text: `🗑`, callback_data: `delworker:${w.id}` },
      ])
    })

    if (totalPages > 1) {
      kb.push(pageButtons('workers', p, totalPages))
    }

    kb.push([{ text: '➕ Yangi xodim', callback_data: 'addworker_cmd' }])

    await safeSend(chatId, lines.join('\n'), {
      parse_mode: 'HTML',
      reply_markup: { inline_keyboard: kb },
    })
  }
}

// api/index.js
// Vercel serverless function — Telegram Bot Webhook Handler
// Bot ni long polling dan webhook ga o'tkazadi

import 'dotenv/config'
import TelegramBot from 'node-telegram-bot-api'

import { apiGet, apiPost, apiPatch, apiDelete } from '../src/db.js'

import registerDashboard from '../src/handlers/dashboard.js'
import registerFoods from '../src/handlers/foods.js'
import registerWorkers from '../src/handlers/workers.js'
import registerOrders from '../src/handlers/orders.js'
import registerAnalytics from '../src/handlers/analytics.js'
import registerBranches from '../src/handlers/branches.js'
import registerCategories from '../src/handlers/categories.js'

// ─── Muhit o'zgaruvchilari ───
const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN
if (!BOT_TOKEN) {
  console.error('❌ TELEGRAM_BOT_TOKEN topilmadi!')
}

const OWNER_IDS = (process.env.OPERATOR_IDS || '')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean)

// ─── Bot yaratish (webhook rejimida — polling YOQ) ───
const bot = new TelegramBot(BOT_TOKEN, { polling: false })

// ─── Xavfsiz xabar yuborish ───
async function safeSend(chatId, text, options = {}) {
  try {
    return await bot.sendMessage(chatId, text, options)
  } catch (e) {
    if (e.message.includes('parse') || e.message.includes('cilded entities')) {
      return await bot.sendMessage(chatId, text)
    }
    console.error(`Xabar yuborishda xatolik (chat ${chatId}):`, e.message)
  }
}

// ─── Owner tekshirish ───
function isOwner(userId) {
  return OWNER_IDS.includes(String(userId))
}

// ══════════════════════════════════════════════
//  OWNER PANEL HANDLERLARINI RO'YXATDAN O'TKAZISH
// ══════════════════════════════════════════════
const ctx = { apiGet, apiPost, apiPatch, apiDelete, safeSend }

registerDashboard(bot, ctx)
registerFoods(bot, ctx)
registerWorkers(bot, ctx)
registerOrders(bot, ctx)
registerAnalytics(bot, ctx)
registerBranches(bot, ctx)
registerCategories(bot, ctx)

// ══════════════════════════════════════════════
//  OWNER BUYRUQLARI
// ══════════════════════════════════════════════

// ─── /start ───
bot.onText(/\/start/, async msg => {
  const chatId = msg.chat.id
  if (!isOwner(msg.from?.id)) {
    return safeSend(chatId, '⛔ Bu bot faqat owner uchun.')
  }
  await safeSend(
    chatId,
    `👑 <b>Assalomu alaykum, Owner!</b>\n\n` +
      `Men <b>${process.env.RESTAURANT_NAME || 'FlavorOS'}</b> botiman.\n\n` +
      `📊 <b>BUYRUQLAR:</b>\n` +
      `/dashboard — Dashboard\n` +
      `/foods — Taomlar\n` +
      `/workers — Xodimlar\n` +
      `/orders — Buyurtmalar\n` +
      `/analytics — Analitika\n` +
      `/branches — Filiallar\n` +
      `/categories — Kategoriyalar\n\n` +
      `❓ Yordam: /help`,
    { parse_mode: 'HTML' }
  )
})

// ─── /help ───
bot.onText(/\/help/, async msg => {
  const chatId = msg.chat.id
  if (!isOwner(msg.from?.id)) {
    return safeSend(chatId, '⛔ Bu bot faqat owner uchun.')
  }
  await safeSend(
    chatId,
    `👑 <b>Owner buyruqlari:</b>\n\n` +
      `📊 /dashboard — Dashboard\n` +
      `🍽 /foods — Taomlar boshqaruvi\n` +
      `➕ /addfood — Yangi taom qo'shish\n` +
      `👥 /workers — Xodimlar\n` +
      `➕ /addworker — Yangi xodim qo'shish\n` +
      `📦 /orders — Buyurtmalar\n` +
      `📈 /analytics — Analitika\n` +
      `🏢 /branches — Filiallar\n` +
      `➕ /addbranch — Yangi filial\n` +
      `📂 /categories — Kategoriyalar\n` +
      `➕ /addcategory — Yangi kategoriya`,
    { parse_mode: 'HTML' }
  )
})

// ─── Yordamchi callback handlerlar ───
bot.on('callback_query', async query => {
  const data = query.data
  const chatId = query.message?.chat.id
  if (!chatId || !data) return
  const isGlobal = data === 'noop' || data.endsWith('_cmd')
  if (!isGlobal) return
  try { await bot.answerCallbackQuery(query.id) } catch {}
  if (data === 'noop') return
  if (data === 'addfood_cmd') return safeSend(chatId, '➕ Yangi taom: /addfood')
  if (data === 'addworker_cmd') return safeSend(chatId, '➕ Yangi xodim: /addworker')
  if (data === 'addbranch_cmd') return safeSend(chatId, '➕ Yangi filial: /addbranch')
  if (data === 'addcat_cmd') return safeSend(chatId, '➕ Yangi kategoriya: /addcategory')
})

// ─── Noto'g'ri foydalanuvchiga ogohlantirish ───
bot.on('message', async msg => {
  if (!msg.text) return
  if (isOwner(msg.from?.id)) return
  await safeSend(msg.chat.id, '⛔ Bu bot faqat owner uchun.')
})

// ══════════════════════════════════════════════
//  VERCEL SERVERLESS FUNCTION — WEBHOOK ENDPOINT
// ══════════════════════════════════════════════

export default async function handler(req, res) {
  // Health check — GET so'rovlar uchun
  if (req.method === 'GET') {
    return res.status(200).json({
      status: 'ok',
      bot: 'FlavorOS Telegram Bot',
      mode: 'webhook',
    })
  }

  // Webhook — POST so'rovlar uchun
  if (req.method === 'POST') {
    try {
      const update = req.body
      if (update) {
        // Handlerlarning promiselarini yig'amiz
        const promises = []

        // sendMessage ni vaqtincha o'zgartiramiz
        const origSend = bot.sendMessage.bind(bot)
        bot.sendMessage = function (...args) {
          const p = origSend(...args)
          promises.push(p)
          return p
        }

        // answerCallbackQuery ni vaqtincha o'zgartiramiz
        const origAnswer = bot.answerCallbackQuery.bind(bot)
        bot.answerCallbackQuery = function (...args) {
          const p = origAnswer(...args)
          promises.push(p)
          return p
        }

        bot.processUpdate(update)

        // Xabarlarni yuborishni kutamiz
        await Promise.allSettled(promises)

        // Asl metodlarni qaytariramiz
        bot.sendMessage = origSend
        bot.answerCallbackQuery = origAnswer
      }
      return res.status(200).json({ ok: true })
    } catch (error) {
      console.error('Webhook xatolik:', error.message)
      return res.status(500).json({ error: 'Internal error' })
    }
  }

  // Boshqa methodlar — 405
  return res.status(405).json({ error: 'Method not allowed' })
}

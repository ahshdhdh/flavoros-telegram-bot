// index.js
// FlavorOS Telegram Bot — Faqat Owner Panel

import 'dotenv/config'
import TelegramBot from 'node-telegram-bot-api'

import { apiGet, apiPost, apiPatch, apiDelete } from './src/db.js'

import registerDashboard from './src/handlers/dashboard.js'
import registerFoods from './src/handlers/foods.js'
import registerWorkers from './src/handlers/workers.js'
import registerOrders from './src/handlers/orders.js'
import registerAnalytics from './src/handlers/analytics.js'
import registerBranches from './src/handlers/branches.js'
import registerCategories from './src/handlers/categories.js'

// ─── Muhit o'zgaruvchilari ───
const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN
if (!BOT_TOKEN) {
  console.error('❌ TELEGRAM_BOT_TOKEN topilmadi! .env faylini tekshiring.')
  process.exit(1)
}

const OWNER_IDS = (process.env.OPERATOR_IDS || '')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean)

if (OWNER_IDS.length === 0) {
  console.error('❌ OPERATOR_IDS (OWNER ID lar) .env faylida ko\'rsatilmagan!')
  process.exit(1)
}

// ─── Bot yaratish ───
const bot = new TelegramBot(BOT_TOKEN, { polling: true })

try {
  const me = await bot.getMe()
  console.log(`🤖 Bot ishga tushdi: @${me.username}`)
} catch (e) {
  console.error('❌ Bot tokeni noto\'g\'ri yoki Telegram API ga ulanib bo\'lmadi:', e.message)
  process.exit(1)
}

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

// ─── Yordamchi callback handlerlar (faqat global tugmalar) ───
bot.on('callback_query', async query => {
  const data = query.data
  const chatId = query.message?.chat.id
  if (!chatId || !data) return

  // Faqat global tugmalarni qayta ishla — boshqalar handlerlarda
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

bot.on('polling_error', error => {
  console.error('Polling xatolik:', error.code, error.message)
})

// ─── Bot buyruqlarini ro'yxatdan o'tkazish (/ yozganda chiqishi uchun) ───
await bot.setMyCommands([
  { command: 'start', description: '🤖 Botni ishga tushirish' },
  { command: 'help', description: '❓ Yordam — barcha buyruqlar' },
  { command: 'dashboard', description: '📊 Dashboard — umumiy ko‘rish' },
  { command: 'foods', description: '🍽 Taomlar ro‘yxati' },
  { command: 'addfood', description: '➕ Yangi taom qo‘shish' },
  { command: 'workers', description: '👥 Xodimlar ro‘yxati' },
  { command: 'addworker', description: '➕ Yangi xodim qo‘shish' },
  { command: 'orders', description: '📦 Buyurtmalar ro‘yxati' },
  { command: 'analytics', description: '📈 Analitika' },
  { command: 'branches', description: '🏢 Filiallar ro‘yxati' },
  { command: 'addbranch', description: '➕ Yangi filial qo‘shish' },
  { command: 'categories', description: '📂 Kategoriyalar ro‘yxati' },
  { command: 'addcategory', description: '➕ Yangi kategoriya qo‘shish' },
])

console.log('🚀 Bot polling boshladi...')

// ─── 24/7 uchun xavfsizlik ───
// Kutilmagan xatoliklar — bot o'lib qolmasin
process.on('uncaughtException', err => {
  console.error('❌ Kutilmagan xatolik:', err.message)
})

process.on('unhandledRejection', reason => {
  console.error('❌ Javob berilmagan promise:', reason)
})

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('🛑 SIGTERM olindi — bot to\'xtatilmoqda...')
  bot.stopPolling()
  process.exit(0)
})

process.on('SIGINT', () => {
  console.log('🛑 SIGINT olindi — bot to\'xtatilmoqda...')
  bot.stopPolling()
  process.exit(0)
})

// Har soatda log — bot tirik ekanligini ko'rsatish
setInterval(() => {
  console.log(`💓 Bot ishlayapti — ${new Date().toLocaleString('uz-UZ')}`)
}, 60 * 60 * 1000)

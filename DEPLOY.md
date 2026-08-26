# 🤖 Telegram Bot — 24/7 Deploy (Vercel + Webhook)

## Nima uchun Vercel?

| Xususiyat | Vercel | Koyeb | Railway | Render |
|-----------|--------|-------|---------|--------|
| Bepul | ✅ Cheksiz | ✅ 512MB | ❌ Pullik | ✅ Lekin uxlaydi |
| Kredit karta | ❌ Kerak emas | ❌ | ✅ Kerak | ❌ |
| 24/7 ishlash | ✅ Webhook | ✅ | ✅ | ❌ 15 daqiqada uxlaydi |
| Webhook | ✅ Tabiiy | ✅ | ✅ | ✅ |

## Qo'llanma

### 1. GitHub ga push qilish

```bash
cd telegram-bot
git add .
git commit -m "Telegram bot webhook mode for Vercel"
git push
```

### 2. Vercel ga deploy qilish

1. [vercel.com](https://vercel.com) — GitHub account bilan kiring
2. **"Add New..."** → **"Project"** ni tanlang
3. `ahshdhdh/flavoros-telegram-bot` repo ni tanlang
4. Quyidagi sozlamalarni kiriting:

| Sozlama | Qiymat |
|---------|--------|
| **Framework Preset** | `Other` |
| **Root Directory** | `./` (bo'sh qoldiring) |
| **Build Command** | Bo'sh qoldiring |
| **Output Directory** | Bo'sh qoldiring |

5. **"Environment Variables"** bo'limiga quyidagilarni kiriting:

| Variable | Qiymat |
|----------|--------|
| `TELEGRAM_BOT_TOKEN` | @BotFather dan olgan tokeningiz |
| `OPERATOR_IDS` | Telegram ID (vergul bilan: `123456,789012`) |
| `RESTAURANT_NAME` | `FlavorOS` (ixtiyoriy) |

6. **"Deploy"** tugmasini bosing

### 3. Webhook ni o'rnatish

Deploy tugagandan keyin Vercel sizga URL beradi:
`https://flavoros-telegram-bot-xxxx.vercel.app`

Shu URL ni Telegram ga yuboring:

```bash
curl "https://api.telegram.org/bot<YOUR_TOKEN>/setWebhook?url=https://flavoros-telegram-bot-xxxx.vercel.app/api/index.js"
```

Yoki botni qayta ishga tushirganda avtomatik o'rnatiladi.

### 4. Webhook ni tekshirish

```bash
curl "https://api.telegram.org/bot<YOUR_TOKEN>/getWebhookInfo"
```

`"url"` field da Vercel URL bo'lishi kerak.

### 5. Tekshirish

- Vercel dashboard da **"Logs"** bo'limiga qarang
- Telegram da botga `/start` yozing
- Bot javob berishi kerak

### 6. Xatoliklar

- **"TELEGRAM_BOT_TOKEN topilmadi"** → Vercel Environment Variables da token to'g'ri kiritilganini tekshiring
- **"Bot tokeni noto'g'ri"** → Token yangilab ko'ring
- **"Webhook o'rnatilmagan"** → 3-qadamdagi curl buyrug'ini ishga tushiring

### Muhim:

- Bot **webhook** ishlatadi — port kerak emas
- Server (`ckht006j-3000.euw.devtunnels.ms`) ham ishlayotgan bo'lishi kerak
- Vercel bepul — kredit karta kerak emas
- Webhook 24/7 ishlaydi — uxlamaydi
- Har yangi deploy dan keyin webhook avtomatik yangilanadi

---

## Muqobil variantlar

### Koyeb (kredit karta kerak emas)

1. [koyeb.com](https://koyeb.com) — GitHub bilan kiring
2. "Create Service" → "Git" → repo tanlang
3. Environment variables kiriting
4. Deploy bosing

### Oracle Cloud Free VPS (butunlay bepul)

1. [cloud.oracle.com](https://cloud.oracle.com) — account yarating
2. Free Tier VM yarating (4 yadro, 24GB RAM)
3. SSH bilan kiring
4. Node.js o'rnating
5. Botni clone qilib, `npm start` ishga tushiring

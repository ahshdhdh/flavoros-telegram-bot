# 🤖 Telegram Bot — 24/7 Deploy (Koyeb)

## Nima uchun Koyeb?

| Xususiyat | Koyeb | Railway | Render |
|-----------|-------|---------|--------|
| Bepul tier | ✅ 512MB RAM, 0.1 CPU | ❌ Faqat $5 trial | ✅ Lekin 15 daqiqada uyquga ketadi |
| Kredit karta | ❌ Kerak emas | ✅ Kerak | ❌ Kerak emas |
| 24/7 ishlash | ✅ Doimiy | ✅ | ❌ Uyquga ketadi |
| GitHub deploy | ✅ | ✅ | ✅ |

## Qo'llanma

### 1. GitHub ga push qilish

```bash
cd telegram-bot
git init
git add .
git commit -m "Telegram bot ready for deploy"
git remote add origin https://github.com/YOUR_USERNAME/REPO_NAME.git
git push -u origin main
```

### 2. Koyeb ga deploy qilish

1. [koyeb.com](https://koyeb.com) — GitHub account bilan kiring
2. **"Create Service"** → **"Git"** ni tanlang
3. GitHub repoingizni tanlang
4. Quyidagi sozlamalarni kiriting:

| Sozlama | Qiymat |
|---------|--------|
| **Name** | `flavoros-telegram-bot` |
| **Build Command** | `npm install` (avtomatik aniqlanadi) |
| **Start Command** | `npm start` (avtomatik aniqlanadi) |
| **Port** | Bo'sh qoldiring (worker kerak emas) |

5. **"Environment variables"** bo'limiga quyidagilarni kiriting:

| Variable | Qiymat |
|----------|--------|
| `TELEGRAM_BOT_TOKEN` | @BotFather dan olgan tokeningiz |
| `OPERATOR_IDS` | Telegram ID (vergul bilan: `123456,789012`) |
| `RESTAURANT_NAME` | `FlavorOS` (ixtiyoriy) |

6. **"Deploy"** tugmasini bosing

### 3. Tekshirish

- Koyeb dashboard da **"Logs"** bo'limiga qarang
- `🤖 Bot ishga tushdi: @your_bot_username` chiqishi kerak
- Telegram da botga `/start` yozing

### 4. Xatoliklar

- **"TELEGRAM_BOT_TOKEN topilmadi"** → Variables da token to'g'ri kiritilganini tekshiring
- **"Bot tokeni noto'g'ri"** → Token yangilab ko'ring
- **"Polling xatolik"** → Internet ulanishini tekshiring

### 5. Bot o'lib qolsa nima qilish kerak?

Koyeb avtomatik qayta ishga tushiradi. Agar ishlamasa:

- Dashboard → **"Redeploy"** tugmasini bosing
- Logs dan xatolikni tekshiring

### Muhim:

- Bot **long polling** ishlatadi — port kerak emas
- Server (`ckht006j-3000.euw.devtunnels.ms`) ham ishlayotgan bo'lishi kerak
- Koyeb bepul — kredit karta kerak emas
- 512MB RAM yetarli bu bot uchun

---

## Muqobil variantlar

### Fly.io (kredit karta kerak)

1. [fly.io](https://fly.io) — account yarating
2. `fly auth login`
3. `fly launch` — avtomatik sozlaydi
4. `fly secrets set TELEGRAM_BOT_TOKEN=... OPERATOR_IDS=...`
5. `fly deploy`

### Render (15 daqiqada uyquga ketadi — tavsiya etilmaydi)

1. [render.com](https://render.com) — GitHub bilan kiring
2. **"New Web Service"** → repo tanlang
3. **Start Command:** `npm start`
4. Environment variables kiriting

> ⚠️ Render bepul tier'da 15 daqiqadan keyin uyquga ketadi. Telegram bot uchun mos emas.

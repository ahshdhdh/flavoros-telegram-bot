# 🤖 Telegram Bot — 24/7 Deploy (Railway)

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

### 2. Railway ga deploy qilish
1. [railway.app](https://railway.app) — ga kiring
2. **"New Project"** → **"Deploy from GitHub repo"** tugmasini bosing
3. Repo ni tanlang
4. **Variables** bo'limiga quyidagilarni kiriting:

| Variable | Qiymat |
|----------|--------|
| `TELEGRAM_BOT_TOKEN` | @BotFather dan olgan tokeningiz |
| `OPERATOR_IDS` | Telegram ID (vergul bilan: `123456,789012`) |
| `RESTAURANT_NAME` | `FlavorOS` (ixtiyoriy) |

5. **Deploy** tugmasini bosing

### 3. Tekshirish
- Railway dashboard da **"Logs"** bo'limiga qarang
- `🤖 Bot ishga tushdi: @your_bot_username` chiqishi kerak
- Telegram da botga `/start` yozing

### 4. Xatoliklar
- **"TELEGRAM_BOT_TOKEN topilmadi"** → Variables da token to'g'ri kiritilganini tekshiring
- **"Bot tokeni noto'g'ri"** → Token yangilab ko'ring
- **"Polling xatolik"** → Internet ulanishini tekshiring

### 5. Bot o'lib qolsa nima qilish kerak?
Railway avtomatik qayta ishga tushiradi. Agar ishlamasa:
- Dashboard → **"Redeploy"** tugmasini bosing
- Logs dan xatolikni tekshiring

### Muhim:
- Bot **long polling** ishlatadi — port kerak emas
- Server (`ckht006j-3000.euw.devtunnels.ms`) ham ishlayotgan bo'lishi kerak
- Railway bepul $5/oy — odatda yetadi

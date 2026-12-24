# Normiuz (Expanse) — AI Personal Finance Tracker

**Normiuz** is a full-stack personal finance web app, installable PWA, and AI-powered Telegram Bot built with **Next.js 16**, **React 19**, **TypeScript**, and **Supabase**.

Track expenses, income, monthly budgets, debts, savings, and investments in one place — either directly from the iOS-inspired web/mobile app or by sending natural messages to your Telegram bot like *"Bought coffee 25000"* or *"Monthly salary 5000000"*.

## Key Features

- **Dashboard & Analytics:** Switch between **Week**, **Month**, and **Year** views with interactive daily/monthly spending heatmaps, spending trend comparisons, cash flow bars, top places, biggest expenses, pastel category donut charts, and one-tap **Move cash** transfers to Wealth accounts.
- **Transactions:** Real-time search with filtered totals summary (`In`, `Out`, `Net`), date & category filters, formatted Rupiah inputs, Excel (`.xlsx`) import/export, and compact tap-to-open detail sheets.
- **Budgets:** Set overall monthly limits (custom or auto-sum from categories) and per-category caps with pace markers, safe daily spend, quick-add suggestions, and alert notifications.
- **Debt Tracker:** Track what you owe (*I owe*) and what others owe you (*Owed to me*), record partial payments with progress tracking, monitor due dates, and settle/reopen entries cleanly.
- **Wealth Tracker:** Manage savings & investment platforms (**Gotrade**, **Stockbit**, **Superbank**) alongside a synced **Main balance** ATM card (with optional **BCA**, **BRI**, or **Mandiri** card themes), top-ups, partial/full withdrawals with automatic realized profit/loss calculation, and reversible history entries.
- **Monthly Reports:** Scannable monthly statements with detailed budget-vs-actual progress, category breakdowns, and formatted Excel workbook exports.
- **Native iOS-Inspired UI & PWA:** SF Pro / Inter typography with `tabular-nums`, inset grouped surfaces (`#F2F2F7`), translucent macOS-style desktop sidebar, mobile Bottom Tab Bar, swipe-to-dismiss Bottom Sheets, and full installable PWA support for Android & iOS.
- **Flexible Multi-Provider AI & Telegram Bot:** Log transactions via Telegram webhook using **DeepSeek**, **Google Gemini**, **OpenAI**, **Anthropic Claude**, **Groq**, **OpenRouter**, **9Router**, or any custom OpenAI-compatible endpoint. API keys are stored encrypted in **Supabase Vault**, with scheduled daily (21:00 WIB) and weekly (Sunday 19:00 WIB) Telegram reports.

## Tech Stack

- **Framework:** [Next.js 16](https://nextjs.org/) (App Router, Turbopack) + [React 19](https://react.dev/)
- **Language:** [TypeScript](https://www.typescriptlang.org/)
- **Styling & UI:** CSS Design System + Tailwind CSS v4, [Lucide Icons](https://lucide.dev/), [Floating UI](https://floating-ui.com/), [Recharts](https://recharts.org/), [React Day Picker](https://daypicker.dev/)
- **Database, Auth & Vault:** [Supabase](https://supabase.com/) (PostgreSQL + Google OAuth + Vault)
- **Spreadsheets:** [ExcelJS](https://github.com/exceljs/exceljs)
- **Bot Integration:** Telegram Bot API

## Local Installation Guide

### 1. Prerequisites
- Node.js 20+
- A Supabase project (with Google OAuth enabled for sign-in)
- An API key from your preferred AI provider (DeepSeek, OpenAI, Gemini, Claude, Groq, etc.)
- A Telegram Bot token from `@BotFather`

### 2. Database Schema (Supabase)
Run the SQL migrations in `supabase/migrations/` in chronological order in your Supabase SQL Editor:
1. `202607130001_user_transaction_isolation.sql`
2. `202607130002_user_groq_vault.sql`
3. `202608190001_9router_integration.sql`
4. `202609080001_flexible_ai_providers.sql`
5. `202612100001_user_budgets.sql`
6. `202612130001_user_debts.sql`
7. `202612210002_user_wealth.sql`

### 3. Install Dependencies
```bash
npm install
```

### 4. Configure Environment Variables
Create a `.env.local` file in the project root:
```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_URL=your_supabase_project_url
SUPABASE_SERVICE_KEY=your_supabase_service_role_key
TELEGRAM_BOT_TOKEN=your_telegram_bot_token
CRON_SECRET=your_random_cron_secret
AI_BASE_URL=https://api.openai.com/v1
AI_API_KEY=your_ai_api_key
AI_MODEL=gpt-4o-mini
```

After signing in, you can link Telegram and configure your AI provider preset, custom endpoint, model ID, and API key directly from the **Account** page.

For automated Telegram reports in production, configure `CRON_SECRET` in Vercel (daily report at 21:00 WIB, weekly report on Sunday at 19:00 WIB).

### 5. Run Development Server & Telegram Webhook
Start the local Next.js server:
```bash
npm run dev
```

To test Telegram webhooks locally, expose port `3000` with Ngrok and register your webhook:
```bash
ngrok http 3000
```
```text
https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/setWebhook?url=https://<NGROK_URL>/api/telegram-webhook
```

## Verification & Testing

```bash
# Typecheck
npx tsc --noEmit

# Lint
npm run lint

# Unit tests
node --test tests/wealth.test.mjs tests/debt.test.mjs tests/report.test.mjs tests/budget.test.mjs tests/analytics.test.mjs tests/transaction-submit-button.test.mjs lib/ai-provider.test.mjs

# Production build
npm run build
```

## Telegram Usage Examples

After linking your account on the **Account** page, send natural messages to your bot:
- *"Pay home electricity bill 250 thousand"*
- *"Bought nasi padang for lunch 25000"*
- *"Got a freelance project 1500000"*

The bot automatically parses the item, amount, category, and transaction type, saves it to Supabase, and replies with a confirmation and current budget status.

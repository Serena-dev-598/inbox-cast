# InboxCast

> AI-powered email summarization with natural audio briefings for Gmail and Outlook.

InboxCast is a modern SaaS web app that connects to your Gmail or Outlook account
(via read-only OAuth), fetches emails from a date you select, and produces:

- An **executive summary** of the day.
- A **list of urgent emails** with reasons and suggested actions.
- **Business opportunities** that need a fast reply.
- **Recommended next actions** and **top senders**.
- A **natural spoken audio briefing** powered by OpenAI TTS.

## ✨ Tech stack

- **Next.js 15** (App Router) + **TypeScript** + **TailwindCSS**
- **shadcn/ui**-style components, **Framer Motion** animations, **next-themes** dark mode
- **Prisma ORM** + **PostgreSQL**
- **NextAuth / Auth.js** (Credentials provider, bcrypt-hashed passwords, JWT sessions)
- **OpenAI** (Responses API + TTS) — pluggable for ElevenLabs
- **Google APIs** (Gmail v1) + **Microsoft Graph** (Outlook mail)

## 🧱 Project structure

```
prisma/
  schema.prisma         # User, ConnectedAccount, Summary, EmailInsight
  seed.ts               # Demo user
src/
  app/
    (auth)/login        # Login form
    (auth)/signup       # Signup form
    (app)/dashboard     # Protected dashboard with Gmail/Outlook tabs
    api/
      auth/             # NextAuth handlers + /api/auth/signup
      integrations/     # OAuth start/callback/disconnect for Gmail + Outlook
      summaries/        # generate, audio
      audio/            # private audio file server
  components/
    ui/                 # Button, Card, Input, Label, Tabs, Skeleton, Badge, Avatar, ...
    auth/               # Login + Signup forms
    dashboard/          # Provider panel, summary cards, urgent panel, audio player, ...
  server/
    auth/session.ts     # requireSession helper
    db/prisma.ts        # Prisma client
    security/crypto.ts  # AES-256-GCM for OAuth token storage
    integrations/       # Gmail + Outlook OAuth + email fetchers
    email/normalize.ts  # HTML/signature/quoted-text cleaning
    ai/                 # Rule-based urgency + AI summarizer
    audio/tts.ts        # OpenAI TTS + local audio storage
    summaries/service.ts# Pipeline: fetch -> AI -> persist -> audio
  lib/                  # env, cn, utils
  middleware.ts         # Protects /dashboard with JWT cookie check
```

## 🗄️ Database schema

The prompt requires four core models — see `prisma/schema.prisma`:

- **User** — username, email (optional), bcrypt `passwordHash`, name, image.
- **ConnectedAccount** — encrypted Gmail/Outlook OAuth tokens (one per provider per user).
- **Summary** — one row per `(user, provider, date)`: counts, executive summary, audio
  script, top senders, opportunities, urgent items, audio object key.
- **EmailInsight** — per-email classification into URGENT / OPPORTUNITY / ACTION_REQUIRED
  / PROMOTIONAL / INFORMATIONAL / PERSONAL / OTHER.

## 🚀 Setup

### 1. Install

```bash
npm install
cp .env.example .env
```

Fill in the env values (see below).

### 2. Start Postgres

```bash
docker compose up -d
```

### 3. Database

```bash
npm run prisma:migrate -- --name init
npm run db:seed   # creates user: demo / demo1234
```

### 4. Run the app

```bash
npm run dev
```

Open <http://localhost:3000>, sign in with the demo user, then connect Gmail
or Outlook from the dashboard.

## 🔐 Environment variables

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | Postgres connection string. |
| `NEXTAUTH_URL` / `NEXTAUTH_SECRET` | Auth.js session config (min 32 chars). |
| `APP_BASE_URL` | Public base URL used for OAuth redirects. |
| `TOKEN_ENCRYPTION_KEY` | 32-byte AES-256 key used to encrypt OAuth tokens at rest. |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Google OAuth client for Gmail read-only. |
| `MICROSOFT_CLIENT_ID` / `MICROSOFT_CLIENT_SECRET` | Microsoft Entra app for Outlook (Mail.Read). |
| `MICROSOFT_TENANT_ID` | `common` for multi-tenant, or your tenant GUID. |
| `OPENAI_API_KEY` | OpenAI key used for summaries + TTS. |
| `OPENAI_MODEL_SUMMARY` | Default `gpt-4o-mini`. |
| `OPENAI_TTS_MODEL` | Default `gpt-4o-mini-tts`. |
| `OPENAI_TTS_VOICE` | Default `alloy`. |
| `EMAIL_FETCH_LIMIT` | Hard cap on emails fetched per summarize run (default 50). |
| `AUDIO_STORAGE_DIR` | Local folder for generated MP3s (default `./public/audio`). |

## 🔑 OAuth redirect URIs

- **Gmail** → `${APP_BASE_URL}/api/integrations/gmail/callback`
- **Outlook** → `${APP_BASE_URL}/api/integrations/outlook/callback`

Use **read-only** scopes:

- Gmail: `https://www.googleapis.com/auth/gmail.readonly`
- Outlook: `https://graph.microsoft.com/Mail.Read`

## 🧠 AI summarization pipeline

`generateDailySummary` orchestrates the pipeline (`src/server/summaries/service.ts`):

1. **Fetch** — read-only Gmail (`messages.list` with `after:/before:` query) or
   Microsoft Graph (`$filter=receivedDateTime ge … and lt …`), capped by
   `EMAIL_FETCH_LIMIT`.
2. **Parse + clean** — strip HTML, signatures and quoted replies
   (`src/server/email/normalize.ts`).
3. **Rule-based urgency detection** — keyword + subject heuristics for urgency,
   opportunities and promotions.
4. **AI summarization** — single Responses API call returns a JSON-schema
   constrained payload: counts per category, executive summary, top senders,
   recommended actions, urgent items, opportunities, per-email classification,
   and a natural spoken audio script.
5. **Persist** — upsert `Summary` (one row per user/provider/date), recreate
   `EmailInsight` rows for each classified message.
6. **Audio (on demand)** — OpenAI TTS turns the audio script into an MP3,
   stored at `AUDIO_STORAGE_DIR` and served at `/api/audio/<objectKey>`.

If the AI call fails, a deterministic rule-based fallback still produces a usable
summary so the dashboard never breaks.

## 🛡️ Security

- Passwords are hashed with **bcrypt** (cost 12).
- Sessions are issued as **JWT** in HTTP-only `__Secure-authjs.session-token`
  cookies via Auth.js.
- OAuth access + refresh tokens are encrypted with **AES-256-GCM** at rest.
- OAuth state is signed (HMAC + `NEXTAUTH_SECRET`) and TTL-limited.
- Audio files are served only to the owning user.
- Email permission scopes are **read-only** only.
- `/dashboard` is protected by middleware **and** the server-side
  `requireSession()` guard.

## 🧪 Quality

```bash
npm run typecheck
npm run lint
npm run test
```

## 📝 License

MIT

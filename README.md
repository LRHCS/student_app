# Learnindoo — The Everything App for Students

An open-source, AI-powered student learning platform that combines smart study tools, gamified learning, and social collaboration — all in one place.

---

## What is Learnindoo?

Learnindoo is a full-stack web app built for students who want to study smarter. It uses Claude AI to generate notes, exams, mind maps, and lesson plans on demand, then wraps all of it in a gamified experience with multiplayer games, achievements, and a friends system.

**Core pillars:**
- **AI Study Tools** — Generate personalized notes, exams, mind maps, and lesson plans with Claude
- **Flashcard System** — Create, import (including from Quizlet), and study flashcards with spaced repetition
- **Learning Games** — Flashcard Race, Flashcard Poker, Matching Game, and Timed Challenges
- **Social & Collaborative** — Study groups, friends, real-time multiplayer game invitations
- **Progress Tracking** — XP system, achievements, Pomodoro timer, and session tracking

---

## Features

### AI-Powered Generation
- Study notes tailored to your grade, subject, complexity level, and language
- Practice exams and questions with configurable difficulty
- Lesson plans and pre-study materials
- Mind maps and Feynman Technique guides
- AI assistant chat interface

### Flashcards
- Create and organize flashcard sets
- Import from CSV or Quizlet
- Spaced repetition algorithm
- Export to PDF

### Learning Games (multiplayer-ready)
| Game | Description |
|------|-------------|
| Flashcard Race | Race against others to answer flashcards |
| Flashcard Poker | Card game where correct answers win chips |
| Matching Game | Match term-to-definition pairs |
| Timed Challenge | Beat the clock on your flashcard sets |

### Social
- Add friends and search users
- Create and join study groups
- Real-time game invitations
- Share notes and exams

### Progress & Gamification
- XP and ranking system
- Daily, weekly, and monthly achievements
- Pomodoro timer with session logging
- Learning session history

### Other Tools
- Kanban board for task management
- Calendar with study events
- Semantic search (vector embeddings via pgvector)
- Blog section
- Dark mode
- PWA support

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 15 (App Router) |
| Styling | Tailwind CSS, Radix UI |
| Database | Supabase (PostgreSQL + pgvector) |
| Auth | Supabase Auth |
| AI | Anthropic Claude (`@anthropic-ai/sdk`) |
| Embeddings | Xenova Transformers (local) |
| Payments | Stripe |
| Animations | GSAP, Framer Motion |
| Deployment | Vercel / Cloudflare Pages |
| Runtime | Node.js 22 |

---

## Getting Started

### Prerequisites

- Node.js 22+
- A [Supabase](https://supabase.com) project
- An [Anthropic](https://console.anthropic.com) API key
- A [Stripe](https://stripe.com) account (optional, for payments)

### 1. Clone and install

```bash
git clone https://github.com/your-username/learnindoo-student-app.git
cd learnindoo-student-app
npm install
```

### 2. Configure environment variables

Create a `.env.local` file in the root:

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key

# AI
NEXT_PUBLIC_ANTHROPIC_API_KEY=your_anthropic_api_key

# Payments (optional)
STRIPE_SECRET_KEY=your_stripe_secret_key
STRIPE_PUBLISHABLE_KEY=your_stripe_publishable_key

# Cloudflare Turnstile (optional, for bot protection)
NEXT_PUBLIC_TURNSTILE_SITE_KEY=your_turnstile_site_key
```

### 3. Set up the database

Run the SQL migration files in your Supabase SQL editor in this order:

```
migration.sql
db_schema.sql
db_schema_exam_shares.sql
db_schema_rpc_functions.sql
vector_search_functions.sql
rls_policies.sql
```

### 4. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Scripts

```bash
npm run dev          # Start dev server with Turbopack
npm run build        # Production build
npm run start        # Start production server
npm run lint         # Run ESLint

# Cloudflare Pages
npm run pages:build  # Build for Cloudflare Pages
npm run pages:deploy # Deploy to Cloudflare Pages
npm run pages:dev    # Local Cloudflare Pages dev
```

---

## Project Structure

```
app/
├── api/                  # API routes (AI generation, flashcards, exams, friends, ...)
├── components/           # Shared React components
│   ├── Landing/          # Landing page sections
│   ├── Login/            # Auth components
│   ├── Modals/           # Modal dialogs
│   ├── Onboarding/       # New user flow
│   └── Profile/          # Profile pages
├── contexts/             # React Context providers
│   ├── UserContext.js
│   ├── DarkModeContext.js
│   ├── TimerContext.js
│   └── CollaborationContext.js
├── utils/                # Utility functions
│   ├── spacedRepetition.js
│   ├── achievementTracker.js
│   ├── embeddingUtils.js
│   └── supabase/         # Supabase client setup
├── hooks/                # Custom React hooks
├── dashboard/            # Main student dashboard
├── flashcards/           # Flashcard study page
├── exam/                 # Exam pages
├── flashcard-race/       # Racing game
├── flashcard-poker/      # Poker game
├── matching-game/        # Matching game
├── timed-challenge/      # Timed challenge
├── ai-assistant/         # AI chat interface
├── study-group/          # Study groups
├── friends/              # Friends system
├── achievements/         # Achievements page
├── tasks/                # Kanban task board
├── search/               # Semantic search
├── blog/                 # Blog
└── upgrade/              # Subscription management
```

---

## Deployment

### Vercel (recommended)

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/your-username/learnindoo-student-app)

1. Import the repo on [vercel.com](https://vercel.com)
2. Add all environment variables from the `.env.local` template above
3. Deploy

### Cloudflare Pages

```bash
npm run pages:build
npm run pages:deploy
```

---

## Contributing

Contributions are welcome! Feel free to open issues, suggest features, or submit pull requests.

1. Fork the repo
2. Create a feature branch (`git checkout -b feature/your-feature`)
3. Commit your changes
4. Push and open a PR

---

## License

MIT

# Cadence — Learning & Revision Queue Tracker

A Vercel-ready Next.js + PostgreSQL (Drizzle ORM) web app for tracking daily study topics and revising them across explicit FIFO queues.

## Revision Model

- **Same-Day Queue**: Newly logged topics enter on their learned date and stay until checked off.
- **3-Day Queue**: After Same-Day is completed, topics schedule for `learnedDate + 3 days` (with at least a 1-day buffer if Same-Day was checked off late). New items append behind pending revisions.
- **Sunday (Weekly) Queue**: Enters on the first Sunday strictly after the 3-day pass (avoiding duplicate same-day reviews when Day +3 falls on Sunday). Stays queued until completed, graduating to **Solidified** after **4 completed Sunday revisions**.
- **Monthly Chapter Queue (separate)**: Full chapters marked **Completed** enter a strict least-recently-reviewed (FIFO) rotation pool once all of their topics finish their **4 Sunday revisions** (**Solidified**); completed chapters with 0 logged topics qualify immediately. On the Sunday nearest the end of each month (never a tie; may land in the first 1–3 days of the next month), up to `N` ready chapters (default `5`, editable in Settings) not already pending—and whose final Sunday topic revision completed strictly prior to that Monthly Sunday—are appended to the Active Monthly Queue.

## Local Development

1. Ensure the `postgres-dev` container is running and has the `learning_tracker` database (already configured in `.env.local`).
2. Copy `.env.example` to `.env.local` if setting up on another machine.
3. Push the schema:
   ```bash
   npm run db:push
   ```
4. Start the dev server:
   ```bash
   npm run dev
   ```
5. Open [http://localhost:3000](http://localhost:3000) and create an account with a username and password.

## Deploying to Vercel

1. Provision any PostgreSQL database (Neon, Supabase, Railway, Prisma Postgres, etc.).
2. Import this repository into Vercel and set the `DATABASE_URL` environment variable to your hosted Postgres connection string (no code changes needed — standard `pg` driver).
3. Push the schema against your production database once:
   ```bash
   DATABASE_URL="postgresql://..." npm run db:push
   ```
4. Deploy.

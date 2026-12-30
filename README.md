# Cadence — The Orrery

Cadence is a spaced revision tracker built with Next.js, PostgreSQL and Drizzle. Log a topic, review it as it moves through the three orbits, and return to finished chapters on Survey Night.

## Using Cadence

- **Launch** opens with `N`, `Ctrl+K` or `⌘K`. Enter a topic, select a chapter or create one, and optionally add a note or change the learned date. Use the arrow keys and Enter in chapter search.
- **Orrery** shows due topics by stage. Color identifies the subject, a warm pulse marks overdue topics, and the four marks on the Sunday orbit track completed passes. Select a planet to revise or edit its topic. As orbits fill up, planets shrink and then group together based on the available space. Open a numbered planet to see the topics inside. Use the stage filters to focus on one queue, or switch to Topic list. Upcoming shows scheduled reviews. Logbook shows daily activity and your streak.
- **Revision Run** starts with the oldest due topic in the selected queues. Press Space or → to revise, S to skip and Z to undo the last action. On touchscreens swipe right to revise or left to skip. Each revision saves immediately. Skipped topics remain due.
- **Star Atlas** groups chapters by subject. Open a chapter to manage its topics, mark it complete, reopen it or retire it. A gold outline indicates eligibility for monthly rotation.
- **Survey Night** shows pending chapters and the order of the next batch. **Star Chart** shows scheduled dates, past reviews and upcoming Monthly Sundays.

Press `G` then `O`, `S`, `A`, `C` or `,` to open Orrery, Survey, Atlas, Star Chart or Settings. Chimes are off by default. Theme and sound preferences are local to the browser. The app respects the device’s reduced motion setting.

## Progress

Same-Day earns 1 lumen, 3-Day earns 2, each Sunday pass earns 3, and the fourth pass earns a further 10. A monthly chapter earns 15. Ranks start at 0, 25, 100, 250, 500 and 1,000 lumen.

A day earns a beat when you review at least one item and finish with both Same-Day and 3-Day clear. Sundays earn two beats. Today's unfinished queues leave yesterday's streak visible until the day ends. Sunday Ritual tracks four consecutive Sundays with weekly reviews completed and no weekly backlog.

Progress is calculated from active review logs, saved queue snapshots and current topics and chapters. Undo removes the award. Queue history for topics deleted or reset before review cannot always be reconstructed. No progress tables or migrations are required.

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

# Prayog: progress report (v4)

Status as of 30 Nov 2026. This replaces PROGRESS-v2.

**Health:** 182/182 tests pass, `tsc` is clean. The app has **not been opened in a browser** since the curriculum expansion.

---

## Start the next session here

1. Unzip `prayog-updated.zip`, then run `npm install` and `npm run dev`. Open a few new `x-*` lessons to check they render.
2. C1 is done. Next is **C2**: add 11+ lessons to reach 180, starting with Earthing, Illumination and Switchgear.
3. In Vercel, add `GROQ_API_KEY`, then redeploy (see A1).

---

## Done

### A. Voice and AI tutor
- **A1. Groq key on the server:** `api/groq.ts` is an Edge proxy for chat and Whisper, with a `?path=status` check. `vite.config.ts` provides the same proxy for local dev and sets `allowedHosts: true`. `detectServerGroq()` runs in `main.tsx`. The tutor is on by default when the server key exists, and a pasted key still overrides it.
- **A2. Wispr Flow fix:** `src/useDictationAutoSend.ts` auto-sends text when a paste of 4 or more characters is followed by a 1.3 s pause. Normal typing never auto-sends. It's used in `ClassroomTutor.tsx` and `CommandBar.tsx` when Voice mode is Wispr. Enter ignores IME composition (keyCode 229).
- **A3. Better tutor:** the new `TUTOR_SYSTEM_PROMPT` makes the tutor:
  - answer in the student's language
  - give hints before answers
  - never invent readings or reveal faults
  - always remind about safety
  
  Whisper now gets a trade-vocabulary prompt.

### C. Curriculum expansion
- **`src/expansion/build.ts`:** a compact lesson format, a builder, and an **automatic publish check**. A lesson stays hidden while its overview, "why it matters", job scenario or practical results are too thin, or while a placeholder like "Yes." remains.
- **`year1.ts`:** 50 new lessons, 49 of them published.
- **`year2.ts`:** 51 new lessons, plus 2 new modules: **PLC basics** (5 lessons) and **Employability skills** (4 lessons).
- **Wiring:**
  - `catalog.ts` merges published lessons into existing modules and hides modules that are empty.
  - `getTeachingLesson()` finds the new teaching content.
- **Count:** **169 published, 0 drafts.** The catalog test now requires at least 169.

---

## Left to do (priority order)

### C. Curriculum (biggest job)
- [x] **C1. All 58 drafts completed.** Their text now lives in `src/expansion/fixes.ts` and is applied before the publish check. **169 lessons are published, 0 are drafts.** Later, merge `fixes.ts` back into `year1.ts` / `year2.ts`.
- [ ] **C2.** Add 15–50 more lessons to reach 180–220 (31-module DGT CTS Electrician NSQF L5 map). Expand these thin modules first: Earthing, Illumination, Switchgear, Drives, Batteries, Appliances. Add an NCVT exam question bank module.
- [ ] **C3.** Add illustrations to `lessonVisualsData.ts` for the new lessons. Until then, the illustration panel is hidden for them.
- [ ] **C4.** Get an **instructor review** of all AI-written lessons against the DGT syllabus.
- [ ] **C5.** Give every lesson the same required sections:
  - objectives and DGT ref
  - safety
  - 2–4 diagrams
  - worked example and practical
  - predict question
  - 3 hint levels
  - misconceptions
  - 5 assessment items
  - viva questions
  - voice vocabulary

  Add a test in `curriculum.test.ts` that fails when a section is missing.
- [ ] **C6.** Move lesson content into one JSON file per module, validated against a schema.

### B. Tutor
- [ ] Send the current lesson step and a hint-level counter in the tutor context.
- [ ] Audit `Workshop.tsx` so hidden-fault data never reaches the `observation` string sent to the model.
- [ ] Viva mode: 5 spoken questions, scored against a rubric using JSON output.
- [ ] "Explain deeper" follow-up button.
- [ ] LLM fallback for voice commands, restricted to an allow-list of actions and routed through the existing preview → confirm flow.

### A. Voice
- [ ] Rate-limit `/api/groq` per IP (Upstash Redis) so nobody can drain the Groq credits.
- [ ] Toggle to auto-speak tutor replies. The `prayog-tutor-spoken-answer` event already exists.
- [ ] Unit test for `useDictationAutoSend` (paste vs typing).
- [ ] Wispr Voice Interface API:
  - get a developer key
  - add `api/wispr-token.ts`
  - add a `wispr-api` provider that streams 16 kHz PCM over WebSocket

### D. Platform
- [ ] Neon Postgres and Better Auth, so progress syncs across devices.
- [ ] Instructor dashboard and "instructor-reviewed" sign-off.
- [ ] Offline PWA.
- [ ] PDF job-record export.
- [ ] Hindi interface toggle.
- [ ] Optional: move to Next.js later. Vite plus `api/` is enough for now.

---

## Files changed so far
| File | Change |
|---|---|
| `api/groq.ts` | new: server Groq proxy |
| `src/useDictationAutoSend.ts` | new: Wispr auto-send |
| `src/expansion/build.ts` | new: lesson builder and publish check |
| `src/expansion/year1.ts` | new: 50 Year 1 lessons |
| `src/expansion/year2.ts` | new: 51 Year 2 lessons and 2 modules |
| `src/catalog.ts` | merges published expansion lessons |
| `src/curriculum.ts` | `getTeachingLesson()` reads expansion content |
| `vite.config.ts` | dev proxy, `allowedHosts: true` |
| `src/voiceService.ts` | server mode, tutor prompt, Whisper vocabulary |
| `src/main.tsx` | detects the server key on startup |
| `src/ClassroomTutor.tsx` | Wispr auto-send, tip, IME fix |
| `src/CommandBar.tsx` | Wispr auto-send |
| `src/expansion/fixes.ts` | new: completed text for the 58 former drafts |
| `src/curriculum.test.ts` | now requires at least 169 lessons |

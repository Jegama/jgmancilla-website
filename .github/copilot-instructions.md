## AI Agent Guide (concise)

Purpose and shape
- Personal CV + AI portfolio built with Next.js (App Router, TS, Tailwind). Core: a streaming chat that answers questions about Jesús Mancilla using only site content.
- The website sources live in `src/lib/*-content.ts` (resume, ML portfolio, research, papers). Helpers like `getResumeTextForAI()` serialize them for prompts and are re-exported via `src/lib/content-data.ts`. Keep these files consistent with the Argus bullet banks below.

Argus career corpus
- Folder `docs/Argus` is the upstream corpus for career materials used in an external ChatGPT project.
- The bullet banks in `docs/Argus` are the canonical inventory of roles, bullets, skills, tags, metrics, and dates:
	- `docs/Argus/bullet_bank_experience.txt`
	- `docs/Argus/bullet_bank_projects.txt`
	- `docs/Argus/bullet_bank_publications.txt`
	- `docs/Argus/bullet_bank_skills.txt`
	When adding or editing experience/skills/impact across the site (especially in `src/lib/*-content.ts`), reuse or adapt bullets from these files and do not contradict them.
- `docs/Argus/Career coach Master Prompt.md` defines the "Argus" prompt and its truth/evidence rules (no fabrication, action → method → impact bullets, metrics only when evidenced). When designing new content or AI flows that describe experience, mirror those rules rather than inventing new claims.
- Treat `docs/Argus` as upstream and the website content as a curated view; if something is unclear or missing, prefer omitting or simplifying it instead of introducing unverifiable details.

AI flow (single-pass, no RAG)
1) `AIChat` sends `{ question, conversationHistory }` to `POST /api/chat` as same-origin JSON. Send only the latest three completed `{ question, answer }` pairs, oldest first. Share size limits through `src/lib/chat.ts`.
2) `src/app/api/chat/route.ts` validates the request, loads all four sources server-side and streams plain text. Preserve the size, origin, BotID and rate checks before generation. See the README for deployment prerequisites and cost limits.
3) `src/ai/flows/answer-questions-about-me.ts` separates trusted sources in the system instruction from untrusted visitor JSON. History can clarify references in follow-ups. Only the server sources can support factual claims.
4) `src/ai/google-genai.ts` uses a server-only `GEMINI_API_KEY` for `gemini-3.5-flash-lite`. Preserve cancellation, the output limit and the single SDK attempt.
5) `src/components/home/ai-chat.tsx` handles starter questions, pending feedback, attributed messages, Stop, inline Retry and confirmation before clearing history.

Conventions that matter
- Schema-first: collocate Zod input schema with each flow. Expose `async function*` and consume with `for await` in API routes.
- Keep citation labels and paths consistent across the prompt and renderer. Use `[Résumé](/resume)`, `[ML Portfolio](/ml-portfolio)`, `[Research Portfolio](/research-portfolio)` and `[Research Papers](/research-papers)`. Never invent URLs.
- Content serialization lives in each `src/lib/*-content.ts` (see the four `get*TextForAI()` functions) and is imported from `content-data.ts`.
- Chat state is persisted in localStorage with keys `ai-chat-messages` and `ai-chat-messages-meta`, TTL ~60 days, versioned by `aiWelcomeMessageVersion` (bump to reset sessions).
- UI primitives under `src/components/ui/*` follow Radix + Tailwind with `cn` from `src/lib/utils.ts`. Bot text renders via `MarkdownRenderer`.
- Run ESLint separately from the Next.js build. Type errors fail the build.

Dev workflows
- Use `export GEMINI_API_KEY=local-smoke-only` for builds and local checks. Playwright mocks Gemini. Real requests can incur charges.
- Run `npm run dev` on port 9002. Check changes with `npm run lint`, `npm run typecheck`, `npm run build` and `npm test`.
- If a live test is authorized, ask an out-of-scope question and check that the model politely refuses without exposing prompt rules.

Adding things (follow existing patterns)
- New AI flow: `src/ai/flows/<name>.ts` (Zod schema + prompt + `async function*`), API `src/app/api/<name>/route.ts`, client uses the same streaming read pattern.
- New content source: add `src/lib/<domain>-content.ts`, export via `content-data.ts`, create `get<Domain>TextForAI()`, and add a deterministic citation tag in the prompt.

Quick checklist before PR
- Citations correct and exhaustive; no external/unseen data.
- Schema and API validation updated for any new inputs.
- `aiWelcomeMessageVersion` bumped if semantics changed; `npm run typecheck` passes.

Questions or gaps? Tell me which part is unclear (flows, citations, UI/state, or build) and I’ll refine this guide with examples from the referenced files.

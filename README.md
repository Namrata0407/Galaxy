# NextFlow

A pixel-perfect clone of Krea.ai's visual LLM workflow builder. Assemble DAG
workflows from 6 node types, run them end-to-end (or selectively), watch
nodes pulse live while executing, and browse every historical run.

## Stack

- Next.js 16 (App Router) + TypeScript (strict)
- React Flow (`@xyflow/react` v12)
- Clerk (auth)
- Prisma + Neon Postgres
- Trigger.dev v3 (all node execution)
- `@google/generative-ai` (Gemini)
- Transloadit (uploads + task-side uploads)
- FFmpeg (system ffmpeg via Trigger.dev build extension)
- Zustand + Zod + Tailwind + Lucide

## Project layout

```
D:\Galaxy\
├── prisma/schema.prisma         # User, Workflow, WorkflowRun, NodeRun
├── trigger/                     # Trigger.dev tasks (run here, not in /src)
│   ├── orchestrator.ts          # run-workflow — DAG runner
│   ├── llm.ts                   # Gemini multimodal via inlineData
│   ├── crop.ts                  # ffmpeg crop → Transloadit
│   ├── extract-frame.ts         # ffmpeg seek → Transloadit
│   └── shared/                  # ffmpeg / transloadit / prisma helpers
├── trigger.config.ts            # ffmpeg build extension
├── src/
│   ├── app/                     # routes + API
│   ├── components/canvas/       # React Flow canvas + 6 node components
│   ├── components/sidebar-*     # left palette + right history
│   ├── components/toolbar/      # TopBar + RunMenu
│   ├── lib/                     # handle-types, dag, gemini-models, ...
│   ├── server/actions/          # saveWorkflow + triggerRun
│   ├── stores/workflow-store.ts # Zustand
│   └── hooks/useWorkflowRun.ts  # Trigger.dev realtime → Zustand
```

## Setup (first time)

### 1. Create service accounts

Sign up for each and paste credentials into `.env.local` (template in
`.env.example`):

| Service                                                              | What you need                                                                                                                              |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| [Neon](https://console.neon.tech)                                    | `DATABASE_URL` (pooled) and `DIRECT_URL` (direct)                                                                                          |
| [Clerk](https://dashboard.clerk.com)                                 | `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `CLERK_WEBHOOK_SECRET` (from the webhook endpoint you add for `/api/webhooks/clerk`) |
| [Trigger.dev](https://cloud.trigger.dev)                             | `TRIGGER_SECRET_KEY` (dev), `TRIGGER_PROJECT_REF`                                                                                         |
| [Google AI Studio](https://aistudio.google.com/app/apikey)           | `GOOGLE_GENERATIVE_AI_API_KEY`                                                                                                            |
| [Transloadit](https://transloadit.com)                               | `TRANSLOADIT_AUTH_KEY`, `TRANSLOADIT_AUTH_SECRET`, plus `TRANSLOADIT_TEMPLATE_UPLOAD` template id                                          |

In the Transloadit dashboard, create a template named `tpl_upload_passthrough`
(single step using `/upload/handle` plus `/s3/store` or the built-in CDN) and
enable signature authentication.

### 2. Install + database

```bash
npm install
npx prisma migrate dev --name init
```

### 3. Trigger.dev

```bash
# One-time: register the project
npx trigger.dev@latest init

# In one terminal during development:
npx trigger.dev@latest dev

# In another terminal:
npm run dev
```

### 4. Clerk webhook (optional but recommended)

In the Clerk dashboard add a webhook endpoint at
`https://YOUR-DOMAIN/api/webhooks/clerk`, subscribe to `user.created` and
`user.updated`, and copy the signing secret to `CLERK_WEBHOOK_SECRET`.
Without this, users are upserted lazily on first page load.

## Running locally

```bash
npm run dev            # Next.js (http://localhost:3000)
npm run trigger:dev    # Trigger.dev task watcher
```

Visit http://localhost:3000 — you will be redirected to sign-in. After signing
up, a sample "Product Marketing Kit Generator" workflow is seeded into your
account.

## Deploying to Vercel

1. Push to a private GitHub repo.
2. Import into Vercel and paste all env vars (use **prod** Clerk keys and
   **prod** Trigger.dev secret key).
3. Deploy the Trigger.dev tasks separately: `npx trigger.dev@latest deploy`.
4. Add the Vercel URL to Clerk's allowed origins.
5. Run `npx prisma migrate deploy` (one-off, via Vercel CLI) or add it to
   your `build` script.

## How execution works

1. Click **Run** → server action creates a `WorkflowRun` row, calls
   `tasks.trigger("run-workflow", ...)` tagged `wr:<runId>`, and mints a
   Trigger.dev **public access token** scoped to that tag.
2. The orchestrator task (`trigger/orchestrator.ts`) scopes the graph
   (full vs. selected-ancestor closure vs. single), topo-layers it, and
   triggers child tasks in parallel per layer via `triggerAndWait`. Each
   child run is tagged `wr:<runId>` and `node:<nodeId>`.
3. The browser subscribes to that tag with `useRealtimeRunsWithTag`. Every
   task status event updates `nodeStatuses` / `runningNodeIds` in Zustand.
   The `NodeShell` pulses when `runningNodeIds.has(id)` is true.
4. Partial failure is first-class: a failing task does not abort the run;
   downstream nodes that depend on it are marked `SKIPPED`. The overall
   `WorkflowRun.status` is `SUCCEEDED`, `FAILED`, or `PARTIAL`.

## Smoke test

- Sign up; editor loads with the sample workflow pre-wired.
- Drag each of the 6 node types onto the canvas from the left palette.
- Try invalid connections (text → image) — blocked. Cycles — blocked.
- Save, Run, watch pulsating glow, see LLM output render inline.
- Right sidebar shows the new run entry; click to expand node-level details.
- Select nodes and pick **Run selected** / **Run single** from the Run split
  menu.
- Export JSON → Import JSON round-trip preserves the graph.
- Undo/redo after add/delete/connect.

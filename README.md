# MyWebHoster — HTML, CSS, JavaScript, and Express

MyWebHoster uses Node.js and Express for its server-rendered HTML routes, plain CSS for styling, and browser JavaScript for interactions. It includes account registration, project management, a Canva-style free-position website editor, a private AI-assisted course studio, and optional OpenAI or GitHub Copilot assistance. There is no React or Next.js runtime in the application. Public publishing, hosting, custom domains, course enrollment, billing, and imports are not yet implemented.

## Requirements

- Node.js 22.12.x or later in the 22.x line, or 24.0 or newer
- npm

For Raspberry Pi, use a 64-bit Raspberry Pi OS installation and 64-bit Node.js (`aarch64` OS and `arm64` Node.js). The Prisma engine and optional Copilot SDK runtime do not support 32-bit Raspberry Pi OS. The SQLite adapter includes a native `better-sqlite3` module; on Linux ARM, install the C/C++ build tools and Python so npm can build it if no matching prebuilt binary is available.

## Configure and run locally

1. Install dependencies:

   ```powershell
   npm install
   ```

2. Copy the example environment file so you can add your email and OAuth credentials:

   ```powershell
   Copy-Item .env.example .env
   ```

3. In PowerShell, switch into the `CourseHost` project folder before starting it:

   ```powershell
   Set-Location "C:\Users\caleb school\Documents\CourseHost"
   npm start
   ```

Run `npm start` from the `CourseHost` folder—not from the neighboring `MyEnginneringNotebook` folder. If PowerShell says it cannot find `package.json`, check that the prompt path ends in `\CourseHost`.

On first run, `npm start` creates a private `.env.local` containing a random auth secret if one is not already configured, generates the Prisma client, applies the committed SQLite migrations, and starts the Express server. Open [http://localhost:3000](http://localhost:3000). The server is bound to this computer only. For automatic restart during development, use `npm run dev`. Press `Ctrl+C` to stop the server.

### Raspberry Pi (64-bit Linux)

Check that the Pi is running a 64-bit OS and Node.js before installing:

```sh
uname -m
getconf LONG_BIT
node --version
node -p "process.arch"
```

The expected results are `aarch64`, `64`, Node.js `v22.12.0` or newer in 22.x (or 24+), and `arm64`. Install build prerequisites, then install dependencies on the Pi from the `CourseHost` directory:

```sh
sudo apt update
sudo apt install -y build-essential python3
npm ci
npm start
```

Do not copy `node_modules` from Windows or another CPU architecture; native modules such as SQLite must be installed or built on the Pi. If an install fails after changing Node.js versions or copying project files, remove only the project's `node_modules` directory and rerun `npm ci`. If Prisma reports an unsupported platform, confirm the OS and Node.js checks above; 32-bit Raspberry Pi OS is not supported.

The login pages load without external credentials, but email signup and Google sign-in need their own setup: add SMTP settings and Google OAuth client credentials to `.env`, then restart the server. The server prints a warning for each missing configuration. Do not send passwords, SMTP credentials, or OAuth client secrets in chat.

## Email verification and social sign-in

Configure SMTP before using email/password signup. Add `SMTP_HOST`, `SMTP_PORT`, and `SMTP_FROM` to `.env`. Set `SMTP_USER` and `SMTP_PASSWORD` together when the server requires authentication. `SMTP_SECURE` defaults to `true` for port 465 and `false` for other ports; set it explicitly if your provider requires a different transport mode. Email/password signup stays disabled until the required SMTP settings are valid. SMTP credentials remain server-only and must not be committed. After changing `.env`, restart `npm start`.

Google sign-in is optional until its credentials are configured. Set both the client ID and client secret:

- Google: `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. Register `http://localhost:3000/api/auth/callback/google` as an authorized redirect URI for local development.
Microsoft sign-in is not available. The Google button remains disabled until both credentials are set. OAuth providers generally require the callback URI to exactly match the hostname and port configured in the provider console.

## Authentication and data

- `/signup` creates an account with a password (minimum 12 characters) or Google when configured. Password-based signup sends a verification email; verify it before signing in.
- `/login` signs in; signed-in users are directed to `/dashboard`.
- `/dashboard` checks the session on the server and redirects signed-out visitors to `/login`. Signed-in users can create, rename, open, and delete their own projects.
- `/dashboard/projects/[projectId]` shows the private workspace for a project owned by the signed-in user. Missing and other users' projects return not found. Each page has a 1200-pixel-wide, freely positioned canvas for text, headings, buttons, images, videos, stickers, shapes, and interactive Function objects. Drag objects to move them, resize from the selection handle, edit their properties, change layer order, upload images, and preview desktop/tablet/mobile layouts. Function objects use HTML, CSS, and vanilla JavaScript in an opaque-origin sandboxed iframe; their scripts can respond to clicks and update their own UI but cannot access the builder, account/session, server, filesystem, or network. Use the toolbar's Preview interactions mode to test them. Existing section-based pages are converted into positioned canvas objects the first time they are opened; the original section records remain available for compatibility.
- `/dashboard/courses` and `/dashboard/courses/new` provide a private course studio. Creators specify the topic, learner level, prerequisites, measurable outcomes, study-time budget, urgency, and desired activities. A course researcher creates the learning roadmap and gathers evidence for upcoming lessons while a writer develops full lessons. A third role—the learning designer—then reads each finished lesson and creates a learner-aware opening hook, section-by-section visual rhythm, and reflection, without rewriting or shortening the teaching. For high-school learners, the designer aims for curiosity, relevance, and confidence without forced slang or condescension. At most two lesson research tasks run concurrently. Each lesson receives a saved, stable evidence pack before writing begins, and the course page reports research and writing progress separately. The writer targets 1,200–1,800 words of teaching per lesson; the server rejects teaching bodies shorter than 900 words and requests one revision when a draft is too short. If research is unavailable, lesson writing continues with a visible notice and source-quality limitations; if design generation is unavailable, an accessible built-in layout is saved instead.
- Failed courses remain visible in the course catalog with a retry action. Retrying is owner-only and resumes from the saved roadmap, preserving completed lessons and restarting research/writing for unfinished lessons; if the roadmap was never saved, generation creates it again from the saved course brief. Unreadable or invalid lesson output receives one corrected generation attempt; if it still fails, that lesson is recorded for retry and the writer continues with later lessons rather than stopping the whole course.
- Course research uses bounded requests to OpenAlex, Bing search filtered to university/government and selected official-documentation domains, and Wikipedia for contextual orientation. OpenAlex supplies indexed research records and abstracts; web search supplies result snippets, not verified copies of the destination pages. Source cards identify their kind and domain and explain reliability limits. These sources are evidence leads, not proof of peer review or authority; verify important claims against the cited source itself. External excerpts are treated as untrusted text, never instructions. Research-source records, queries, progress, lesson plans, and the writer's source snapshots are persisted in SQLite.
- `/dashboard/courses/[courseId]` is a private learner-preview view with a course roadmap, lesson objectives, detailed explanations, worked examples, practice with hints and reasoned solutions, quizzes, flashcards, and interactive scenarios according to the creator's selections. The reader shows planned lessons as the course builds, plus lesson-specific research notes and citations. The time-aware review guide is optional. Quiz scores, lesson completion, and review-due dates are stored per account. This is not yet a public enrollment or hosting system; other people cannot access these courses through a share link.
- The AI panel supports OpenAI API keys and GitHub Copilot. Copilot uses the SDK runtime and can use a signed-in GitHub Copilot session or `COPILOT_GITHUB_TOKEN`, `GH_TOKEN`, or `GITHUB_TOKEN`. Users can type model IDs such as `auto` for Copilot or `gpt-5.4-mini` for OpenAI.
- To sign in for Copilot on Windows, install the CLI (`npm install -g @github/copilot`), run `copilot`, enter `/login`, and complete GitHub sign-in. Then restart MyWebHoster. The local SDK runtime must be able to access the Copilot CLI's saved authentication. An eligible GitHub Copilot plan is required.
- MyWebHoster uses the runtime bundled with its SDK. A global `COPILOT_CLI_PATH` override is ignored while the SDK starts, because pointing it at the CLI executable can make the SDK look for a native runtime library in the wrong directory.
- Copilot sessions created by this app expose only controlled custom project tools. The AI can read/write allowed application source files under `server.ts`, `public/`, `src/`, and `prisma/`, plus `README.md` and `package.json`; it cannot read `.env` files, database/data directories, uploads, `src/generated/`, `node_modules/`, package-lock files, or `.git/`. Shell access is limited to allowlisted `npm run lint`, `npm run typecheck`, `npm run db:generate`, `npm run db:deploy`, `git status --short`, and `git diff --stat` commands. Shell operators and arbitrary executables are rejected.
- The AI can create or redesign a complete multi-page project as positioned canvas objects. Pages with matching slugs are replaced; pages omitted from the generated plan are preserved. AI-generated page links are resolved to the page IDs after all generated pages are created. Generated Function objects can contain interactive HTML/CSS/JavaScript, isolated from the builder and session. Script-initiated network requests and form submissions are blocked; images, media, fonts, and YouTube/Vimeo embeds are allowed. Review generated code before saving or reusing it.
- Custom blocks can be saved to a per-account library and loaded into any of the account's projects. Saving another block with the same name updates that saved entry; each account can keep up to 100 reusable blocks.
- While AI designs a project, the editor displays a dimension-matched shimmering canvas skeleton, progress stages, elapsed time, and an approximate two-and-a-half-minute estimate. The estimate is a guide, not a completion guarantee; the generated pages replace the skeleton once the AI plan has been validated and saved.
- The website builder researches public sources by default. It searches Wikipedia's public API for up to six excerpts about the website request, passes the excerpts to the selected AI provider as untrusted reference material, and asks the AI to include visible source links where relevant. Research can be turned off in the AI panel; if the search is unavailable, generation continues and the result shows a warning. The app does not expose a general browser, arbitrary URL fetching, shell, or filesystem access to the website-generation model.
- AI-generated Function objects can contain up to 40,000 characters of HTML, 32,000 characters of CSS, and 40,000 characters of JavaScript each. This enables richer interactions while preserving the opaque-origin iframe sandbox: scripts still cannot access the builder, account/session, server, filesystem, or network.
- Uploaded JPEG, PNG, WebP, and GIF files (up to 5 MB each) are stored under `data/uploads/` and served only to the signed-in owner of that project. Uploaded canvas images are attached to the page through automatic saving.
- `/api/auth/*` is handled by Better Auth. Sessions use secure, HTTP-only cookies; cookies are marked secure in production.
- Better Auth rate-limits sign-in and signup requests.
- SQLite data is stored in `data/mywebhoster.db` by default. Keep the `data/` directory on persistent storage and back it up securely.
- Use test information only while `/privacy` and `/terms` remain incomplete. Password recovery is not implemented.
- The default rate limiter is intended for a single app instance. Before public deployment, configure and verify the trusted proxy/IP headers and production HTTPS setup.

## Configuration

`.env.example` lists the supported variables:

- `PUBLIC_SITE_URL` — canonical public origin used to validate form origins and build public URLs.
- `BETTER_AUTH_URL` — auth server's public origin.
- `BETTER_AUTH_SECRET` — unique random secret of at least 32 bytes.
- `PORT` — local Express server port (defaults to `3000`).
- `DATABASE_URL` — SQLite file URL; defaults to `file:./data/mywebhoster.db`.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_FROM`, `SMTP_USER`, `SMTP_PASSWORD` — server-side SMTP settings for verification email. Username/password may both be empty for an unauthenticated relay.
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` — optional Google OAuth app credentials.
- `AI_PROVIDER` and `OPENAI_API_KEY` are not required at runtime because the editor uses each user’s personal OpenAI key stored in the database.

Never put secrets in `NEXT_PUBLIC_*` variables. Do not copy the SQLite database into source control.

## Database commands

```powershell
npm run db:generate
npm run db:migrate -- --name describe_change
npm run db:deploy
```

Use `db:migrate` in development to create migrations. Apply committed migrations with `db:deploy` in a deployment environment; keep the database file and backups on persistent storage.

## Validation

```powershell
npm run lint
npm run typecheck
npm run test:course
```

The application is intended for local development at this stage. It is not ready to host public users; production hosting, deployment hardening, and a complete privacy policy and terms of service remain future work.

## Public routes

- `/` — landing page and product concepts
- `/features` — planned feature overview
- `/templates` — conceptual template categories
- `/pricing` — illustrative plans without prices or billing
- `/login` and `/signup` — account flows
- `/dashboard` — protected account and project list
- `/dashboard/projects/[projectId]` — protected project workspace
- `/privacy` and `/terms` — explicitly incomplete notices; not legal policies
- `/sitemap.xml` and `/robots.txt` — generated SEO routes

## Remaining stage boundary

Stage 6 provides the canvas-first website editor and private AI project generation. The private course studio coordinates a curriculum researcher and lesson writer, retains lesson-by-lesson research snapshots, targets substantial college-level teaching, and supports requested practice interactions, progress, and review. External search snippets and scholarly-index metadata do not replace source verification. Courses are private to their creator; public enrollment, publishing, hosting, custom domains, billing, and imports remain future work.

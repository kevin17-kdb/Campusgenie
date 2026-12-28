---
title: CampusGenie
emoji: 🎓
colorFrom: indigo
colorTo: blue
sdk: docker
app_port: 7860
suggested_hardware: cpu-basic
short_description: Student dashboard and campus assistant with web retrieval
---

# CampusGenie

Choose a college, sign in as one of five fictional students, and check your academic dashboard. Open **Orchestrator** to ask questions across ten campus topics. Connect a public HTTPS site or text PDF, review the discovered pages and approve the import. **Switch college** replaces the current sources and clears chat after approval.

## Explore the portal

1. Select **Try Osmania University** or paste a college link, then approve the pages you want.
2. Pick a demo account and use PIN **2026**. The five accounts (CG101–CG105) represent CSE, ECE, IT, EEE and Mechanical Engineering. These are public test fixtures shared across college selections. Never use real student credentials.
3. Explore your CGPA, internal marks, attendance, weekly timetable, semester fees and advisor. Use **Marksheet → Print marksheet** to print a demo copy.
4. Try “How can I see my marksheet?”, “My attendance and my fee balance” and “Are there any placements for CSE students at Google?” Expand the ten agents to see routing or pick a question.
5. Sign out before changing demo students. Real accounts would require an authorized college identity provider and a student information system integration.

## Dashboard and schedules

The palette selector saves Iris, Lagoon, Sunset or Midnight in this browser. The chart shows each completed semester’s GPA with a labeled vertical range. The attendance and tuition rings use attended classes and the paid fraction respectively. Course bars show internal marks or attendance out of 100.

Ask “Is the library open now?” in the OU example. The response uses the [main library schedule](https://www.osmania.ac.in/oulwebpage/LibHours.htm) and Indian Standard Time. This is a timetable estimate, not live door status. Exam extensions, movable holidays and special notices require confirmation. Older complete six-note OU example sessions also receive the timing reference. Other campuses use their own documents.

## Orchestrator and web research

The server selects the active profile from the browser session. Profile lookups run separately from cloud generation and web research. Unsupported topics get a “Cannot answer” response. Routing is rule-based and can misclassify ambiguous questions.

### Internship search

With **Web search** enabled, try “Are there any internships right now for CSE?” or “ECE internships in Hyderabad”. The Careers agent checks 11 configured employer boards via Lever and Greenhouse in parallel with college search. The feeds need no API key. Responses are cached in memory for ten minutes, failures for 30 seconds. Requests happen only when you ask. Disable Web search to use saved documents only.

The board search covers India, supports common city and branch keywords, and excludes explicit on-campus queries. It filters internship titles and locations, drops expired ISO dates where available, and deduplicates roles by board, title and location. Chroma retrieves candidates and BM25+ reranks them using query and subject terms. Each card links to the original posting. A listing can close before the board updates. Extracted snippets may miss criteria or dates. Verify details with the employer. Search shortcuts are separate from evidence. This is a limited set of boards, not a search of every employer. Unsupported names and locations may return broader results.

When an approved source lacks an answer, Web search can query the selected college host for relevant pages using domain terms. Unverified campus details are never deliberately filled in by the model. Placement searches are on by default and can be disabled. The server searches DuckDuckGo HTML using the college host, recognized employer and branch terms, then fetches same-host pages and supported employer pages via HTTPS. Google queries also check Google Careers in India. The search uses public web pages, with no access to your personal browser or logged-in accounts. Chroma and BM25+ rank the evidence. Employer opportunities are shown separately from college notices. Inspect the original date, eligibility and application status. Search providers may block requests or change their markup. An incomplete search does not establish that there are no jobs.

## Run locally

With Docker Desktop running, execute the following from the repository root.

```sh
docker compose up --build
```

Open http://localhost:5000. The demo needs no external account or API key. Choose **Try Osmania University** for seven manually summarized public references with links. These notes are a dated example, separate from the website importer. Try asking “How do I contact placements?” or “Exam results and engineering syllabus”.

For development, use Node 22 and Python 3.12.

```sh
python -m venv .venv
# Activate with .venv/Scripts/Activate.ps1 in PowerShell or source .venv/bin/activate in bash
python -m pip install -r backend/requirements.txt
npm ci
npm run setup
npm run dev
```

Open http://localhost:5173 in development. Run the tests with the virtual environment active using `python -m unittest -v` and `npm run verify`. Without MONGO_URI, Node uses a bounded memory store that clears on restart.

## How it works

- React lets students approve or cancel an import. Preview fetches the submitted page to discover links. Express accepts only the chosen indices from the current browser’s single-use, ten-minute draft. A failed import preserves the last working snapshot.
- Python reads up to 12 selected documents on the same hostname (including www variants). It checks public IP addresses and HTTPS redirects, limits downloads to 4 MB each, and extracts up to 24,000 characters per document from HTML, text or the first 20 pages of a PDF. Scanned PDFs, login portals, JavaScript-only pages and sites blocking crawlers may not work. Reimport to refresh.
- MongoDB stores the selected text for seven days per anonymous browser cookie. Chat messages live in React memory. There is no access to real private student records.
- LangGraph splits up to five question parts and routes them by keyword to ten domain nodes. Admissions, academics, exams, finance, careers, library, housing, transport, student life and student services share a retrieval implementation with separate topic vocabularies. These are rule-based specialists.
- Chroma indexes overlapping passages per snapshot on first query. The default uses local TF-IDF vectors. BM25+ reranks the closest 24 passages with a domain tie-breaker and lexical evidence checks. Ordinary questions show up to three passages. Placement research can show two college and two employer passages plus up to five ranked internship cards. With no model configured, answers are source extracts. The match check can miss paraphrases or surface partial evidence. Verify deadlines and policies at the source.

## Optional Groq summaries

The default uses source extracts with no AI service. No local model server is needed. To enable summaries, create your own key at https://console.groq.com/keys on a free account. Set GROQ_API_KEY in the repository root .env for Docker Compose. Keep it private and out of source control. Run `docker compose up -d --build`. The Node 22 development launcher also loads the root .env. Restart the app after changing it.

In Orchestrator, enable **Groq AI** before asking. Groq receives ordinary matched questions and their retrieved snippets. Keep personal information out of your questions. Dashboard lookups stay local. With Groq enabled, career questions and their top retrieved passages go to Groq for a cited summary. Listing cards come directly from the feeds, even if generation fails. Each question part can use one API call. The browser only checks whether the Python process has a non-empty key. “Key loaded” indicates configuration, not authentication. Try “How do I contact placements?” with Groq enabled to test a cited summary. The browser never receives the key. No automatic retries, background polling or local AI connections are used. Groq limits and models can change. Check https://console.groq.com/docs/rate-limits. Missing credentials, errors or invalid citation numbers fall back to extracts. Verify important answers against the original documents.

This update ignores legacy LLM_URL settings. Rebuild and reload any old tabs. It does not manage other software on your computer. To stop the local app, run `docker compose down`. For continuous availability a separate host is needed. Keep Python and MongoDB private, protect access to the API and isolate document parsing before public deployment.

For GitHub Codespaces, store GROQ_API_KEY as a **Codespaces secret** restricted to this repository and restart the codespace. Compose reads it from the environment. GitHub secrets are not automatically passed to local clones. Never commit a key, paste it into chat or place it in browser code.

### Single-container demo hosting

The root Dockerfile serves the UI and Express on PORT (default 7860). Python listens on loopback only. The /healthz endpoint waits for both services. The Render blueprint uses one free web service with manual deploys. Workspaces are temporary unless MONGO_URI is configured. Add a fresh GROQ_API_KEY only in the host's secret settings to enable optional summaries. GitHub Codespaces secrets do not transfer to a hosting provider.

### Hugging Face Spaces

Use Docker on CPU Basic and serve port 7860. Open the direct hf.space URL for a first-party session. The sample student records are fictional. Imports and sessions are temporary and may reset after the Space sleeps. Add a fresh GROQ_API_KEY in Space secrets for optional summaries. Public retrieval works without it. Never store credentials in the repository.

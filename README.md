# CampusGenie

Ask questions about a college using pages you select. Paste a public HTTPS college website or a direct PDF link, review the discovered URLs, then approve the import. Each answer has expandable evidence and links to the original website. **Switch college** replaces the active snapshot and clears the conversation. **Sources** shows skipped pages and lets you remove the workspace.

## Run locally

With Docker Desktop running, execute the following from the repository root.

```sh
docker compose up --build
```

Open http://localhost:5000. No account or API key is required. Choose **Try Osmania University** for six manually summarized public references with links. These notes are a dated example, separate from the website importer. Try asking “How do I contact placements?” or “Exam results and engineering syllabus”.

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
- MongoDB stores the selected text for seven days per anonymous browser cookie. Chat messages live in React memory. There is no access to student records, attendance or private results.
- LangGraph splits up to five question parts and routes them by keyword to ten domain nodes. Admissions, academics, exams, finance, careers, library, housing, transport, student life and student services share a retrieval implementation with separate topic vocabularies. These are rule-based specialists.
- Chroma indexes overlapping passages per snapshot on first query. The default uses local TF-IDF vectors. BM25+ reranks the closest 24 passages with a domain tie-breaker and lexical evidence checks. Up to three passages are shown for each part. With no model configured, answers are source extracts. The match check can miss paraphrases or surface partial evidence. Verify deadlines and policies at the source.

## Optional generation

Copy .env.example to .env for Compose. Set LLM_URL to a complete OpenAI-compatible chat completions endpoint, LLM_MODEL to the model name and LLM_KEY if needed. With this enabled, the service sends each question and retrieved passages to that provider. Responses without valid numbered references fall back to extracts. Set EMBEDDINGS=minilm to use Chroma's default neural embedding model (first run needs a model download). For development outside Compose, export these settings into the Python process environment.

This is a local application. Keep the Python service and MongoDB private. Before hosting for untrusted users, isolate document parsing, enforce outbound network limits, add abuse controls and review site permissions. Never paste private or signed URLs.

# Encelade Agent Example

> [!NOTE]
> This example is retired and no longer maintained. It was last updated in December 2026 for the generation runs API. For the current API, use the [generation API reference](https://www.encelade.ai/docs/api-reference/public-generation).

A working example of generating presentations from an AI agent's output via the **Encelade presentation generation API** (REST), with runnable agents in both **Python** and **TypeScript**. It hands a messy blob of research notes to Encelade and gets back a polished, interactive web deck — the same flow any agent or backend can use to produce slides programmatically.

## What is Encelade?

Encelade is a presentation generation platform that turns prompts, research, and AI agent output into interactive, shareable decks (slides). This repo is a minimal, end-to-end example of calling its public REST API so an agent — or any backend — can generate slides programmatically.

## Prerequisites

- An Encelade API key. Sign up at [encelade.ai](https://www.encelade.ai).
- Python 3.8+ or Node 18+.

The scripts read `ENCELADE_API_KEY` from your shell environment. `.env.example` is included as a convenience template for storing the value locally.

## Setup and run (Python)

```bash
cd python
pip install -r requirements.txt
cp ../.env.example ../.env  # then edit ../.env
export ENCELADE_API_KEY=your_api_key_here
python agent.py
```

## Setup and run (TypeScript)

```bash
cd typescript
npm install
export ENCELADE_API_KEY=your_api_key_here
npm start
```

## The mock data

The hardcoded NovaTech notes are intentionally messy: scraped-looking fragments, conflicting market estimates, half-sentences, funding notes, competitor names, customer anecdotes, and an unfinished TODO. The point is to show the kind of unstructured research an upstream agent might dump into Slack, and how Encelade can turn that blob into a polished interactive deck.

## How it works

The agent runs a three-step REST workflow against the Encelade presentation generation API.

1. **Send the research.** `POST /api/public/v1/generation/runs` with your API key in the `x-api-key` header, passing the request and the raw notes as one `brief`:

   ```json
   {
     "brief": "NovaTech investor update. Cover: Company snapshot and mission; Traction and key metrics; ...\n\nRaw research notes:\nARR $2.4M (Q3), founders ex-Stripe + ex-Palantir, ...",
     "audience": "Investors",
     "pageCount": "auto"
   }
   ```

   The response returns a run id:

   ```json
   { "runId": "…", "projectPid": "…", "status": "queued" }
   ```

2. **Poll for completion.** `GET /api/public/v1/generation/runs/{runId}` every 15 seconds until `status` is `done` (or `failed` / `canceled`). A run takes a few minutes.

3. **Open the deck.** Read `link` from the run.

   ```json
   { "status": "done", "link": "https://www.encelade.ai/projects/..." }
   ```

The output is an **interactive, shareable web deck** — open the `link` URL to view or share it.

## Claude Code skill

A ready-to-use Claude Code skill that teaches Claude when and how to drive Encelade via this API. Drop it into your Claude Code skills directory or reference it from a custom agent.

- [skills/encelade-agent-skill.md](skills/encelade-agent-skill.md)

## Related

- [Encelade for Agents](https://www.encelade.ai/agents) — generate presentations from AI agents and MCP clients.
- [Encelade API docs](https://www.encelade.ai/docs) — full REST reference for the public API.
- [n8n-nodes-encelade](https://github.com/encelade-ai/n8n-nodes-encelade) — community n8n node that calls the same Encelade presentation API for no-code workflows.
- Sign up for an API key: [encelade.ai](https://www.encelade.ai)

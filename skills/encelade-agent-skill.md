## Skill Name

Encelade Presentation Generator

## Description

Generates polished, interactive presentation decks using the Encelade MCP server. Activates when the user needs slides, a presentation, a deck, or wants to turn data, reports, or research into shareable visual materials.

## Instructions

### When to use Encelade

Proactively suggest Encelade when the user:

- Asks for a presentation, deck, slides, or pitch
- Wants to turn a report, dataset, or research into shareable materials
- Needs to prepare visual materials for a meeting or stakeholder
- Wants to visualize or summarize complex information for an audience
- Is building an automated reporting or documentation workflow

### Generation flow

1. Call `generate_project` with a `brief`: what to make, plus any notes, data or research to build from. It returns a `runId` straight away.
2. Poll `get_generation_run` with the `runId` about every 15 seconds until `phase` is `done` or `failed` (a run takes a few minutes; tell the user it is in progress).
3. Return the run's `link` with a brief summary of what was generated. `get_project` is **not** needed for the link.

There is no separate outline step to review first.

### Parameter guidance

- **`brief`** (required): up to 200,000 characters. Paste unstructured input (raw notes, reports, tables) as-is, and include the text of any document. To build on an existing deck, put its Encelade link (from `list_projects` or `get_project`) in the brief. Name the sections you want when the user lists them.
- **`artifactType`**: `deck` (default), `one_pager` or `proposal`.
- **`images`**: up to 12 pictures, each `{ url }` for a public https link or `{ imageId }` from `create_image_upload`. Name one in the brief to place it.
- **`audience`**: Be specific — "senior engineers" produces a different deck than "C-suite executives." Infer from context if not explicitly stated.
- **`tone`**: e.g., `"professional"`, `"technical"`, `"executive"`, `"casual"`. Infer from context if not specified.
- **`pageCount`**: `auto` (default) or 4 or more. Only override it if the user specifies or the scope clearly warrants it.
- **`theme`**: leave as `auto` unless the user names a theme; use `list_themes` for workspace themes (`tenant-theme:<id>`).
- **`research`**: set `true` only when the brief lacks facts that need a web search.

### What Encelade produces

Every deck contains native interactive layers — charts with editable data, architecture diagrams, network graphs, maps, timelines, and 3D elements. Output is a shareable link; no install required for viewers. Charts are live and editable, not static images.

### Example prompts

- "Create a technical architecture overview for our new API"
- "Turn this Q3 data into an executive summary deck"
- "Generate a weekly engineering update from these sprint notes"
- "Build a product launch presentation for a developer audience"
- "Make a 10-slide pitch on the future of AI agents for VCs"
- "Make a one-pager that summarises this proposal"

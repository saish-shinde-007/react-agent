# Stretch goals

Each of these noticeably increases the project's interview weight.

## Evaluation harness (highest ROI)
- [ ] `evals/tasks.jsonl` — 20–30 multi-hop questions with expected answers
- [ ] `npm run evals` runs the agent over all tasks and reports:
  - accuracy (judged by a separate Claude call, or regex match)
  - avg turns per task, avg cost per task, p95 latency
  - retry count, reflection-revision rate
- [ ] Publish a results table in the README — this is the proof that the agent actually works

## More tools
- [ ] `unit_convert` — km to miles, Celsius to Fahrenheit, etc.
- [ ] `stock_price` — via a free endpoint (Yahoo Finance scraper or equivalent)
- [ ] `geocode` — Nominatim (OpenStreetMap) free API
- [ ] `sql_query` against a small sample DB — mini-SQL-analyst in this harness

## Streaming
- [ ] Stream text deltas so the user sees Thought tokens in real-time
- [ ] Keep the manual loop — use `client.messages.stream()` + `finalMessage()` per turn
- [ ] Progress bar showing "Turn 2/10 — calling wikipedia..."

## Better reflection
- [ ] Structured critic output via `output_config.format` (JSON schema: `{verdict, issues[]}`)
- [ ] Allow up to 2 reflection cycles instead of 1
- [ ] Detect when the agent says "I don't have enough information" and re-enter the tool loop instead of reflecting

## Observability
- [ ] Save each run as a `sessions/YYYY-MM-DD-HHMMSS.json` with full messages + usage
- [ ] Summarize all saved sessions into a dashboard (avg cost, tool usage histogram, failure modes)

## Packaging
- [ ] `npx react-agent "your question"` — publish as a CLI
- [ ] Dockerfile with `ANTHROPIC_API_KEY` as a runtime arg
- [ ] GitHub Actions CI: `npm run typecheck`, plus a smoke eval if key is configured

## Documentation
- [ ] 30-second demo GIF at the top of README (asciinema → GIF)
- [ ] A `docs/loop-walkthrough.md` that annotates one turn line-by-line — the interview cheat sheet

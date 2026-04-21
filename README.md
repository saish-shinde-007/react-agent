# ReAct Agent (from scratch)

A ReAct-style agent implemented directly against the Anthropic Messages API — **no agent frameworks, no Agent SDK**. The tool-use loop, reflection pass, and retry logic are all hand-written in ~350 lines of TypeScript so every step is visible and explainable.

Built to be an interview piece: you can walk through any single turn and say exactly what's happening.

## What's hand-written

1. **The tool-use loop** ([src/agent.ts](src/agent.ts)) — calls `client.messages.create`, inspects `stop_reason`, extracts `tool_use` blocks, dispatches them, wraps results as `tool_result` blocks, and feeds them back. Loops until `end_turn` or max turns.
2. **The reflection pass** ([src/reflect.ts](src/reflect.ts)) — a separate "critic" call reviews the draft answer against the trace, then a second "revise" call fixes issues. One reflection cycle max.
3. **The retry wrapper** ([src/retry.ts](src/retry.ts)) — exponential backoff with jitter, only retries `RateLimitError` and 5xx `APIError` (not client errors). Uses the SDK's typed exception classes.
4. **Trace + usage tracking** ([src/trace.ts](src/trace.ts), [src/usage.ts](src/usage.ts)) — captures Thought → Action → Observation per turn and computes cost estimates accounting for cache writes and reads.

## Architecture

```
                    ┌──────────────────────────────────┐
   question ───────▶│  src/index.ts  (CLI)             │
                    └──────────────┬───────────────────┘
                                   ▼
              ┌─────────────────────────────────────────────┐
              │  src/agent.ts   — THE REACT LOOP            │
              │  ┌───────────────────────────────────────┐  │
              │  │ while not done:                       │  │
              │  │   resp = withRetry(messages.create)   │  │
              │  │   trace.record(thought + tools)       │  │
              │  │   if stop_reason == end_turn: break   │  │
              │  │   if stop_reason == tool_use:         │  │
              │  │     run each tool, append results     │  │
              │  └───────────────────────────────────────┘  │
              │           │                                 │
              │           ▼                                 │
              │  tools: calculator, wikipedia,              │
              │         currency_convert, current_datetime  │
              └───────────────────┬─────────────────────────┘
                                  ▼
              ┌─────────────────────────────────────────────┐
              │  src/reflect.ts — CRITIC + REVISE           │
              │  1) critic: "OK: ..." or "REVISE: ..."      │
              │  2) if REVISE: produce revised answer       │
              └─────────────────────────────────────────────┘
```

## The tools

All four are free — no API keys besides your Anthropic one.

| Tool               | What it does                                    | Backed by                |
|--------------------|-------------------------------------------------|--------------------------|
| `calculator`       | Evaluate math expressions (incl. sqrt, log…)    | `mathjs`                 |
| `wikipedia`        | Search + fetch article summary with citation    | MediaWiki public API     |
| `currency_convert` | Current FX rates between two currencies         | frankfurter.app (free)   |
| `current_datetime` | Current date/time, optionally in an IANA tz     | native `Intl`            |

## Setup

```bash
cd react-agent
npm install
```

The agent needs an API key — it uses the **raw Anthropic SDK**, which requires `ANTHROPIC_API_KEY` from [console.anthropic.com](https://console.anthropic.com) (separate billing from Claude Max):

```bash
cp .env.example .env
# edit .env, then:
export $(cat .env | xargs)
```

## Usage

```bash
npm start -- "How old would Einstein be today?"
npm start -- "In JPY, what is 5% of Japan's current population?"
npm start -- "Which is taller: the Eiffel Tower or the Washington Monument, and by how much in meters?"
```

### CLI options

| Flag            | Default | Description                                        |
|-----------------|---------|----------------------------------------------------|
| `--no-verbose`  | off     | Hide the turn-by-turn trace                        |
| `--no-reflect`  | off     | Skip the critic/revise pass                        |
| `--model <id>`  | `claude-opus-4-7` | Override the model                      |
| `--max-turns N` | `10`    | Cap the loop                                       |

## Sample trace output

```
Question: How old would Einstein be today?

[Turn 1] ────────────────────────────────────────
  Thought: I need Einstein's birthday and the current date, then compute the difference.
  Action:  wikipedia({"query":"Albert Einstein"})
  Observation:
    TITLE: Albert Einstein
    Albert Einstein (14 March 1879 – 18 April 1955) was a German-born theoretical physicist...

[Turn 2] ────────────────────────────────────────
  Thought: Got the birth date. Now I need today's date.
  Action:  current_datetime({})
  Observation:
    2026-04-21T... (UTC)

[Turn 3] ────────────────────────────────────────
  Thought: From 1879-03-14 to 2026-04-21: 147 years and about 38 days.
  Action:  calculator({"expression":"2026 - 1879"})
  Observation:
    147

[Turn 4] ────────────────────────────────────────
  Thought: His March birthday has already passed this year, so he'd be 147.

--- reflection ---
  Critic: OK: answer correctly uses the Wikipedia birth date and current date.

============================================================
FINAL ANSWER:

147 years old. Albert Einstein was born on 14 March 1879, and today is
21 April 2026 — his 147th birthday has passed, so that's his current age.
(Source: https://en.wikipedia.org/wiki/Albert_Einstein)

============================================================
Turns: 4
Tokens: 2841 in / 412 out (1890 cache read, 0 cache create)
Estimated cost: ~$0.0254
```

## Project layout

```
react-agent/
├── src/
│   ├── index.ts           # CLI entry
│   ├── agent.ts           # the ReAct loop
│   ├── reflect.ts         # critic + revise pass
│   ├── retry.ts           # exponential backoff
│   ├── trace.ts           # Thought/Action/Observation printer
│   ├── usage.ts           # token counters + cost estimate
│   └── tools/
│       ├── index.ts       # tool registry + dispatcher
│       ├── calculator.ts
│       ├── wikipedia.ts
│       ├── currency.ts
│       └── datetime.ts
├── package.json
├── tsconfig.json
└── README.md
```

## What this shows (the interview version)

- **You understand tool use at the protocol level** — `stop_reason`, `tool_use` blocks, `tool_result` blocks, message-history round-tripping.
- **You know how to make agents correct** — reflection catches errors the loop misses.
- **You know how to make agents robust** — typed exception handling, exponential backoff, `is_error` on tool results so the model can self-correct.
- **You know how to make agents cheap** — prompt caching on system + tools, explicit cost tracking.

See [TODO.md](TODO.md) for stretch goals.

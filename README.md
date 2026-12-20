# DSH AI HitRate Booster

**DSH plugin for intent-aware model guidance, retrieval planning, answer quality pre-checks and local diagnostics.**

- npm: [@sususgh/dsh-ai-hitrate-booster](https://www.npmjs.com/package/@sususgh/dsh-ai-hitrate-booster)
- Repository: https://github.com/sususgh/DSH-AI-HitRate-Booster
- Version: **1.1.0**

## Features

1. **Intent classification** — coding, math, research, current information, reasoning and general tasks.
2. **Advisory model routing** — reads the DSH model registry and suggests a likely model by name. It never silently changes the active model.
3. **Request preparation** — returns precision/balanced guidance, verification hints and a retrieval plan.
4. **Answer pre-check** — heuristic warnings for missing source confirmation, absolute wording and very short answers.
5. **Model inventory** — lists configured providers and models without exposing credentials.
6. **Local metrics** — counts Booster tool calls by intent. These counters are not accuracy or API-success measurements.
7. **Diagnostics UI** — local error log with JSON export and best-effort redaction.
8. **Chinese/English settings UI**.\n9. **Deep complex-task planning** — checkpointed execution plans for advanced 3D/CAD modeling, software architecture and research, with domain-specific validation gates and efficiency controls.

## Install

In a DSH plugin manager, install:

```text
@sususgh/dsh-ai-hitrate-booster
```

If your DSH build supports repository installation, use:

```text
https://github.com/sususgh/DSH-AI-HitRate-Booster
```

Restart/reload DSH after installation. The package requires Node.js **22.13 or newer**.

## Available tools

| Tool | Purpose |
| --- | --- |
| `ai_hitrate_prepare` | Classify a task and return model/request/retrieval guidance |
| `ai_hitrate_verify` | Run heuristic answer-quality checks |
| `ai_hitrate_models` | List DSH providers and models |
| `ai_hitrate_metrics` | View in-memory tool-use counters |\n| `ai_hitrate_deep_task` | Decompose complex work into phases, checkpoints and validation gates |

## Important capability boundaries

The deep-task planner provides an explicit execution scaffold and quality gates; it does not force hidden reasoning, generate 3D geometry by itself, or guarantee a numeric accuracy increase. Actual modeling requires a connected modeling engine/tool.\n\nThis release uses the DSH interfaces verified for native tool registration and model inventory. It does **not** claim to provide a global chat-completion middleware, intercept every API request, retry network requests, or force model switching. Those features require explicit host lifecycle hooks and must be implemented against a documented DSH API.

Retrieval planning is not document retrieval: connect a real search/vector database and reranker to execute it. The answer pre-check is a text heuristic, not browsing, citation validation or a factuality guarantee.

## Development

```bash
npm install
npm test
npm run check
```

See [architecture](docs/ARCHITECTURE.zh-CN.md) and [testing](docs/TESTING.zh-CN.md).

## License

This project’s original code authored by `sususgh` in versions released under MITNC-1.0 is licensed under the MIT + NO CLAUDE License (MITNC-1.0). The license text is provided in [`LICENSE`](./LICENSE). Anthropic, PBC and the other Excluded Parties defined in that license are not granted rights under it. Third-party components, upstream code, and previously distributed versions remain subject to their respective original licenses and grants.

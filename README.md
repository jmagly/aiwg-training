# aiwg-training

**Corpus-to-dataset pipeline for AI training data curation.** Ingests any source (filesystem, URL, git, or existing AIWG research REF), synthesizes examples, generates preference pairs for DPO/KTO, applies decontamination, and exports to industry-standard training formats (Alpaca, ShareGPT, ChatML, JSONL, Parquet) with full provenance and reproducibility.

Marketplace plugin for [AIWG](https://github.com/jmagly/aiwg). Ships as a dual-stack framework:

- **Agentic surface** (SKILL.md files): AI agents read these specs and execute them in-context. Works out of the box with any AIWG install.
- **Python runtime** (optional): `aiwg-training` CLI does the same operations deterministically. Installed on demand during `aiwg use training` when Python 3.10+ is detected.

## Install

```bash
# Install the AIWG marketplace (one-time, if you haven't already)
/plugin marketplace add jmagly/ai-writing-guide

# Install the training plugin
/plugin install training@aiwg

# Or via CLI
aiwg use training
```

The `post-install` hook detects Python 3.10+ and offers to install the optional runtime backend. Decline to run agent-only mode.

## What You Get

### Skills (15)

- `acquire-training-source` — ingest from file:, URL, git:, or ref:REF-XXX
- `example-quality-assess` — GRADE adaptation with 11 factors
- `license-check` — SPDX compliance with inheritance + laundering detection
- `example-synthesizer` — 4 patterns (Self-Instruct, Evol-Instruct, SQuAD, STaR)
- `preference-generator` — 3 modes (llm-judge, rule-based, human) + 4 export formats (DPO/KTO/ORPO/SimPO)
- `synthetic-data-generator` — 5 patterns (Orca, Phi, PersonaHub, STaR, ReST) with **Model Collapse guard**
- `format-adapter-alpaca` / `-sharegpt` / `-chatml` / `-jsonl` / `-parquet`
- `decontamination-check` — 3 detection modes (exact-ngram, fuzzy, semantic) against MMLU/GSM8K/HumanEval/HELM/MT-Bench/AlpacaEval
- `dataset-version` + `dataset-reproduce` — atomic publication with SHA-256 fixity + W3C PROV
- `dataset-docs` — auto-populated Datasheet + Model Card + Data Statement
- `flow-dataset-build` — end-to-end orchestrator chaining all stages

### Agents (7)

Domain agents with RLM-cost-guided model selection: `source-curator`, `example-synthesizer`, `preference-generator` (Opus for ambiguous judgments), `format-converter` (Haiku for bulk), `decontamination`, `dataset-evaluator`, `dataset-publication`.

### Research Foundation

Grounded in **485 REFs** from the AIWG research corpus covering:

- Preference algorithms: DPO, KTO, ORPO, SimPO, GRPO, IPO, RLAIF, UltraFeedback
- Synthesis: Self-Instruct, Evol-Instruct, Orca, Phi-1/3, PersonaHub, STaR, V-STaR, ReST, LIMA, SQuAD
- Safety: Benchmark Contamination, Llama Guard, Sleeper Agents, **Model Collapse** (recursion guard enforced)
- Governance: Datasheets for Datasets, Model Cards, Data Statements, ML Repro Checklist
- Formats: HuggingFace Datasets, ShareGPT, ChatML, Arrow+Parquet, dataset versioning

## Architecture

Two layers that delegate when both are present:

```
┌─────────────────────────────────────────────────────────────────┐
│ SKILL.md (agentic surface)                                       │
│   Read by AI agent → constructs prompts → executes operation     │
│                                                                   │
│   IF AIWG_TRAINING_AVAILABLE=1 (set by pre-skill.js hook):      │
│     → delegates batch work via `aiwg-training <subcommand>`     │
│   ELSE:                                                          │
│     → runs agent-only (slower, cost-effective for exploration)  │
└─────────────────────────────────────────────────────────────────┘
                              ↓ Bash invocation
┌─────────────────────────────────────────────────────────────────┐
│ aiwg-training CLI (optional Python runtime, in lib/)             │
│   - Deterministic format conversions                             │
│   - N-gram decontamination scans at scale                        │
│   - SHA-256 fixity + atomic publication                          │
│   - LLM-driven synthesis with Claude API                         │
│   - Mock client for tests, no real API calls needed              │
└─────────────────────────────────────────────────────────────────┘
```

### Why both?

- **Agent-only** is friction-free for exploratory work, small datasets, and users who don't want Python.
- **Python CLI** scales: 1M-record format conversion, 10K-record decontamination scans, GPU-free bulk synthesis via Haiku batching, byte-for-byte reproducibility.

## Python Runtime

See `lib/README.md` for standalone Python docs. Quick start:

```bash
cd lib/
python3 -m venv .venv
.venv/bin/pip install -e .[all]
.venv/bin/aiwg-training --help

# Format conversion example
.venv/bin/aiwg-training format convert examples.jsonl --target alpaca --output alpaca.jsonl

# End-to-end pipeline
.venv/bin/aiwg-training flow build config/pipeline.yaml --version 2026.4.0
```

## Storage Model

Three-tier per ADR-022 D3:

| Tier | Purpose |
|------|---------|
| Filesystem (`.aiwg/training/raw/`) | Raw sources before ingestion |
| Fortemi (preferred) | Durable, relationship-rich, cross-session |
| `aiwg index` (fallback) | Graph backend when Fortemi unavailable |

## Eval Execution

This framework **detects contamination** (training-eval overlap). Actual **evaluation execution** (running benchmarks against trained models) is delegated to the separate [`matric-eval`](https://git.integrolabs.net/roctinam/matric-eval) project. See `docs/matric-eval-integration.md`.

## Repository Layout

```
aiwg-training/
├── .claude-plugin/plugin.json    # Marketplace metadata
├── manifest.json                 # AIWG framework manifest (memory.topology)
├── hooks/
│   ├── post-install.js           # Optional Python runtime installer
│   └── pre-skill.js              # Exposes AIWG_TRAINING_BIN to skills
├── agents/                       # 7 domain agent definitions
├── skills/                       # 15 SKILL.md files
├── templates/                    # Datasheet, Model Card, Data Statement, etc.
├── schemas/                      # example-record, dataset-manifest, ...
├── rules/                        # license-check, decontamination-gate
├── docs/                         # matric-eval-integration
└── lib/                          # Python runtime (optional)
    └── aiwg_training/            # 14K lines, 144 tests
```

## License

MIT. See `LICENSE`.

## Support

- **Source (Gitea)**: https://git.integrolabs.net/roctinam/aiwg-training
- **Mirror (GitHub)**: https://github.com/jmagly/aiwg-training
- **AIWG**: https://github.com/jmagly/aiwg
- **Research corpus**: https://git.integrolabs.net/roctinam/research-papers

## ADRs

- [ADR-022 — Training Framework](https://git.integrolabs.net/roctinam/aiwg/src/branch/main/.aiwg/architecture/decisions/ADR-022-training-framework.md)
- [ADR-021 — Semantic Memory Kernel](https://git.integrolabs.net/roctinam/aiwg/src/branch/main/.aiwg/architecture/decisions/ADR-021-semantic-memory-kernel.md) (dependency)

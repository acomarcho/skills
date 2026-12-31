# Personal Agent Skills

This repository contains installable Agent Skills.

## Skills

### logbook

Creates and maintains persistent logbooks for multi-iteration engineering work, investigations, performance tuning, infrastructure changes, and agent handoffs.

### fresh-reviewer-loop

Iterates plans or implementations through fresh reviewer subagents until blockers and major issues converge.

### caveman

Ultra-compressed terse-response mode that cuts token usage while keeping full technical accuracy.

### statechart

Checks a TLA+ model or a Lean 4 proof and draws it as a Mermaid state diagram, showing how a system moves between states and the shortest path to any bug. Copied from [cursor/plugins](https://github.com/cursor/plugins/tree/main/pstack/skills/statechart) (MIT, by Lauren Tan).

### flowchart

Draws every choice and ending of a process as a Mermaid flowchart, and checks that no branch in the code was left out.

## Local Validation

List skills from this repository:

```bash
npx skills add . --list
```

Install the logbook skill into Codex from this local checkout:

```bash
npx skills add . --skill logbook -a codex -g -y
```

Install the fresh reviewer loop skill into Codex from this local checkout:

```bash
npx skills add . --skill fresh-reviewer-loop -a codex -g -y
```

Replace `codex` with another supported agent target when installing for a different harness.

## Publishing

Push this repository to GitHub, then install it from the published source:

```bash
npx skills add <owner>/<repo> --list
npx skills add <owner>/<repo> --skill logbook -a codex -g -y
npx skills add <owner>/<repo> --skill fresh-reviewer-loop -a codex -g -y
```

Once the repository is installed through the `skills` CLI, skills.sh can discover it through CLI telemetry and create the public listing.

## Portable Agent Preferences

`USER_PREFERENCES.md` contains a summary of personal agent preferences distilled from these skills. `USER_PREFERENCES_CAVEMAN.md` is the same content condensed in caveman style, for a smaller footprint on every system prompt. Both are meant to be copied directly into an agent's global instructions file — for example `~/.codex/AGENTS.md` or `~/.claude/CLAUDE.md` — when setting up another machine or harness.

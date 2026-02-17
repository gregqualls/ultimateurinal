# Ultimate Urinal (MVP)

Ultimate Urinal is a free browser game inspired by old flash-era challenge games.
You get one row of urinals, a ticking timer, and a social puzzle: pick only the safe spots according to bro code.

## Documentation First Workflow

These docs are part of the required dev process for this project and should be referenced continuously:

- `docs/stack.md` - approved stack, runtimes, package manager, and dependency guardrails.
- `docs/plan.md` - MVP implementation plan and progress tracker.
- `docs/bug-log.md` - bug fixes, root causes, and prevention notes.
- `docs/workflow.md` - step-by-step development workflow and definition of done.

Before coding each feature:

1. Check `docs/stack.md` to ensure tech choices stay aligned and lean.
2. Check `docs/plan.md` for current phase and open tasks.
3. Implement the change.
4. Record bug fixes in `docs/bug-log.md` if anything breaks.
5. Update `docs/plan.md` and follow `docs/workflow.md` checks.

## MVP Scope

- 50 total rounds, grouped as 5 levels with 10 rounds each.
- Single straight row of urinals.
- Lives system (3 lives per run) plus score.
- Divider and out-of-order mechanics introduced in later levels.
- Time-based rounds with speed bonuses.
- Desktop and mobile browser support.

## Commands

```bash
npm install
npm run dev
npm run build
npm run preview
```

## Round Audit Log

- The game writes per-round decision logs to local storage for logic verification.
- Open browser devtools and inspect `window.ultimateUrinalAuditLog`.
- Each entry records round, board states, divider positions, crowd scores, safe options, selected options, and outcome.

## Current Stack

- TypeScript
- Vite
- Phaser 3
- npm

## License

MIT. See `LICENSE`.

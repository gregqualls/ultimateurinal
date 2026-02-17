# Development Workflow

This project follows a docs-first workflow to stay consistent and avoid bloat.

## Daily Cycle

1. Read `docs/stack.md` before coding.
2. Read `docs/plan.md` and pick the current active step.
3. Implement only within approved stack and scope.
4. Run validation (`npm run build`) after meaningful changes.
5. If errors occur, log root cause and fix in `docs/bug-log.md`.
6. Update progress in `docs/plan.md`.
7. Keep README documentation links intact.

## Coding Rules

- Prefer small, focused modules over monolithic files.
- Use TypeScript strict mode cleanly (no ignored errors).
- Keep mobile and desktop behavior aligned for every feature.
- Keep controls readable and touch-friendly.

## Definition of Done (MVP Feature)

- Logic implemented and integrated in scene flow.
- UI feedback added where needed.
- Works for mouse and touch input.
- Build passes locally.
- Relevant docs updated.

## Regression Checklist

- Timer decreases correctly and fails round at zero.
- Submit validates both unsafe picks and missed safe picks.
- Lives decrease and game over triggers at zero.
- Round/level counters stay in sync across 50 rounds.
- Best score and highest round persist between sessions.

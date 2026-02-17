# Bug Log

Track errors and fixes to avoid repeating mistakes.

## Template

- Date:
- Area/File:
- Symptom:
- Root Cause:
- Fix:
- Prevention Rule:

## Entries

- Date: 2026-02-14
- Area/File: `src/scenes/UltimateUrinalScene.ts`
- Symptom: TypeScript strict error for implicit `any` in container iteration callback.
- Root Cause: Callback parameter for `iterate` lacked an explicit type.
- Fix: Added `Phaser.GameObjects.GameObject` type annotation.
- Prevention Rule: Under strict mode, type callback parameters in Phaser iteration/event utility functions.

- Date: 2026-02-14
- Area/File: Project scaffold
- Symptom: Node engine warnings during dependency install.
- Root Cause: Vite 7 recommends Node 20.19+, local runtime is 20.16.0.
- Fix: Proceeded with warning; install succeeded.
- Prevention Rule: Document engine warnings in stack reference and verify build after major updates.

- Date: 2026-02-14
- Area/File: Production build output
- Symptom: Rollup chunk-size warning (>500 kB).
- Root Cause: Phaser bundle size is large for a single-entry game build.
- Fix: Kept MVP as-is; warning is non-blocking and build succeeds.
- Prevention Rule: Only optimize chunk splitting if load performance becomes an issue during profiling.

- Date: 2026-02-14
- Area/File: `src/game/safety.ts`
- Symptom: Player could fail layouts where every empty urinal was adjacent to an occupied one.
- Root Cause: Safety logic enforced strict non-adjacent rule without fallback for "no better option" boards.
- Fix: Added fallback rule that treats all empty slots as valid when strict-safe set is empty.
- Prevention Rule: Keep gameplay rule exceptions encoded in pure logic functions and test edge layouts (3-slot, middle occupied).

- Date: 2026-02-14
- Area/File: `src/scenes/UltimateUrinalScene.ts`
- Symptom: Wrong answers immediately advanced, preventing player learning.
- Root Cause: Failure flow restarted round before showing safe solution.
- Fix: Added answer reveal colors and delayed transition with safe-index text feedback.
- Prevention Rule: Any fail state should include corrective feedback before progression.

- Date: 2026-02-14
- Area/File: `src/game/safety.ts`
- Symptom: Fallback rule could mark clearly worse adjacent choices as equally correct.
- Root Cause: Fallback returned all empty slots when strict-safe set was empty.
- Fix: Fallback now selects only least-crowded empty slots (fewest adjacent occupied neighbors, divider-aware).
- Prevention Rule: Etiquette fallback rules should rank options, not auto-approve all open slots.

- Date: 2026-02-14
- Area/File: `src/scenes/UltimateUrinalScene.ts`
- Symptom: Hard to verify why a given answer was judged correct/incorrect after a round.
- Root Cause: No persistent decision trail for layouts, selections, and evaluated safe indices.
- Fix: Added persistent round audit log (`window.ultimateUrinalAuditLog` + local storage) with board state and outcomes.
- Prevention Rule: Any puzzle validation system should include inspectable audit records for debugging.

- Date: 2026-02-14
- Area/File: `src/scenes/UltimateUrinalScene.ts`
- Symptom: Timer card overlapped game title on top header.
- Root Cause: Timer was fixed in top-center while title also occupied center lane.
- Fix: Moved timer to top-right card and made title size responsive.
- Prevention Rule: Reserve distinct HUD lanes (left stats, center title, right timer) and reflow on resize.

- Date: 2026-02-14
- Area/File: `src/game/safety.ts`, `src/scenes/UltimateUrinalScene.ts`
- Symptom: Some "correct" answers still felt off versus intended simple bro-code heuristic.
- Root Cause: Rule flow mixed strict-safe and fallback rules, creating edge-case ambiguity.
- Fix: Replaced with single scoring rule: valid picks are all non-occupied slots with minimum adjacent occupied count.
- Prevention Rule: Keep puzzle validation to one ranked scoring model and expose scores in audit logs.

- Date: 2026-02-14
- Area/File: `src/scenes/UltimateUrinalScene.ts`
- Symptom: Occupied stick figures looked visually broken and out-of-order was easy to miss.
- Root Cause: Independent line segments were not visually cohesive; out-of-order indicator was too subtle.
- Fix: Replaced occupied person with connected stick-figure graphics path and added bold red caution stripes + label for out-of-order.
- Prevention Rule: For gameplay-critical states, prioritize instantly recognizable silhouettes and high-contrast overlays.

- Date: 2026-02-14
- Area/File: `src/game/rounds.ts`
- Symptom: Early rounds felt too crowded for onboarding.
- Root Cause: Level 1 and Level 2 occupancy ranges were too wide.
- Fix: Set Level 1 to exactly 1 occupied and Level 2 to exactly 2 occupied.
- Prevention Rule: Lock early difficulty with deterministic density before introducing broader random ranges.

- Date: 2026-02-14
- Area/File: `src/game/safety.ts`, `src/scenes/UltimateUrinalScene.ts`
- Symptom: Out-of-order urinals could still be selected or treated as valid answers.
- Root Cause: Selection and safe-index eligibility checked for non-occupied instead of empty-only.
- Fix: Restricted interactivity and valid-answer logic to `empty` slots only; updated hint copy to match.
- Prevention Rule: Keep selectable-state checks consistent across logic and UI interaction paths.

- Date: 2026-02-14
- Area/File: `src/scenes/UltimateUrinalScene.ts`, `src/game/types.ts`, `src/game/rounds.ts`, `src/game/safety.ts`
- Symptom: Needed clearer level progression explanations and additional late-game hazard for playtesting.
- Root Cause: Existing transition messaging was too light and lacked mechanic-specific onboarding.
- Fix: Added level-briefing overlay between levels, fireworks finale on full clear, and urine-floor hazard rules/visuals.
- Prevention Rule: Introduce each new mechanic with an interstitial explanation before first appearance.

- Date: 2026-02-14
- Area/File: `src/scenes/UltimateUrinalScene.ts`, `src/game/rounds.ts`
- Symptom: Different runs could land on identical scores even when one run felt faster.
- Root Cause: Time bonus weighting and granularity were too low.
- Fix: Increased time multiplier and added speed-tier bonuses based on remaining-time ratio.
- Prevention Rule: Keep score model sensitive enough that play-speed differences are reflected in totals.

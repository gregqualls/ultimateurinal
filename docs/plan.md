# MVP Plan and Progress

## Product Goal

Ship a playable browser MVP of Ultimate Urinal with 50 rounds, escalating difficulty, lives-based runs, score, and local best-run persistence.

## Scope Lock

- Total rounds: 50
- Structure: 5 levels x 10 rounds
- Perspective: single straight row
- Style: cartoon arcade
- Penalty model: lives system
- Audio: light SFX

## Phases

1. Project scaffold and base game loop
2. Round generation and bro-code safety logic
3. HUD, timer, lives, scoring, submit flow
4. Difficulty progression for all 50 rounds
5. Mobile responsiveness and desktop polish
6. Local persistence for best score and highest round
7. QA and balancing pass

## Progress

- [x] Scaffold Vite + TypeScript project
- [x] Add Phaser and bootstrap game scene
- [x] Implement single-row board rendering
- [x] Implement safe-slot evaluation with divider logic
- [x] Add out-of-order state support
- [x] Add timer, scoring, and lives-based fail conditions
- [x] Add 50-round progression config (5 levels x 10 rounds)
- [x] Add start/game-over overlays
- [x] Add lightweight generated SFX with mute toggle
- [x] Add local storage for best score/highest round
- [x] Run build verification and adjust any type/runtime issues
- [x] Update rule set: if no strict safe slot exists, only least-crowded open option(s) are valid
- [x] Reveal correct answer on wrong submissions before next round
- [x] Increase timer prominence in HUD
- [x] Refresh visuals with modernized board and urinal styling
- [x] Add persistent round audit log for post-run logic verification
- [x] Reposition timer HUD to avoid overlap with game title
- [x] Add persistent audit logging and remove in-game audit button per playtest preference
- [x] Simplify bro-code logic to minimum-adjacent scoring model
- [x] Include crowd-score details in round audit entries
- [x] Tune early-level occupancy to fixed counts (L1=1 person, L2=2 people)
- [x] Improve occupied stick-figure rendering and out-of-order prominence
- [x] Simplify opening screen copy for clearer objective and urgency
- [x] Make out-of-order urinals non-selectable and never valid answers
- [x] Add level-transition fanfare + instructional level briefing overlays
- [x] Add full-run fireworks finale
- [x] Add urine-on-floor hazard (selectable but always wrong, not occupied)
- [x] Add playtest start-level selector on opening screen
- [x] Increase occupied figure scale to read larger than urinals
- [x] Increase speed-based scoring weight so faster clears score higher
- [ ] Tune balance after playtesting on desktop and mobile

## Acceptance Criteria

- Game runs in browser on desktop and mobile.
- Progresses through all 50 rounds unless player loses all lives.
- Starts at 3 urinals and scales up by level.
- Dividers and out-of-order mechanics appear in later rounds.
- End screen shows current run and saved best results.

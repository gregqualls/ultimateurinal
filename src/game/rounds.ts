import type { RoundPlan, RoundSpec } from './types'

const ROUND_COUNT = 50
const ROUNDS_PER_LEVEL = 10

const LEVEL_SPECS: RoundSpec[] = [
  {
    urinalMin: 3,
    urinalMax: 5,
    occupiedMin: 1,
    occupiedMax: 1,
    dividerMax: 0,
    outOfOrderMax: 0,
    urineFloorMax: 0,
    timeLimitBaseSec: 18,
    timeLimitMinSec: 13,
  },
  {
    urinalMin: 5,
    urinalMax: 7,
    occupiedMin: 2,
    occupiedMax: 2,
    dividerMax: 0,
    outOfOrderMax: 0,
    urineFloorMax: 0,
    timeLimitBaseSec: 17,
    timeLimitMinSec: 12,
  },
  {
    urinalMin: 7,
    urinalMax: 9,
    occupiedMin: 3,
    occupiedMax: 5,
    dividerMax: 2,
    outOfOrderMax: 0,
    urineFloorMax: 0,
    timeLimitBaseSec: 15,
    timeLimitMinSec: 10,
  },
  {
    urinalMin: 9,
    urinalMax: 11,
    occupiedMin: 4,
    occupiedMax: 6,
    dividerMax: 3,
    outOfOrderMax: 2,
    urineFloorMax: 0,
    timeLimitBaseSec: 13,
    timeLimitMinSec: 9,
  },
  {
    urinalMin: 11,
    urinalMax: 14,
    occupiedMin: 5,
    occupiedMax: 8,
    dividerMax: 4,
    outOfOrderMax: 3,
    urineFloorMax: 2,
    timeLimitBaseSec: 12,
    timeLimitMinSec: 8,
  },
]

export function getRoundPlan(round: number): RoundPlan {
  const clampedRound = Math.max(1, Math.min(round, ROUND_COUNT))
  const level = Math.ceil(clampedRound / ROUNDS_PER_LEVEL)
  const spec = LEVEL_SPECS[level - 1]
  return {
    round: clampedRound,
    level,
    spec,
  }
}

export function isRunComplete(round: number): boolean {
  return round > ROUND_COUNT
}

export function getRoundProgressInLevel(round: number): number {
  return ((round - 1) % ROUNDS_PER_LEVEL) + 1
}

export const GAME_CONSTANTS = {
  totalRounds: ROUND_COUNT,
  roundsPerLevel: ROUNDS_PER_LEVEL,
  startingLives: 3,
  correctPickPoints: 100,
  clearBonusPoints: 200,
  perfectBonusPoints: 150,
  timeBonusMultiplier: 100,
  storageKey: 'ultimate_urinal_mvp_stats_v1',
} as const

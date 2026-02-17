import type { RoundLayout, SlotState } from './types'

function isOccupiedForCrowding(state: SlotState): boolean {
  return state === 'occupied'
}

function isSelectable(state: SlotState): boolean {
  return state === 'empty'
}

export function getAdjacentOccupiedCount(index: number, states: SlotState[], dividers: boolean[]): number {
  const hasLeftNeighbor = index > 0
  const hasRightNeighbor = index < states.length - 1

  const leftBlockedByDivider = hasLeftNeighbor ? dividers[index - 1] : false
  const rightBlockedByDivider = hasRightNeighbor ? dividers[index] : false

  const leftIsOccupied = hasLeftNeighbor ? isOccupiedForCrowding(states[index - 1]) : false
  const rightIsOccupied = hasRightNeighbor ? isOccupiedForCrowding(states[index + 1]) : false

  let count = 0
  if (hasLeftNeighbor && !leftBlockedByDivider && leftIsOccupied) {
    count += 1
  }

  if (hasRightNeighbor && !rightBlockedByDivider && rightIsOccupied) {
    count += 1
  }

  return count
}

export function getCrowdScores(states: SlotState[], dividers: boolean[]): number[] {
  return states.map((state, index) => {
    if (!isSelectable(state)) {
      return -1
    }

    return getAdjacentOccupiedCount(index, states, dividers)
  })
}

export function getMinimumCrowdScore(states: SlotState[], dividers: boolean[]): number {
  const crowdScores = getCrowdScores(states, dividers).filter((score) => score >= 0)
  if (crowdScores.length === 0) {
    return Number.POSITIVE_INFINITY
  }

  return Math.min(...crowdScores)
}

export function evaluateSafeIndices(states: SlotState[], dividers: boolean[]): number[] {
  const crowdScores = getCrowdScores(states, dividers)
  const minScore = crowdScores.reduce((lowest, score) => {
    if (score < 0) {
      return lowest
    }

    return Math.min(lowest, score)
  }, Number.POSITIVE_INFINITY)

  if (!Number.isFinite(minScore)) {
    return []
  }

  return crowdScores.reduce<number[]>((safe, score, index) => {
    if (score === minScore) {
      safe.push(index)
    }
    return safe
  }, [])
}

export function generateLayout(
  urinalCount: number,
  occupiedCount: number,
  dividerCount: number,
  outOfOrderCount: number,
  urineFloorCount: number,
  randomBetween: (min: number, max: number) => number,
): RoundLayout {
  const maxAttempts = 120

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const states: SlotState[] = Array.from({ length: urinalCount }, () => 'empty')
    const dividers: boolean[] = Array.from({ length: Math.max(0, urinalCount - 1) }, () => false)

    const allIndices = shuffledIndices(urinalCount, randomBetween)

    let cursor = 0
    const cappedOutOfOrder = Math.min(outOfOrderCount, Math.max(0, urinalCount - 1))
    for (let i = 0; i < cappedOutOfOrder; i += 1) {
      states[allIndices[cursor]] = 'out_of_order'
      cursor += 1
    }

    const remainingForUrine = Math.max(0, urinalCount - cappedOutOfOrder - 1)
    const cappedUrineFloor = Math.min(urineFloorCount, remainingForUrine)
    for (let i = 0; i < cappedUrineFloor && cursor < allIndices.length; i += 1) {
      states[allIndices[cursor]] = 'urine_floor'
      cursor += 1
    }

    const remainingForOccupied = Math.max(1, urinalCount - cappedOutOfOrder - cappedUrineFloor - 1)
    const cappedOccupied = Math.min(occupiedCount, remainingForOccupied)
    for (let i = 0; i < cappedOccupied && cursor < allIndices.length; i += 1) {
      states[allIndices[cursor]] = 'occupied'
      cursor += 1
    }

    const dividerSlots = shuffledIndices(Math.max(0, urinalCount - 1), randomBetween)
    const cappedDividers = Math.min(dividerCount, dividerSlots.length)
    for (let i = 0; i < cappedDividers; i += 1) {
      dividers[dividerSlots[i]] = true
    }

    const safeIndices = evaluateSafeIndices(states, dividers)
    const minCrowdScore = getMinimumCrowdScore(states, dividers)

    if (safeIndices.length > 0 && minCrowdScore <= 1) {
      return {
        states,
        dividers,
        safeIndices,
      }
    }
  }

  return buildFallbackLayout(urinalCount)
}

function buildFallbackLayout(urinalCount: number): RoundLayout {
  const states: SlotState[] = Array.from({ length: urinalCount }, () => 'empty')
  for (let index = 1; index < urinalCount; index += 3) {
    states[index] = 'occupied'
  }

  const dividers: boolean[] = Array.from({ length: Math.max(0, urinalCount - 1) }, (_, index) => index % 3 === 2)
  const safeIndices = evaluateSafeIndices(states, dividers)

  return {
    states,
    dividers,
    safeIndices,
  }
}

function shuffledIndices(length: number, randomBetween: (min: number, max: number) => number): number[] {
  const indices = Array.from({ length }, (_, index) => index)
  for (let i = indices.length - 1; i > 0; i -= 1) {
    const swapIndex = randomBetween(0, i)
    const temp = indices[i]
    indices[i] = indices[swapIndex]
    indices[swapIndex] = temp
  }
  return indices
}

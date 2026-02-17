export type SlotState = 'empty' | 'occupied' | 'out_of_order' | 'urine_floor'

export interface RoundSpec {
  urinalMin: number
  urinalMax: number
  occupiedMin: number
  occupiedMax: number
  dividerMax: number
  outOfOrderMax: number
  urineFloorMax: number
  timeLimitBaseSec: number
  timeLimitMinSec: number
}

export interface RoundPlan {
  round: number
  level: number
  spec: RoundSpec
}

export interface RoundLayout {
  states: SlotState[]
  dividers: boolean[]
  safeIndices: number[]
}

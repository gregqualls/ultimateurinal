import Phaser from 'phaser'
import { GAME_CONSTANTS, getRoundPlan, getRoundProgressInLevel, isRunComplete } from '../game/rounds'
import { generateLayout, getCrowdScores, getMinimumCrowdScore } from '../game/safety'
import { SfxPlayer } from '../game/sfx'
import type { RoundLayout, SlotState } from '../game/types'

interface StoredStats {
  bestScore: number
  highestRound: number
}

interface RoundAuditEntry {
  runId: number
  timestamp: string
  round: number
  level: number
  outcome: 'success' | 'wrong_submission' | 'missed_safe' | 'timeout'
  livesAfter: number
  selected: number[]
  safe: number[]
  states: SlotState[]
  dividerAfter: number[]
  crowdScores: number[]
  minCrowdScore: number
  timeRemainingSec: number
}

interface SlotView {
  index: number
  state: SlotState
  container: Phaser.GameObjects.Container
  shell: Phaser.GameObjects.Ellipse
  glow: Phaser.GameObjects.Ellipse
}

const SLOT_COLORS = {
  empty: 0xfafcff,
  selected: 0xb7ffe6,
  occupied: 0x9fd3f3,
  outOfOrder: 0xe2d0d0,
  safeReveal: 0x9af6de,
  wrongReveal: 0xff9b9b,
  missedReveal: 0x98deff,
} as const

export class UltimateUrinalScene extends Phaser.Scene {
  private static readonly AUDIT_STORAGE_KEY = 'ultimate_urinal_round_audit_v1'

  private readonly isDev = import.meta.env.DEV

  private currentRound = 1

  private score = 0

  private lives = GAME_CONSTANTS.startingLives

  private currentLayout: RoundLayout | null = null

  private selectedIndices = new Set<number>()

  private timerRemainingSec = 0

  private currentRoundTimeLimitSec = 0

  private lastTick = 0

  private isPlaying = false

  private controlsLocked = true

  private hadMistakeThisRound = false

  private endedWithWin = false

  private decorObjects: Phaser.GameObjects.GameObject[] = []

  private boardObjects: Phaser.GameObjects.GameObject[] = []

  private slotViews: SlotView[] = []

  private statsText!: Phaser.GameObjects.Text

  private timerValueText!: Phaser.GameObjects.Text

  private timerLabelText!: Phaser.GameObjects.Text

  private timerCardBg!: Phaser.GameObjects.Rectangle

  private hintText!: Phaser.GameObjects.Text

  private submitButton!: Phaser.GameObjects.Container

  private clearButton!: Phaser.GameObjects.Container

  private muteButton!: Phaser.GameObjects.Container

  private levelIntroOverlay: Phaser.GameObjects.Container | null = null

  private startOverlay: Phaser.GameObjects.Container | null = null

  private endOverlay: Phaser.GameObjects.Container | null = null

  private sfx = new SfxPlayer()

  private currentRunId = Date.now()

  private selectedStartLevel = 1

  private roundAuditLog: RoundAuditEntry[] = []

  private stats: StoredStats = {
    bestScore: 0,
    highestRound: 1,
  }

  public constructor() {
    super('ultimate-urinal')
  }

  public create(): void {
    this.cameras.main.setBackgroundColor('#ecf8ff')
    this.loadStats()
    this.loadAuditLog()
    this.drawBackgroundDecor()
    this.createHud()
    this.createButtons()
    this.createStartOverlay()
    this.refreshHudText()

    this.scale.on('resize', this.handleResize, this)

    this.input.on('pointerdown', () => {
      this.sfx.unlock()
    })
  }

  public update(time: number): void {
    if (!this.isPlaying || this.controlsLocked) {
      return
    }

    if (!this.lastTick) {
      this.lastTick = time
      return
    }

    const elapsedSec = (time - this.lastTick) / 1000
    this.lastTick = time
    this.timerRemainingSec = Math.max(0, this.timerRemainingSec - elapsedSec)

    if (this.timerRemainingSec <= 0) {
      this.timerRemainingSec = 0
      this.handleRoundFailure('Time is up!')
      return
    }

    this.refreshHudText()
  }

  private createHud(): void {
    this.statsText = this.add
      .text(24, 24, '', {
        fontFamily: 'Nunito',
        fontSize: '22px',
        fontStyle: '800',
        color: '#0d3956',
        stroke: '#ffffff',
        strokeThickness: 4,
      })
      .setDepth(20)

    this.timerCardBg = this.add
      .rectangle(this.scale.width * 0.5, 72, 180, 108, 0x113550, 0.92)
      .setStrokeStyle(4, 0x73d4ff)
      .setDepth(20)

    this.timerLabelText = this.add
      .text(this.timerCardBg.x, this.timerCardBg.y - 24, 'TIME', {
        fontFamily: 'Nunito',
        fontSize: '22px',
        fontStyle: '800',
        color: '#9ddcff',
      })
      .setOrigin(0.5)
      .setDepth(21)

    this.timerValueText = this.add
      .text(this.timerCardBg.x, this.timerCardBg.y + 12, '0.0', {
        fontFamily: 'Nunito',
        fontSize: '46px',
        fontStyle: '800',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setDepth(21)

    this.hintText = this.add
      .text(this.scale.width * 0.5, this.scale.height - 130, '', {
        fontFamily: 'Nunito',
        fontSize: '21px',
        fontStyle: '800',
        color: '#11445f',
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(20)
  }

  private createButtons(): void {
    this.submitButton = this.createButton('SUBMIT', 0x2eb770, () => this.submitSelection())
    this.clearButton = this.createButton('CLEAR', 0x2e87d0, () => this.clearSelection())
    this.muteButton = this.createButton('SFX ON', 0x6c63d9, () => this.toggleMute())
    this.layoutButtons()
  }

  private createStartOverlay(): void {
    const panelWidth = Math.min(this.scale.width - 30, 800)
    const panelHeight = Math.min(this.scale.height - 36, 530)
    const panelX = this.scale.width * 0.5
    const panelY = this.scale.height * 0.5

    const bg = this.add
      .rectangle(panelX, panelY, panelWidth, panelHeight, 0x0f3554, 0.94)
      .setStrokeStyle(6, 0xffffff)
      .setDepth(40)

    const title = this.add
      .text(panelX, panelY - panelHeight * 0.34, 'ULTIMATE URINAL CHALLENGE', {
        fontFamily: 'Bangers',
        fontSize: '78px',
        color: '#ffffff',
        stroke: '#6bcfff',
        strokeThickness: 7,
      })
      .setOrigin(0.5)
      .setDepth(41)

    const intro = this.add
      .text(
        panelX,
        panelY - panelHeight * 0.08,
        [
          'Goal: find all urinals with the fewest people standing next to you.',
          'You have to pee real bad, so you only get a short timer to choose.',
          'Tap all best options, then hit SUBMIT.',
        ].join('\n'),
        {
          fontFamily: 'Nunito',
          fontSize: '24px',
          fontStyle: '800',
          color: '#d9f2ff',
          align: 'center',
          lineSpacing: 8,
        },
      )
      .setOrigin(0.5)
      .setDepth(41)

    const overlayItems: Phaser.GameObjects.GameObject[] = [bg, title, intro]

    if (this.isDev) {
      const selectorLabel = this.add
        .text(panelX, panelY + panelHeight * 0.13, 'Playtest Start Level', {
          fontFamily: 'Nunito',
          fontSize: '24px',
          fontStyle: '800',
          color: '#bde9ff',
        })
        .setOrigin(0.5)
        .setDepth(41)

      const levelButtons: Phaser.GameObjects.Container[] = []
      const selectedLevelText = this.add
        .text(panelX, panelY + panelHeight * 0.28, `Selected: Level ${this.selectedStartLevel}`, {
          fontFamily: 'Nunito',
          fontSize: '20px',
          fontStyle: '800',
          color: '#d9f2ff',
        })
        .setOrigin(0.5)
        .setDepth(41)

      const refreshLevelButtonStyles = (): void => {
        levelButtons.forEach((button, idx) => {
          const buttonBg = button.list[0]
          const buttonText = button.list[1]
          const level = idx + 1
          const selected = level === this.selectedStartLevel
          if (buttonBg instanceof Phaser.GameObjects.Rectangle) {
            buttonBg.setFillStyle(selected ? 0x2cb986 : 0x2f5571)
            buttonBg.setStrokeStyle(3, selected ? 0xffffff : 0x88c9ea)
          }

          if (buttonText instanceof Phaser.GameObjects.Text) {
            buttonText.setColor(selected ? '#ffffff' : '#c6e9ff')
          }
        })
        selectedLevelText.setText(`Selected: Level ${this.selectedStartLevel}`)
      }

      for (let level = 1; level <= 5; level += 1) {
        const width = 64
        const height = 46
        const x = panelX + (level - 3) * 80
        const y = panelY + panelHeight * 0.2
        const levelBox = this.add.rectangle(0, 0, width, height, 0x2f5571).setStrokeStyle(3, 0x88c9ea).setInteractive({ useHandCursor: true })
        const levelText = this.add
          .text(0, 0, String(level), {
            fontFamily: 'Nunito',
            fontSize: '24px',
            fontStyle: '800',
            color: '#c6e9ff',
          })
          .setOrigin(0.5)

        const levelButton = this.add.container(x, y, [levelBox, levelText]).setDepth(41)
        levelBox.on('pointerdown', () => {
          this.selectedStartLevel = level
          refreshLevelButtonStyles()
        })
        levelBox.on('pointerover', () => levelButton.setScale(1.06))
        levelBox.on('pointerout', () => levelButton.setScale(1))
        levelButtons.push(levelButton)
      }

      refreshLevelButtonStyles()
      overlayItems.push(selectorLabel, ...levelButtons, selectedLevelText)
    }

    const startButton = this.createButton('START RUN', 0xf27d36, () => {
      this.startOverlay?.destroy(true)
      this.startOverlay = null
      this.startRun()
    })
      .setDepth(41)
      .setPosition(panelX, panelY + panelHeight * 0.42)

    overlayItems.push(startButton)

    this.startOverlay = this.add
      .container(0, 0, overlayItems)
      .setDepth(40)
  }

  private startRun(): void {
    if (!this.isDev) {
      this.selectedStartLevel = 1
    }
    this.currentRunId = Date.now()
    this.currentRound = (this.selectedStartLevel - 1) * GAME_CONSTANTS.roundsPerLevel + 1
    this.score = 0
    this.lives = GAME_CONSTANTS.startingLives
    this.isPlaying = true
    this.controlsLocked = false
    this.hadMistakeThisRound = false
    this.startRound()
  }

  private startRound(): void {
    this.clearBoard()
    this.selectedIndices.clear()
    this.hadMistakeThisRound = false

    const plan = getRoundPlan(this.currentRound)
    const progressInLevel = getRoundProgressInLevel(this.currentRound)
    const urinalCount = this.randomBetween(plan.spec.urinalMin, plan.spec.urinalMax)

    const outOfOrderCap = Math.min(plan.spec.outOfOrderMax, Math.max(0, urinalCount - 2))
    const outOfOrderCount = this.randomBetween(0, outOfOrderCap)
    const urineFloorCap = Math.min(plan.spec.urineFloorMax, Math.max(0, urinalCount - outOfOrderCount - 2))
    const urineFloorCount = this.randomBetween(0, urineFloorCap)
    const occupiedCap = Math.min(plan.spec.occupiedMax, Math.max(1, urinalCount - outOfOrderCount - urineFloorCount - 1))
    const occupiedMin = Math.min(plan.spec.occupiedMin, occupiedCap)
    const occupiedCount = this.randomBetween(occupiedMin, occupiedCap)
    const dividerCount = this.randomBetween(0, plan.spec.dividerMax)

    const timeLimit = Phaser.Math.Clamp(
      plan.spec.timeLimitBaseSec - (progressInLevel - 1) * 0.5,
      plan.spec.timeLimitMinSec,
      plan.spec.timeLimitBaseSec,
    )

    this.timerRemainingSec = timeLimit
    this.currentRoundTimeLimitSec = timeLimit
    this.lastTick = 0
    this.currentLayout = generateLayout(urinalCount, occupiedCount, dividerCount, outOfOrderCount, urineFloorCount, this.randomBetween)

    this.renderBoard(this.currentLayout)
    this.hintText.setText(this.getRoundHint())
    this.refreshHudText()

    this.tweens.add({
      targets: this.boardObjects,
      alpha: { from: 0, to: 1 },
      y: '+=0',
      duration: 240,
      ease: 'Quad.Out',
      stagger: 22,
    })
  }

  private renderBoard(layout: RoundLayout): void {
    const count = layout.states.length
    const width = this.scale.width
    const height = this.scale.height
    const usableWidth = Math.min(width - 50, 1300)
    const spacing = usableWidth / Math.max(1, count)
    const urinalWidth = Phaser.Math.Clamp(spacing * 0.64, 56, 100)
    const urinalHeight = Phaser.Math.Clamp(urinalWidth * 1.58, 88, 170)
    const baseX = width * 0.5 - ((count - 1) * spacing) * 0.5
    const y = height * 0.55

    this.slotViews = []
    this.boardObjects = []

    for (let index = 0; index < count; index += 1) {
      const x = baseX + index * spacing
      const view = this.createUrinal(x, y, urinalWidth, urinalHeight, layout.states[index], index)
      this.slotViews.push(view)
      this.boardObjects.push(view.container)

      if (index < count - 1 && layout.dividers[index]) {
        const dividerShadow = this.add.rectangle(x + spacing * 0.5 + 3, y + 5, 17, urinalHeight + 60, 0x2f4f5f, 0.26).setDepth(8)
        const divider = this.add
          .rectangle(x + spacing * 0.5, y, 16, urinalHeight + 58, 0x67808f, 1)
          .setStrokeStyle(3, 0x304452)
          .setDepth(9)
        this.boardObjects.push(dividerShadow, divider)
      }
    }
  }

  private createUrinal(
    x: number,
    y: number,
    width: number,
    height: number,
    state: SlotState,
    index: number,
  ): SlotView {
    const shadowColor = state === 'urine_floor' ? 0xd5b532 : 0x0e3045
    const shadowAlpha = state === 'urine_floor' ? 0.54 : 0.2
    const shadowWidth = state === 'urine_floor' ? width * 0.92 : width * 0.78
    const shadowHeight = state === 'urine_floor' ? height * 0.28 : height * 0.24
    const shadow = this.add.ellipse(0, height * 0.62, shadowWidth, shadowHeight, shadowColor, shadowAlpha)
    const glow = this.add.ellipse(0, 0, width * 1.05, height * 1.08, 0x60dbff, 0.0)
    const bodyColor = state === 'occupied' ? SLOT_COLORS.occupied : SLOT_COLORS.empty
    const shell = this.add.ellipse(0, 0, width * 0.78, height, bodyColor).setStrokeStyle(4, 0x4f88aa)
    const rim = this.add.ellipse(0, 0, width * 0.47, height * 0.56, 0xdcf3ff).setStrokeStyle(3, 0x7db7d7)
    const flushStem = this.add.rectangle(0, -height * 0.64, width * 0.08, height * 0.22, 0xb8ccd8).setStrokeStyle(2, 0x6d94ab)
    const flushHandle = this.add.rectangle(width * 0.17, -height * 0.58, width * 0.22, height * 0.06, 0xc7dbe8).setStrokeStyle(2, 0x6d94ab)
    const flushCap = this.add.circle(0, -height * 0.74, width * 0.07, 0xe7f2f8).setStrokeStyle(2, 0x6d94ab)
    const shine = this.add.ellipse(-width * 0.17, -height * 0.2, width * 0.12, height * 0.24, 0xffffff, 0.45)
    const numberLabel = this.add
      .text(0, height * 0.58, String(index + 1), {
        fontFamily: 'Nunito',
        fontSize: `${Math.round(width * 0.28)}px`,
        fontStyle: '800',
        color: '#1b5c7f',
      })
      .setOrigin(0.5)

    const container = this.add
      .container(x, y, [shadow, glow, flushStem, flushHandle, flushCap, shell, rim, shine, numberLabel])
      .setDepth(10)

    if (state === 'occupied') {
      const head = this.add.circle(0, -height * 0.42, width * 0.2, 0x2f3a44)
      const stick = this.add.graphics()
      stick.lineStyle(8, 0x2f3a44, 1)
      stick.beginPath()
      stick.moveTo(0, -height * 0.24)
      stick.lineTo(0, height * 0.34)
      stick.moveTo(0, -height * 0.08)
      stick.lineTo(-width * 0.3, height * 0.12)
      stick.moveTo(0, -height * 0.08)
      stick.lineTo(width * 0.3, height * 0.12)
      stick.moveTo(0, height * 0.34)
      stick.lineTo(-width * 0.24, height * 0.62)
      stick.moveTo(0, height * 0.34)
      stick.lineTo(width * 0.24, height * 0.62)
      stick.strokePath()

      container.add([head, stick])
    }

    if (state === 'out_of_order') {
      shell.setStrokeStyle(5, 0xb92f2f)

      const stripeA = this.add
        .rectangle(0, -height * 0.08, width * 0.96, height * 0.16, 0xca4040)
        .setAngle(-24)
        .setStrokeStyle(2, 0xffffff)
      const stripeB = this.add
        .rectangle(0, height * 0.12, width * 0.96, height * 0.16, 0xca4040)
        .setAngle(-24)
        .setStrokeStyle(2, 0xffffff)
      const badge = this.add
        .text(0, 0, 'OUT\nOF ORDER', {
          fontFamily: 'Nunito',
          fontSize: `${Math.round(width * 0.16)}px`,
          fontStyle: '800',
          color: '#ffffff',
          backgroundColor: '#9d2e2e',
          align: 'center',
          padding: { x: 7, y: 4 },
        })
        .setOrigin(0.5)

      container.add([stripeA, stripeB, badge])
    }

    if (state === 'empty' || state === 'urine_floor') {
      shell.setInteractive({ useHandCursor: true })
      shell.on('pointerdown', () => {
        if (!this.isPlaying || this.controlsLocked) {
          return
        }

        if (this.selectedIndices.has(index)) {
          this.selectedIndices.delete(index)
          this.applySelectionStyle(index, false)
        } else {
          this.selectedIndices.add(index)
          this.applySelectionStyle(index, true)
        }

        this.sfx.select()
      })
    }

    return {
      index,
      state,
      container,
      shell,
      glow,
    }
  }

  private submitSelection(): void {
    if (!this.isPlaying || this.controlsLocked || !this.currentLayout) {
      return
    }

    const selectedIndices = [...this.selectedIndices].sort((a, b) => a - b)
    const safeSet = new Set(this.currentLayout.safeIndices)
    let wrongSelection = false
    let missedSafe = false

    selectedIndices.forEach((selectedIndex) => {
      if (!safeSet.has(selectedIndex)) {
        wrongSelection = true
      }
    })

    this.currentLayout.safeIndices.forEach((safeIndex) => {
      if (!this.selectedIndices.has(safeIndex)) {
        missedSafe = true
      }
    })

    if (wrongSelection || missedSafe) {
      const message = wrongSelection ? 'Wrong pick. Showing correct spots.' : 'You missed a safe spot. Showing answer.'
      this.handleRoundFailure(message, selectedIndices, wrongSelection ? 'wrong_submission' : 'missed_safe')
      return
    }

    this.pushAuditEntry('success', selectedIndices)

    const roundTimeBonus = Math.round(this.timerRemainingSec * GAME_CONSTANTS.timeBonusMultiplier)
    const timeRatio = this.currentRoundTimeLimitSec > 0 ? this.timerRemainingSec / this.currentRoundTimeLimitSec : 0
    const speedTierBonus =
      timeRatio >= 0.75 ? 300 : timeRatio >= 0.5 ? 180 : timeRatio >= 0.25 ? 90 : 0
    const correctPickScore = this.currentLayout.safeIndices.length * GAME_CONSTANTS.correctPickPoints
    const clearBonus = GAME_CONSTANTS.clearBonusPoints
    const perfectBonus = this.hadMistakeThisRound ? 0 : GAME_CONSTANTS.perfectBonusPoints

    this.score += roundTimeBonus + speedTierBonus + correctPickScore + clearBonus + perfectBonus
    this.sfx.success()

    const finishedRound = this.currentRound
    this.currentRound += 1

    if (finishedRound % GAME_CONSTANTS.roundsPerLevel === 0 && !isRunComplete(this.currentRound)) {
      this.sfx.levelUp()
      this.hintText.setText(`Level ${getRoundPlan(this.currentRound).level} unlocked.`)
      this.spawnCelebrationBurst(this.scale.width * 0.5, this.scale.height * 0.38, 20, false)
      this.controlsLocked = true
      this.time.delayedCall(850, () => {
        this.showLevelIntroOverlay(getRoundPlan(this.currentRound).level)
      })
      return
    } else {
      this.hintText.setText('Clean execution. Next lineup coming in...')
    }

    if (isRunComplete(this.currentRound)) {
      this.showRunEnd(true)
      return
    }

    this.controlsLocked = true
    this.time.delayedCall(680, () => {
      this.controlsLocked = false
      this.startRound()
    })
  }

  private clearSelection(): void {
    if (!this.isPlaying || this.controlsLocked) {
      return
    }

    this.selectedIndices.clear()
    this.slotViews.forEach((view) => {
      if (view.state === 'empty' || view.state === 'urine_floor') {
        view.shell.setFillStyle(SLOT_COLORS.empty)
        view.glow.setFillStyle(0x60dbff, 0)
      }
    })
    this.sfx.clearSelection()
  }

  private handleRoundFailure(
    message: string,
    selectedSnapshot: number[] = [...this.selectedIndices].sort((a, b) => a - b),
    outcome: 'wrong_submission' | 'missed_safe' | 'timeout' = 'timeout',
  ): void {
    this.lives -= 1
    this.hadMistakeThisRound = true
    this.controlsLocked = true
    this.sfx.wrong()
    this.sfx.lifeLost()

    this.revealCorrectAnswer()
    this.pushAuditEntry(outcome, selectedSnapshot)

    const safeNumbers = this.currentLayout ? this.currentLayout.safeIndices.map((index) => index + 1).join(', ') : ''
    const livesText = this.lives <= 0 ? 'Final life used.' : `Lives left: ${this.lives}.`
    this.hintText.setText(`${message} Safe: ${safeNumbers}. ${livesText}`)

    this.time.delayedCall(1700, () => {
      if (this.lives <= 0) {
        this.showRunEnd(false)
        return
      }

      this.controlsLocked = false
      this.startRound()
    })
  }

  private revealCorrectAnswer(): void {
    if (!this.currentLayout) {
      return
    }

    const safeSet = new Set(this.currentLayout.safeIndices)

    this.slotViews.forEach((view) => {
      if (view.state === 'occupied' || view.state === 'out_of_order') {
        return
      }

      const selected = this.selectedIndices.has(view.index)
      const isSafe = safeSet.has(view.index)

      if (isSafe && selected) {
        view.shell.setFillStyle(SLOT_COLORS.safeReveal)
        view.glow.setFillStyle(0x48ffc9, 0.42)
        return
      }

      if (isSafe && !selected) {
        view.shell.setFillStyle(SLOT_COLORS.missedReveal)
        view.glow.setFillStyle(0x4fd4ff, 0.42)
        return
      }

      if (!isSafe && selected) {
        view.shell.setFillStyle(SLOT_COLORS.wrongReveal)
        view.glow.setFillStyle(0xff6e6e, 0.42)
        return
      }

      view.shell.setFillStyle(SLOT_COLORS.empty)
      view.glow.setFillStyle(0x60dbff, 0)
    })
  }

  private showRunEnd(won: boolean): void {
    this.isPlaying = false
    this.controlsLocked = true
    this.endedWithWin = won

    const reachedRound = Math.min(this.currentRound, GAME_CONSTANTS.totalRounds)
    this.stats.bestScore = Math.max(this.stats.bestScore, this.score)
    this.stats.highestRound = Math.max(this.stats.highestRound, reachedRound)
    this.saveStats()

    const panelWidth = Math.min(this.scale.width - 30, 780)
    const panelHeight = Math.min(this.scale.height - 30, 480)
    const panelX = this.scale.width * 0.5
    const panelY = this.scale.height * 0.5

    const bg = this.add
      .rectangle(panelX, panelY, panelWidth, panelHeight, 0x122f46, 0.95)
      .setStrokeStyle(6, 0xffffff)
      .setDepth(60)

    const title = this.add
      .text(panelX, panelY - panelHeight * 0.32, won ? 'RUN COMPLETE' : 'GAME OVER', {
        fontFamily: 'Bangers',
        fontSize: '76px',
        color: '#ffffff',
        stroke: '#58c8ff',
        strokeThickness: 7,
      })
      .setOrigin(0.5)
      .setDepth(61)

    const body = this.add
      .text(
        panelX,
        panelY - panelHeight * 0.02,
        [
          `Score: ${this.score}`,
          `Round reached: ${reachedRound}`,
          `Best score: ${this.stats.bestScore}`,
          `Best round: ${this.stats.highestRound}`,
          ...(this.isDev ? [`Audit entries: ${this.roundAuditLog.length}`] : []),
        ].join('\n'),
        {
          fontFamily: 'Nunito',
          fontSize: '32px',
          fontStyle: '800',
          color: '#d9f1ff',
          align: 'center',
          lineSpacing: 10,
        },
      )
      .setOrigin(0.5)
      .setDepth(61)

    const restart = this.createButton('PLAY AGAIN', 0xf27d36, () => {
      this.endOverlay?.destroy(true)
      this.endOverlay = null
      this.startRun()
    })
      .setPosition(panelX, panelY + panelHeight * 0.34)
      .setDepth(61)

    this.endOverlay?.destroy(true)
    this.endOverlay = this.add.container(0, 0, [bg, title, body, restart]).setDepth(60)

    if (won) {
      this.spawnFireworksShow()
    }

    this.refreshHudText()
  }

  private applySelectionStyle(index: number, selected: boolean): void {
    const view = this.slotViews.find((slot) => slot.index === index)
    if (!view || (view.state !== 'empty' && view.state !== 'urine_floor')) {
      return
    }

    if (selected) {
      view.shell.setFillStyle(SLOT_COLORS.selected)
      view.glow.setFillStyle(0x48ffc9, 0.3)
      return
    }

    view.shell.setFillStyle(SLOT_COLORS.empty)
    view.glow.setFillStyle(0x60dbff, 0)
  }

  private toggleMute(): void {
    const muted = this.sfx.toggleMute()
    this.updateButtonLabel(this.muteButton, muted ? 'SFX OFF' : 'SFX ON')
  }

  private createButton(label: string, color: number, callback: () => void): Phaser.GameObjects.Container {
    const shadow = this.add.rectangle(3, 4, 168, 56, 0x0f2a3b, 0.3).setDepth(1)
    const box = this.add.rectangle(0, 0, 168, 56, color).setStrokeStyle(3, 0xffffff).setInteractive({ useHandCursor: true }).setDepth(2)
    const text = this.add
      .text(0, 0, label, {
        fontFamily: 'Nunito',
        fontSize: '24px',
        fontStyle: '800',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setDepth(3)

    const button = this.add.container(0, 0, [shadow, box, text]).setDepth(30)
    box.on('pointerdown', callback)
    box.on('pointerover', () => button.setScale(1.03))
    box.on('pointerout', () => button.setScale(1))
    return button
  }

  private updateButtonLabel(button: Phaser.GameObjects.Container, label: string): void {
    const textObject = button.list.find((child) => child instanceof Phaser.GameObjects.Text)
    if (textObject instanceof Phaser.GameObjects.Text) {
      textObject.setText(label)
    }
  }

  private layoutButtons(): void {
    const y = this.scale.height - 58
    this.submitButton.setPosition(this.scale.width * 0.5, y)
    this.clearButton.setPosition(this.scale.width * 0.5 - 192, y)
    this.muteButton.setPosition(this.scale.width * 0.5 + 192, y)

    if (this.scale.width < 860) {
      const mobileY = this.scale.height - 60
      this.submitButton.setPosition(this.scale.width * 0.5, mobileY)
      this.clearButton.setPosition(this.scale.width * 0.24, mobileY)
      this.muteButton.setPosition(this.scale.width * 0.76, mobileY)
    }

    this.hintText.setPosition(this.scale.width * 0.5, this.scale.height - 128)

    const timerX = this.scale.width < 860 ? this.scale.width - 84 : this.scale.width - 106
    const timerY = this.scale.width < 860 ? 88 : 82
    const timerWidth = this.scale.width < 860 ? 150 : 176
    const timerHeight = this.scale.width < 860 ? 94 : 104

    this.timerCardBg.setPosition(timerX, timerY)
    this.timerCardBg.setSize(timerWidth, timerHeight)
    this.timerLabelText.setPosition(timerX, timerY - 23)
    this.timerValueText.setPosition(timerX, timerY + 11)
  }

  private handleResize(): void {
    this.drawBackgroundDecor()
    this.layoutButtons()

    if (this.levelIntroOverlay) {
      const level = getRoundPlan(this.currentRound).level
      this.levelIntroOverlay.destroy(true)
      this.levelIntroOverlay = null
      this.showLevelIntroOverlay(level)
    }

    if (this.startOverlay) {
      this.startOverlay.destroy(true)
      this.createStartOverlay()
    }

    if (this.endOverlay) {
      this.endOverlay.destroy(true)
      this.endOverlay = null
      this.showRunEnd(this.endedWithWin)
      return
    }

    if (this.currentLayout) {
      this.clearBoard()
      this.renderBoard(this.currentLayout)
      this.selectedIndices.forEach((index) => this.applySelectionStyle(index, true))
    }

    this.refreshHudText()
  }

  private refreshHudText(): void {
    const plan = getRoundPlan(this.currentRound)
    const roundText = isRunComplete(this.currentRound) ? GAME_CONSTANTS.totalRounds : this.currentRound

    this.statsText.setText([
      `Lives: ${this.lives}`,
      `Score: ${this.score}`,
      `Round: ${roundText}/${GAME_CONSTANTS.totalRounds}`,
      `Level: ${plan.level}/5`,
    ])

    this.timerValueText.setText(this.timerRemainingSec.toFixed(1))

    if (this.timerRemainingSec <= 5 && this.isPlaying && !this.controlsLocked) {
      this.timerValueText.setColor('#ff8f8f')
      const pulse = 1 + Math.sin(this.time.now * 0.018) * 0.08
      this.timerValueText.setScale(pulse)
    } else {
      this.timerValueText.setColor('#ffffff')
      this.timerValueText.setScale(1)
    }
  }

  private clearBoard(): void {
    this.slotViews = []
    this.boardObjects.forEach((object) => object.destroy())
    this.boardObjects = []
  }

  private drawBackgroundDecor(): void {
    this.decorObjects.forEach((obj) => obj.destroy())
    this.decorObjects = []

    const w = this.scale.width
    const h = this.scale.height

    const wall = this.add.rectangle(w * 0.5, h * 0.5, w, h, 0xe8f7ff)
    const topBand = this.add.rectangle(w * 0.5, 0, w, 150, 0xb9e4ff).setOrigin(0.5, 0)
    const floor = this.add.ellipse(w * 0.5, h * 0.87, w * 1.08, h * 0.55, 0xd6eefc)
    const blobLeft = this.add.ellipse(w * 0.16, h * 0.28, w * 0.3, h * 0.22, 0xffffff, 0.25)
    const blobRight = this.add.ellipse(w * 0.84, h * 0.33, w * 0.26, h * 0.2, 0xffffff, 0.22)
    const titleSize = Phaser.Math.Clamp(Math.floor(w * 0.06), 34, 58)
    const title = this.add
      .text(w * 0.5, 12, 'Ultimate Urinal Challenge', {
        fontFamily: 'Bangers',
        fontSize: `${titleSize}px`,
        color: '#13486a',
        stroke: '#ffffff',
        strokeThickness: 6,
      })
      .setOrigin(0.5, 0)

    wall.setDepth(1)
    floor.setDepth(2)
    topBand.setDepth(3)
    blobLeft.setDepth(4)
    blobRight.setDepth(4)
    title.setDepth(5)

    this.decorObjects.push(wall, floor, topBand, blobLeft, blobRight, title)
  }

  private pushAuditEntry(
    outcome: 'success' | 'wrong_submission' | 'missed_safe' | 'timeout',
    selectedSnapshot: number[],
  ): void {
    if (!this.isDev) {
      return
    }

    if (!this.currentLayout) {
      return
    }

    const dividerAfter = this.currentLayout.dividers
      .map((isDivider, index) => (isDivider ? index + 1 : -1))
      .filter((index) => index > 0)

    const entry: RoundAuditEntry = {
      runId: this.currentRunId,
      timestamp: new Date().toISOString(),
      round: this.currentRound,
      level: getRoundPlan(this.currentRound).level,
      outcome,
      livesAfter: this.lives,
      selected: selectedSnapshot.map((index) => index + 1),
      safe: this.currentLayout.safeIndices.map((index) => index + 1),
      states: [...this.currentLayout.states],
      dividerAfter,
      crowdScores: getCrowdScores(this.currentLayout.states, this.currentLayout.dividers),
      minCrowdScore: getMinimumCrowdScore(this.currentLayout.states, this.currentLayout.dividers),
      timeRemainingSec: Number(this.timerRemainingSec.toFixed(2)),
    }

    this.roundAuditLog.push(entry)
    if (this.roundAuditLog.length > 300) {
      this.roundAuditLog = this.roundAuditLog.slice(-300)
    }

    this.saveAuditLog()
    this.syncAuditLogToWindow()
  }

  private loadAuditLog(): void {
    if (!this.isDev) {
      this.roundAuditLog = []
      this.syncAuditLogToWindow()
      return
    }

    const raw = window.localStorage.getItem(UltimateUrinalScene.AUDIT_STORAGE_KEY)
    if (!raw) {
      this.syncAuditLogToWindow()
      return
    }

    try {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        this.roundAuditLog = parsed as RoundAuditEntry[]
      }
    } catch {
      this.roundAuditLog = []
    }

    this.syncAuditLogToWindow()
  }

  private saveAuditLog(): void {
    if (!this.isDev) {
      return
    }
    window.localStorage.setItem(UltimateUrinalScene.AUDIT_STORAGE_KEY, JSON.stringify(this.roundAuditLog))
  }

  private syncAuditLogToWindow(): void {
    const windowWithLog = window as Window & {
      ultimateUrinalAuditLog?: RoundAuditEntry[]
    }

    if (!this.isDev) {
      delete windowWithLog.ultimateUrinalAuditLog
      return
    }

    windowWithLog.ultimateUrinalAuditLog = this.roundAuditLog
  }

  private showLevelIntroOverlay(level: number): void {
    const panelWidth = Math.min(this.scale.width - 30, 820)
    const panelHeight = Math.min(this.scale.height - 40, 500)
    const panelX = this.scale.width * 0.5
    const panelY = this.scale.height * 0.5
    const briefing = this.getLevelBriefing(level)

    const backdrop = this.add.rectangle(panelX, panelY, panelWidth, panelHeight, 0x0d304a, 0.97).setStrokeStyle(6, 0xffffff)
    const heading = this.add
      .text(panelX, panelY - panelHeight * 0.34, briefing.title, {
        fontFamily: 'Bangers',
        fontSize: '68px',
        color: '#ffffff',
        stroke: '#5bcaff',
        strokeThickness: 6,
      })
      .setOrigin(0.5)

    const detail = this.add
      .text(panelX, panelY - panelHeight * 0.02, briefing.lines.join('\n'), {
        fontFamily: 'Nunito',
        fontSize: '24px',
        fontStyle: '800',
        color: '#d9f1ff',
        align: 'center',
        lineSpacing: 10,
        wordWrap: { width: panelWidth - 70 },
      })
      .setOrigin(0.5)

    const continueButton = this.createButton('START LEVEL', 0xf27d36, () => {
      this.levelIntroOverlay?.destroy(true)
      this.levelIntroOverlay = null
      this.controlsLocked = false
      this.startRound()
    })
      .setPosition(panelX, panelY + panelHeight * 0.36)

    this.levelIntroOverlay = this.add.container(0, 0, [backdrop, heading, detail, continueButton]).setDepth(75)
  }

  private getLevelBriefing(level: number): { title: string; lines: string[] } {
    if (level === 2) {
      return {
        title: 'LEVEL 2',
        lines: [
          'Things are getting busier now, and your window to decide is tighter.',
          'Find the spots that keep the most breathing room before you commit.',
        ],
      }
    }

    if (level === 3) {
      return {
        title: 'LEVEL 3',
        lines: [
          'Divider walls are showing up and changing the flow of the lineup.',
          'Use them to your advantage when deciding who is really right next to you.',
        ],
      }
    }

    if (level === 4) {
      return {
        title: 'LEVEL 4',
        lines: [
          'Some urinals are now marked out of order, and pressure keeps rising.',
          'Read the room fast and pick only the choices that are truly in play.',
        ],
      }
    }

    if (level === 5) {
      return {
        title: 'LEVEL 5',
        lines: [
          'Welcome to the final round. The stakes are higher and the time is shorter.',
          'Now you also have to watch out for urine on the floor.',
          'Make it to the end, empty your bladder, and become the ultimate winner.',
        ],
      }
    }

    return {
      title: `LEVEL ${level}`,
      lines: ['Difficulty increasing. Stay sharp.'],
    }
  }

  private spawnCelebrationBurst(x: number, y: number, pieces: number, mega: boolean): void {
    const colors = [0x4de3a3, 0x57c7ff, 0xffd45f, 0xff8f8f, 0xb691ff]
    const durationMin = mega ? 700 : 480
    const durationMax = mega ? 1200 : 800

    for (let i = 0; i < pieces; i += 1) {
      const radius = Phaser.Math.Between(4, mega ? 10 : 8)
      const color = colors[Phaser.Math.Between(0, colors.length - 1)]
      const piece = this.add.circle(x, y, radius, color, 1).setDepth(58)
      const angle = Phaser.Math.FloatBetween(-Math.PI, 0)
      const distance = Phaser.Math.Between(90, mega ? 360 : 220)
      const endX = x + Math.cos(angle) * distance + Phaser.Math.Between(-32, 32)
      const endY = y + Math.sin(angle) * distance + Phaser.Math.Between(-16, 16)

      this.tweens.add({
        targets: piece,
        x: endX,
        y: endY,
        alpha: { from: 1, to: 0 },
        scale: { from: 1, to: 0.4 },
        angle: Phaser.Math.Between(-160, 160),
        duration: Phaser.Math.Between(durationMin, durationMax),
        ease: 'Cubic.Out',
        onComplete: () => piece.destroy(),
      })
    }
  }

  private spawnFireworksShow(): void {
    for (let burst = 0; burst < 10; burst += 1) {
      this.time.delayedCall(burst * 180, () => {
        const x = Phaser.Math.Between(Math.floor(this.scale.width * 0.16), Math.floor(this.scale.width * 0.84))
        const y = Phaser.Math.Between(Math.floor(this.scale.height * 0.2), Math.floor(this.scale.height * 0.5))
        this.spawnCelebrationBurst(x, y, Phaser.Math.Between(22, 34), true)
      })
    }

    this.time.delayedCall(0, () => this.sfx.levelUp())
    this.time.delayedCall(240, () => this.sfx.levelUp())
    this.time.delayedCall(480, () => this.sfx.success())
    this.time.delayedCall(720, () => this.sfx.success())
  }

  private getRoundHint(): string {
    if (this.currentRound <= 3) {
      return 'Rule: pick all spots with the lowest adjacent-person count.'
    }

    if (this.currentRound <= 10) {
      return '0-adjacent beats 1-adjacent. All tied lowest options are correct.'
    }

    if (this.currentRound === 21) {
      return 'New mechanic: divider walls block adjacency.'
    }

    if (this.currentRound === 31) {
      return 'New mechanic: out-of-order appears and is not selectable.'
    }

    if (this.currentRound === 41) {
      return 'New mechanic: urine floor can be tapped but is always wrong.'
    }

    if (this.currentRound > 40) {
      return 'Final stretch. Speed and accuracy both matter.'
    }

    return 'Scan left and right quickly. Use CLEAR if you panic-tapped.'
  }

  private randomBetween = (min: number, max: number): number => {
    if (max < min) {
      return min
    }
    return Phaser.Math.Between(min, max)
  }

  private loadStats(): void {
    const raw = window.localStorage.getItem(GAME_CONSTANTS.storageKey)
    if (!raw) {
      return
    }

    try {
      const parsed = JSON.parse(raw) as Partial<StoredStats>
      this.stats.bestScore = Number.isFinite(parsed.bestScore) ? Math.max(0, parsed.bestScore ?? 0) : 0
      this.stats.highestRound = Number.isFinite(parsed.highestRound) ? Math.max(1, parsed.highestRound ?? 1) : 1
    } catch {
      this.stats = {
        bestScore: 0,
        highestRound: 1,
      }
    }
  }

  private saveStats(): void {
    window.localStorage.setItem(GAME_CONSTANTS.storageKey, JSON.stringify(this.stats))
  }
}

import { ref, computed } from 'vue'
import type { AttributeDef, Entity } from '@/engine/types'
import { compareEntity, type CellResult } from '@/engine/compare'

export interface GuessRow {
  entity: Entity
  cells: CellResult[]
}

export type GameStatus = 'playing' | 'won' | 'lost'

export interface GuessGameOptions {
  target: Entity
  answerId: string
  attributes: AttributeDef[]
  maxAttempts?: number | null | (() => number | null)
}

export function useGuessGame(opts: GuessGameOptions) {
  const guesses = ref<GuessRow[]>([])
  const status = ref<GameStatus>('playing')

  const maxAttempts = (): number | null =>
    typeof opts.maxAttempts === 'function' ? opts.maxAttempts() : (opts.maxAttempts ?? null)

  const attemptsUsed = computed(() => guesses.value.length)
  const remaining = computed(() => {
    const max = maxAttempts()
    return max == null ? null : Math.max(0, max - guesses.value.length)
  })
  const isOver = computed(() => status.value !== 'playing')
  const guessedIds = computed(() => guesses.value.map((guess) => guess.entity.id))

  function submit(entity: Entity): boolean {
    if (status.value !== 'playing') return false
    if (guessedIds.value.includes(entity.id)) return false // ignore repeat guesses
    const cells = opts.attributes.length ? compareEntity(entity, opts.target, opts.attributes) : []
    guesses.value.push({ entity, cells })
    const max = maxAttempts()
    if (entity.id === opts.answerId) status.value = 'won'
    else if (max != null && guesses.value.length >= max) status.value = 'lost'
    return true
  }

  function replay(entities: Entity[]): void {
    for (const entity of entities) submit(entity)
  }

  return { guesses, status, attemptsUsed, remaining, isOver, guessedIds, submit, replay }
}
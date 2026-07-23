import type { AttributeDef, Entity } from './types'
import { getAttr } from './types'

export type MatchState = 'match' | 'mismatch' | 'unknown' | 'higher' | 'lower'

export interface CellResult {
  key: string
  value: unknown
  state: MatchState
  direction?: 'up' | 'down'
}

export function compareEntity(guess: Entity, target: Entity, attrs: AttributeDef[]): CellResult[] {
  return attrs.map((attr) => {
    const guessValue = getAttr(guess, attr.key)
    const targetValue = getAttr(target, attr.key)

    if (guessValue == null || targetValue == null) {
      return { key: attr.key, value: guessValue ?? null, state: 'unknown' }
    }
    if (guessValue === targetValue) {
      return { key: attr.key, value: guessValue, state: 'match' }
    }
    if (attr.kind === 'numeric' && attr.directional) {
      const targetHigher = Number(targetValue) > Number(guessValue)
      return {
        key: attr.key,
        value: guessValue,
        state: targetHigher ? 'higher' : 'lower',
        direction: targetHigher ? 'up' : 'down',
      }
    }
    return { key: attr.key, value: guessValue, state: 'mismatch' }
  })
}

export function isWin(guessId: string, answerId: string): boolean {
  return guessId === answerId
}
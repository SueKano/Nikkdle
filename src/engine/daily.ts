import type { Entity } from './types'

export const DAILY_EPOCH = Date.UTC(2026, 5, 30)

export function utcDayNumber(now: number = Date.now()): number {
  return Math.floor((now - DAILY_EPOCH) / 86_400_000)
}

export const MODE_SALT: Record<string, number> = { a: 0, b: 89 }

export function dailyPick(pool: Entity[], dayNumber: number, salt = 0): Entity | undefined {
  const poolSize = pool.length
  if (poolSize === 0) return undefined
  let idx = dayNumber + salt
  if (idx < 0 || idx >= poolSize) idx = ((idx % poolSize) + poolSize) % poolSize
  return pool[idx]
}

export function msUntilNextUtcDay(now: number = Date.now()): number {
  return (utcDayNumber(now) + 1) * 86_400_000 + DAILY_EPOCH - now
}
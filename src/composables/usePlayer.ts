import { useStorage } from './useStorage'

export interface DailyRecord {
  day: number
  status: 'won' | 'lost'
  attempts: number
  guessIds: string[]
  answerId: string
}

export interface ModeProgress {
  streak: number
  maxStreak: number
  played: number
  wins: number
  last: DailyRecord | null
}

export type DailyModeKey = 'a' | 'b'

interface PlayerState {
  a: ModeProgress
  b: ModeProgress
}

const fresh = (): ModeProgress => ({ streak: 0, maxStreak: 0, played: 0, wins: 0, last: null })

const state = useStorage<PlayerState>('nikkdle.player', { a: fresh(), b: fresh() })

export function usePlayer() {
  const mode = (key: DailyModeKey): ModeProgress => state.value[key]

  function hasPlayedToday(key: DailyModeKey, day: number): boolean {
    return mode(key).last?.day === day
  }

  function todayRecord(key: DailyModeKey, day: number): DailyRecord | null {
    const last = mode(key).last
    return last && last.day === day ? last : null
  }

  function recordResult(
    key: DailyModeKey,
    day: number,
    status: 'won' | 'lost',
    attempts: number,
    guessIds: string[],
    answerId: string,
  ): void {
    const progress = mode(key)
    if (progress.last?.day === day) return

    const continued = progress.last?.day === day - 1 && progress.last.status === 'won'
    const streak = status === 'won' ? (continued ? progress.streak + 1 : 1) : 0

    state.value = {
      ...state.value,
      [key]: {
        streak,
        maxStreak: Math.max(progress.maxStreak, streak),
        played: progress.played + 1,
        wins: progress.wins + (status === 'won' ? 1 : 0),
        last: { day, status, attempts, guessIds, answerId },
      },
    }
  }

  return { mode, hasPlayedToday, todayRecord, recordResult }
}
import type { MatchState, CellResult } from './compare'

const EMOJI: Record<MatchState, string> = {
  match: '🟩',
  mismatch: '🟥',
  unknown: '⬜',
  higher: '🟨',
  lower: '🟨',
}

export function cellsToRow(cells: CellResult[]): string {
  return cells.map((cell) => EMOJI[cell.state]).join('')
}

export function outcomesToRow(outcomes: boolean[]): string {
  return outcomes.map((ok) => (ok ? EMOJI.match : EMOJI.mismatch)).join('')
}

export interface ShareInput {
  header: string
  grid: string
  url: string
}

export function buildShareText({ header, grid, url }: ShareInput): string {
  return `${header}\n${grid}\n${url}`
}

export function twitterIntentUrl(text: string): string {
  return `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`
}
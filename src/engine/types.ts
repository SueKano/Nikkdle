export type AttrKind = 'categorical' | 'numeric'

export interface AttributeDef {
  key: string
  kind: AttrKind
  hint: number
  directional?: boolean
  freeText?: boolean
  manual?: boolean
}

export type LocalizedName = { en: string } & Record<string, string | null>

export interface Entity {
  id: string
  type: 'character' | 'skin'
  baseId?: string
  name: LocalizedName
  variant?: string
  series?: string | null
  image: string | null
  [key: string]: unknown
}

export interface Universe {
  schemaVersion: number
  game: { id: string; title: string; universe: string }
  imageBaseUrl: string
  copyright: Record<string, string>
  attributes: AttributeDef[]
  bonusHint: { key: string }
  values: Record<string, string[]>
  characters: Entity[]
}

export function getAttr(entity: Entity, key: string): unknown {
  return entity[key]
}
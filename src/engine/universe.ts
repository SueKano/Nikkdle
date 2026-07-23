import type { Universe, AttributeDef, Entity } from './types'
import { getAttr } from './types'

export function playableCharacters(universe: Universe): Entity[] {
  return universe.characters.filter((entity) => entity.type === 'character')
}

export function visualPool(universe: Universe): Entity[] {
  return universe.characters
}

export function activeAttributes(universe: Universe): AttributeDef[] {
  const chars = playableCharacters(universe)
  return universe.attributes.filter((attribute) => chars.some((character) => getAttr(character, attribute.key) != null))
}

export function hintOrder(universe: Universe): AttributeDef[] {
  return [...activeAttributes(universe)].sort((left, right) => left.hint - right.hint)
}

export function bonusHintActive(universe: Universe): boolean {
  const key = universe.bonusHint?.key
  if (!key) return false
  return playableCharacters(universe).some((character) => getAttr(character, key) != null)
}

export function entityById(universe: Universe, id: string): Entity | undefined {
  return universe.characters.find((entity) => entity.id === id)
}

export function imageUrl(universe: Universe, entity: Entity): string {
  if (!entity.image) return ''
  return /^https?:\/\//.test(entity.image) ? entity.image : universe.imageBaseUrl + entity.image
}
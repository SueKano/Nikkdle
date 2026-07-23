import { ref, computed, type Ref } from 'vue'

export interface Suggestion<T> {
  item: T
  label: string
}

export function useAutocomplete<T>(items: Ref<T[]>, getLabel: (item: T) => string, limit = 8) {
  const query = ref('')

  const suggestions = computed<Suggestion<T>[]>(() => {
    const search = query.value.trim().toLowerCase()
    if (!search) return []
    const scored: Array<{ item: T; label: string; idx: number }> = []
    for (const item of items.value) {
      const label = getLabel(item)
      const idx = label.toLowerCase().indexOf(search)
      if (idx >= 0) scored.push({ item, label, idx })
    }
    scored.sort((left, right) => left.idx - right.idx || left.label.localeCompare(right.label))
    return scored.slice(0, limit).map(({ item, label }) => ({ item, label }))
  })

  return { query, suggestions }
}
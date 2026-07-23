import { ref, shallowRef } from 'vue'
import type { Universe } from '@/engine/types'


const UNIVERSE_ID = (import.meta.env.VITE_UNIVERSE as string | undefined) ?? 'nikke'

const universe = shallowRef<Universe | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)
let promise: Promise<Universe | null> | null = null

export function useUniverse() {
  if (!promise) {
    loading.value = true
    promise = fetch(`${import.meta.env.BASE_URL}universes/${UNIVERSE_ID}.json`)
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to load universe (HTTP ${res.status})`)
        return res.json() as Promise<Universe>
      })
      .then((data) => {
        universe.value = data
        return data
      })
      .catch((err) => {
        error.value = err instanceof Error ? err.message : String(err)
        return null
      })
      .finally(() => {
        loading.value = false
      })
  }
  return { universe, loading, error, ready: promise }
}
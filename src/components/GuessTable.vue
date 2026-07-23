<script setup lang="ts">
import { computed } from 'vue'
import type { AttributeDef, Universe } from '@/engine/types'
import type { GuessRow } from '@/composables/useGuessGame'
import type { MatchState } from '@/engine/compare'
import { imageUrl } from '@/engine/universe'
import { useI18n } from '@/composables/useI18n'

const props = defineProps<{
  guesses: GuessRow[]
  attributes: AttributeDef[]
  universe: Universe
}>()

const { t, attrLabel, valueLabel, locale } = useI18n()

const cols = computed(() => `120px repeat(${props.attributes.length}, minmax(76px, 1fr))`)
const rows = computed(() => [...props.guesses].reverse())

const stateClass: Record<MatchState, string> = {
  match: 'match',
  mismatch: 'miss',
  unknown: 'unknown',
  higher: 'close',
  lower: 'close',
}
</script>

<template>
  <div v-if="guesses.length" class="guess-table">
    <div class="guess-grid" :style="{ '--cols': cols }">
      <div class="cell head">&nbsp;</div>
      <div v-for="attribute in attributes" :key="'h-' + attribute.key" class="cell head">{{ attrLabel(attribute.key) }}</div>

      <template v-for="row in rows" :key="row.entity.id">
        <div class="cell name">
          <img :src="imageUrl(universe, row.entity)" :alt="row.entity.name.en" loading="lazy" />
          <span>{{ row.entity.name[locale] || row.entity.name.en }}</span>
        </div>
        <div v-for="cell in row.cells" :key="row.entity.id + ':' + cell.key" class="cell flip" :class="stateClass[cell.state]">
          <span>{{ valueLabel(cell.key, cell.value) }}</span>
        </div>
      </template>
    </div>
  </div>
</template>
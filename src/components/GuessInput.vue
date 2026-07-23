<script setup lang="ts">
import { ref, toRef, computed } from 'vue'
import type { Entity, Universe } from '@/engine/types'
import { imageUrl } from '@/engine/universe'
import { useAutocomplete } from '@/composables/useAutocomplete'
import { useI18n } from '@/composables/useI18n'

const props = defineProps<{
  pool: Entity[]
  universe: Universe
  disabled?: boolean
  usedIds?: string[]
}>()
const emit = defineEmits<{ guess: [entity: Entity] }>()
const { t, locale } = useI18n()
const label = (entity: Entity) => {
  const name = entity.name[locale.value] || entity.name.en
  return entity.type === 'skin' && entity.variant ? `${name} · ${entity.variant}` : name
}

const poolRef = toRef(props, 'pool')
const { query, suggestions } = useAutocomplete(poolRef, label, 8)

const open = ref(false)
const active = ref(0)
const used = computed(() => new Set(props.usedIds ?? []))

function choose(entity: Entity) {
  if (props.disabled || used.value.has(entity.id)) return
  emit('guess', entity)
  query.value = ''
  open.value = false
  active.value = 0
}

function onInput() {
  open.value = true
  active.value = 0
}

function onEnter() {
  const list = suggestions.value
  if (!list.length) return
  const pick = list[Math.min(active.value, list.length - 1)]
  if (pick) choose(pick.item)
}

function move(delta: number) {
  if (!open.value) return
  const number = suggestions.value.length
  if (number === 0) return
  active.value = (active.value + delta + number) % number
}
</script>

<template>
  <div class="guess-input">
    <input v-model="query" type="text" :placeholder="t('common.placeholder')" :disabled="disabled" autocomplete="off" autocapitalize="off"
           spellcheck="false" :aria-label="t('common.placeholder')" @input="onInput" @focus="open = true" @keydown.down.prevent="move(1)"
           @keydown.up.prevent="move(-1)" @keydown.enter.prevent="onEnter" @keydown.esc="open = false" @blur="open = false"/>
    <button class="submit" :disabled="disabled || !suggestions.length" @mousedown.prevent="onEnter">
      {{ t('common.guess') }}
    </button>

    <ul v-if="open && suggestions.length && !disabled" class="suggestions">
      <li v-for="(suggestion, index) in suggestions" :key="suggestion.item.id" :class="{ active: index === active }" :style="used.has(suggestion.item.id) ? 'opacity:.4' : ''"
          @mousedown.prevent="choose(suggestion.item)" @mouseenter="active = index">
        <img :src="imageUrl(universe, suggestion.item)" :alt="suggestion.label" loading="lazy" />
        <span>{{ suggestion.label }}</span>
      </li>
    </ul>
  </div>
</template>
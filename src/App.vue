<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted } from 'vue'
import { useUniverse } from '@/composables/useUniverse'
import { useI18n } from '@/composables/useI18n'
import { useStorage } from '@/composables/useStorage'
import { utcDayNumber } from '@/engine/daily'
import LanguageSelector from '@/components/LanguageSelector.vue'
import ModeA from '@/modes/ModeA.vue'
import ModeB from '@/modes/ModeB.vue'
import ModeC from '@/modes/ModeC.vue'

const { universe, loading, error } = useUniverse()
const { t, locale } = useI18n()

type ModeKey = 'a' | 'b' | 'c'
const MODES = ['a', 'b', 'c'] as const
const COMPONENTS = { a: ModeA, b: ModeB, c: ModeC }

const mode = useStorage<ModeKey>('nikkdle.mode', 'a')
// Deep-link / share a specific mode via ?m=a|b|c.
const urlMode = new URLSearchParams(location.search).get('m')
if (urlMode === 'a' || urlMode === 'b' || urlMode === 'c') mode.value = urlMode
const current = computed(() => COMPONENTS[mode.value])
const disclaimer = computed(() => universe.value?.copyright[locale.value] ?? t('footer.disclaimer'))

// Track the UTC day so daily modes remount (fresh target + lock check) at rollover,
// even on a tab left open across midnight.
const today = ref(utcDayNumber())
let dayTimer: ReturnType<typeof setInterval>
onMounted(() => { dayTimer = setInterval(() => { today.value = utcDayNumber() }, 60_000) })
onUnmounted(() => clearInterval(dayTimer))
</script>

<template>
  <div class="app">
    <LanguageSelector />

    <header class="masthead">
      <h1 class="logo">{{ universe?.game.title ?? t('app.title') }}</h1>
      <p class="tagline">{{ t('app.tagline') }}</p>
    </header>

    <div v-if="loading" class="spinner" aria-busy="true"></div>
    <p v-else-if="error || !universe" class="center muted">{{ t('common.loadError') }}</p>

    <template v-else>
      <nav class="tabs">
        <button
          v-for="modeKey in MODES"
          :key="modeKey"
          class="tab"
          :class="{ active: mode === modeKey }"
          :aria-current="mode === modeKey ? 'page' : undefined"
          @click="mode = modeKey"
        >
          {{ t(`modes.${modeKey}.name`) }}
        </button>
      </nav>

      <component :is="current" :universe="universe" :key="mode + ':' + today" />
    </template>

    <footer class="footer">{{ disclaimer }}</footer>
  </div>
</template>
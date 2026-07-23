<script setup lang="ts">
import { computed } from 'vue'
import type { ModeProgress } from '@/composables/usePlayer'
import { useI18n } from '@/composables/useI18n'

const props = defineProps<{ progress: ModeProgress }>()
const { t } = useI18n()

const winRate = computed(() =>
  props.progress.played ? Math.round((props.progress.wins / props.progress.played) * 100) : 0,
)
</script>

<template>
  <div class="stats">
    <div class="stat">
      <span class="num">{{ progress.streak }}</span>
      <span class="lbl">{{ t('common.streak') }}</span>
    </div>
    <div class="stat">
      <span class="num">{{ progress.maxStreak }}</span>
      <span class="lbl">{{ t('common.best') }}</span>
    </div>
    <div class="stat">
      <span class="num">{{ progress.played }}</span>
      <span class="lbl">{{ t('common.played') }}</span>
    </div>
    <div class="stat">
      <span class="num">{{ winRate }}%</span>
      <span class="lbl">{{ t('common.winRate') }}</span>
    </div>
  </div>
</template>
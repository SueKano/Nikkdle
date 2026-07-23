<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { msUntilNextUtcDay } from '@/engine/daily'
import { useI18n } from '@/composables/useI18n'

const { t } = useI18n()
const text = ref('')
let timer: ReturnType<typeof setInterval>

const pad = (value: number) => String(value).padStart(2, '0')
function format(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000))
  return `${pad(Math.floor(seconds / 3600))}:${pad(Math.floor((seconds % 3600) / 60))}:${pad(seconds % 60)}`
}
function tick() {
  text.value = format(msUntilNextUtcDay())
}

onMounted(() => {
  tick()
  timer = setInterval(tick, 1000)
})
onUnmounted(() => clearInterval(timer))
</script>

<template>
  <p class="next-timer">{{ t('common.nextIn', { time: text }) }}</p>
</template>
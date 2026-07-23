<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from '@/composables/useI18n'

defineProps<{
  won: boolean
  name: string
  image: string
  message?: string
}>()
const { t } = useI18n()
const closed = ref(false)
</script>

<template>
  <div v-if="!closed" class="result-overlay">
    <div class="result-backdrop" @click="closed = true" />
    <div class="banner" role="status" aria-live="polite">
      <button class="result-close" type="button" :aria-label="t('common.close')" @click="closed = true">✕</button>
      <p class="verdict" :class="won ? 'win' : 'lose'" style="font-weight: 800; font-size: 1.1rem">
        {{ won ? t('result.won') : t('result.lost') }}
      </p>
      <div class="answer">
        <img v-if="image" :src="image" :alt="name" />
        <h2>{{ name }}</h2>
      </div>
      <p v-if="message" class="msg">{{ message }}</p>
      <slot />
    </div>
  </div>
</template>
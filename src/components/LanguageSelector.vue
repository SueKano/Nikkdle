<script setup lang="ts">
import { useI18n } from '@/composables/useI18n'

const { t, locale, setLocale, supported } = useI18n()
</script>

<template>
  <div class="lang segmented" role="group" :aria-label="t('common.language')">
    <button v-for="lang in supported" :key="lang" :class="{ on: locale === lang }" :aria-pressed="locale === lang" @click="setLocale(lang)">
      {{ lang.toUpperCase() }}
    </button>
  </div>
</template>
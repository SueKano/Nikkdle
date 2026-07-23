<script setup lang="ts">
import { ref } from 'vue'
import { twitterIntentUrl } from '@/engine/share'
import { useI18n } from '@/composables/useI18n'

const props = defineProps<{ text: string }>()
const { t } = useI18n()
const copied = ref(false)

function tweet() {
  window.open(twitterIntentUrl(props.text), '_blank', 'noopener')
}
async function copy() {
  try {
    await navigator.clipboard.writeText(props.text)
    copied.value = true
    setTimeout(() => (copied.value = false), 1500)
  } catch {
  }
}
</script>

<template>
  <div class="btn-row">
    <button class="btn primary" @click="tweet"><span aria-hidden="true">𝕏&nbsp;&nbsp;</span>{{ t('share.button') }}</button>
    <button class="btn" @click="copy">{{ copied ? t('common.copied') : t('common.copy') }}</button>
  </div>
</template>
<script setup lang="ts">
import { ref } from 'vue'
import type { Universe } from '@/engine/types'
import ModeCRound from './ModeCRound.vue'

defineProps<{ universe: Universe }>()
// Bumping the key remounts the round component, picking a fresh random target
// and resetting all per-round state — mode C is unlimited free play.
const round = ref(0)
</script>

<template>
  <ModeCRound :key="round" :universe="universe" @next="round++" />
</template>
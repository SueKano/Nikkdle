<script setup lang="ts">
defineProps<{ src: string, alt: string, blur: number }>()
</script>

<template>
  <div class="blur-frame">
    <img :src="src" :alt="alt" :style="{ filter: `blur(${blur}px)` }" />
  </div>
</template>
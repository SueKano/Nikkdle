<script setup lang="ts">
import { computed } from 'vue'
import type { Universe } from '@/engine/types'
import { visualPool, imageUrl } from '@/engine/universe'
import { outcomesToRow, buildShareText } from '@/engine/share'
import { useGuessGame } from '@/composables/useGuessGame'
import { useI18n } from '@/composables/useI18n'
import GuessInput from '@/components/GuessInput.vue'
import BlurImage from '@/components/BlurImage.vue'
import ResultBanner from '@/components/ResultBanner.vue'
import ShareButton from '@/components/ShareButton.vue'

const props = defineProps<{ universe: Universe }>()
const emit = defineEmits<{ next: [] }>()
const { t, locale } = useI18n()

const STEPS = 6
const MAX_BLUR = 26

const visual = visualPool(props.universe)
const guessPool = computed(() => visual)
const target = visual[Math.floor(Math.random() * visual.length)]!

const game = useGuessGame({
  target,
  answerId: target.id,
  attributes: [],
  maxAttempts: STEPS,
})

const blur = computed(() =>
  game.isOver.value ? 0 : Math.max(0, MAX_BLUR * (1 - game.attemptsUsed.value / STEPS)),
)

const targetName = computed(() => target.name[locale.value] || target.name.en)
const shareText = computed(() =>
  buildShareText({
    header: t('share.header', {
      game: props.universe.game.title,
      mode: t('modes.c.name'),
      score: game.status.value === 'won' ? `${game.attemptsUsed.value}/${STEPS}` : `X/${STEPS}`,
    }),
    grid: outcomesToRow(game.guesses.value.map((guess) => guess.entity.id === target.id)),
    url: location.origin + location.pathname + '?m=c',
  }),
)
</script>

<template>
  <section>
    <p class="mode-intro">{{ t('c.howto') }}</p>

    <div class="blur-stage">
      <BlurImage
        :src="imageUrl(universe, target)"
        :alt="game.isOver.value ? targetName : t('modes.c.name')"
        :blur="blur"
      />
      <div class="muted" style="font-size: 0.85rem">{{ game.attemptsUsed.value }} / {{ STEPS }}</div>
    </div>

    <GuessInput
      v-if="!game.isOver.value"
      :pool="guessPool"
      :universe="universe"
      :used-ids="game.guessedIds.value"
      @guess="game.submit"
    />

    <template v-if="game.isOver.value">
      <ResultBanner
        :won="game.status.value === 'won'"
        :name="targetName"
        :image="imageUrl(universe, target)"
        :message="game.status.value === 'won' ? t('result.wonIn', { n: game.attemptsUsed.value }) : t('result.defeatFree', { name: targetName })"
      >
        <p v-if="target.type === 'skin'" class="muted" style="margin: 4px 0 0">
          {{ t('c.skinOf', { variant: target.variant ?? '' }) }}
        </p>
        <ShareButton :text="shareText" />
        <div class="btn-row">
          <button class="btn primary" @click="emit('next')">{{ t('c.newRound') }}</button>
        </div>
      </ResultBanner>
    </template>
  </section>
</template>
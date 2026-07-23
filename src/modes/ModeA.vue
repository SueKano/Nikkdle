<script setup lang="ts">
import { computed, ref, watch, onMounted } from 'vue'
import type { Universe } from '@/engine/types'
import { getAttr } from '@/engine/types'
import { playableCharacters, activeAttributes, imageUrl, entityById, bonusHintActive } from '@/engine/universe'
import { utcDayNumber, dailyPick, MODE_SALT } from '@/engine/daily'
import { cellsToRow, buildShareText } from '@/engine/share'
import { useGuessGame } from '@/composables/useGuessGame'
import { usePlayer } from '@/composables/usePlayer'
import { useI18n } from '@/composables/useI18n'
import { useStorage } from '@/composables/useStorage'
import GuessInput from '@/components/GuessInput.vue'
import GuessTable from '@/components/GuessTable.vue'
import ResultBanner from '@/components/ResultBanner.vue'
import ShareButton from '@/components/ShareButton.vue'
import StatsBar from '@/components/StatsBar.vue'
import NextTimer from '@/components/NextTimer.vue'

const props = defineProps<{ universe: Universe }>()
const { t, locale, attrLabel, valueLabel } = useI18n()
const player = usePlayer()

const pool = computed(() => playableCharacters(props.universe))
const attributes = computed(() => activeAttributes(props.universe))
const day = utcDayNumber()
const savedRec = player.todayRecord('a', day)
const target =
  (savedRec?.answerId ? entityById(props.universe, savedRec.answerId) : undefined) ??
  dailyPick(pool.value, day, MODE_SALT.a)!

type Difficulty = 'normal' | 'hard'
const difficulty = useStorage<Difficulty>('nikkdle.a.difficulty', 'normal')
const limit = computed<number | null>(() => (difficulty.value === 'hard' ? 7 : null))
const bonusThreshold = computed(() => (difficulty.value === 'hard' ? 5 : 10))

const game = useGuessGame({
  target,
  answerId: target.id,
  attributes: attributes.value,
  maxAttempts: () => limit.value,
})

const locked = computed(() => game.attemptsUsed.value > 0)

const notice = ref('')
function pick(d: Difficulty) {
  if (d === difficulty.value) return
  if (locked.value) {
    const current = t(`a.${difficulty.value}`)
    notice.value = game.isOver.value
      ? t('a.lockedDone', { mode: current })
      : t('a.lockedStarted', { mode: current })
    return
  }
  difficulty.value = d
  notice.value = ''
}

const bonusKey = props.universe.bonusHint?.key
const bonusLabel = computed(() => (bonusKey ? attrLabel(bonusKey) : ''))
const bonusValue = computed(() => {
  const value = bonusKey ? getAttr(target, bonusKey) : null
  return value != null ? valueLabel(bonusKey!, value) : t('common.unknown')
})
const showBonus = computed(
  () => bonusHintActive(props.universe) && game.attemptsUsed.value >= bonusThreshold.value - 1,
)

onMounted(() => {
  if (savedRec) {
    game.replay(savedRec.guessIds.map((id) => entityById(props.universe, id)!).filter(Boolean))
    game.status.value = savedRec.status
  }
})

watch(game.isOver, (over) => {
  if (over) {
    player.recordResult('a', day, game.status.value === 'won' ? 'won' : 'lost', game.attemptsUsed.value, game.guessedIds.value, target.id)
  }
})

const score = computed(() => {
  const attempts = game.attemptsUsed.value
  if (limit.value) return game.status.value === 'won' ? `${attempts}/${limit.value}` : `X/${limit.value}`
  return `${attempts}`
})
const shareText = computed(() =>
  buildShareText({
    header: t('share.header', { game: props.universe.game.title, mode: t('modes.a.name'), score: score.value }),
    grid: game.guesses.value.map((guess) => cellsToRow(guess.cells)).join('\n'),
    url: location.origin + location.pathname,
  }),
)

const answerMsg = computed(() =>
  game.status.value === 'won'
    ? t('result.wonIn', { n: game.attemptsUsed.value })
    : t('result.defeat', { name: target.name[locale.value] || target.name.en }),
)
</script>

<template>
  <section>
    <p class="mode-intro">{{ t('a.howto') }}</p>

    <div class="center" style="margin-bottom: 14px">
      <div class="segmented" role="group" :aria-label="t('a.difficulty')">
        <button :class="{ on: difficulty === 'normal', locked: locked && difficulty !== 'normal' }" :aria-pressed="difficulty === 'normal'" @click="pick('normal')">
          {{ t('a.normal') }}
        </button>
        <button :class="{ on: difficulty === 'hard', locked: locked && difficulty !== 'hard' }" :aria-pressed="difficulty === 'hard'" @click="pick('hard')">
          {{ t('a.hard') }}
        </button>
      </div>
      <p class="muted" style="font-size: 0.82rem; margin: 6px 0 0">
        {{ difficulty === 'hard' ? t('a.hardHelp') : t('a.normalHelp') }}
        <template v-if="!game.isOver.value && game.attemptsUsed.value">
          · {{ limit ? `${game.attemptsUsed.value}/${limit}` : game.attemptsUsed.value }}
        </template>
      </p>
      <p v-if="notice" class="difficulty-notice" role="status">{{ notice }}</p>
    </div>

    <GuessInput v-if="!game.isOver.value" :pool="pool" :universe="universe" :used-ids="game.guessedIds.value" @guess="game.submit"/>

    <div v-if="showBonus" class="card" style="max-width: 460px; margin: 14px auto 0; text-align: center">
      <strong style="color: var(--accent)">{{ t('a.bonusHint') }}</strong>
      — {{ bonusLabel }}: {{ bonusValue }}
    </div>

    <GuessTable :guesses="game.guesses.value" :attributes="attributes" :universe="universe" />

    <template v-if="game.isOver.value">
      <ResultBanner :won="game.status.value === 'won'" :name="target.name[locale] || target.name.en" :image="imageUrl(universe, target)" :message="answerMsg">
        <ShareButton :text="shareText" />
      </ResultBanner>
      <StatsBar :progress="player.mode('a')" />
      <NextTimer />
    </template>
  </section>
</template>

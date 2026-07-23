<script setup lang="ts">
import { computed, watch, onMounted } from 'vue'
import type { Universe } from '@/engine/types'
import { getAttr } from '@/engine/types'
import { playableCharacters, hintOrder, imageUrl, entityById } from '@/engine/universe'
import { utcDayNumber, dailyPick, MODE_SALT } from '@/engine/daily'
import { outcomesToRow, buildShareText } from '@/engine/share'
import { useGuessGame } from '@/composables/useGuessGame'
import { usePlayer } from '@/composables/usePlayer'
import { useI18n } from '@/composables/useI18n'
import GuessInput from '@/components/GuessInput.vue'
import ResultBanner from '@/components/ResultBanner.vue'
import ShareButton from '@/components/ShareButton.vue'
import StatsBar from '@/components/StatsBar.vue'
import NextTimer from '@/components/NextTimer.vue'

const props = defineProps<{ universe: Universe }>()
const { t, attrLabel, valueLabel, locale } = useI18n()
const player = usePlayer()

const pool = computed(() => playableCharacters(props.universe))
const hints = computed(() => hintOrder(props.universe))
const total = computed(() => hints.value.length)
const day = utcDayNumber()
const savedRec = player.todayRecord('b', day)
const target = (savedRec?.answerId ? entityById(props.universe, savedRec.answerId) : undefined) ?? dailyPick(pool.value, day, MODE_SALT.b)!

const game = useGuessGame({
  target,
  answerId: target.id,
  attributes: [],
  maxAttempts: () => total.value,
})

const wrong = computed(() =>
  game.status.value === 'won' ? game.attemptsUsed.value - 1 : game.attemptsUsed.value,
)
const revealed = computed(() => hints.value.slice(0, Math.min(total.value, wrong.value + 1)))

onMounted(() => {
  if (savedRec) {
    game.replay(savedRec.guessIds.map((id) => entityById(props.universe, id)!).filter(Boolean))
    game.status.value = savedRec.status
  }
})

watch(game.isOver, (over) => {
  if (over) {
    player.recordResult('b', day, game.status.value === 'won' ? 'won' : 'lost', game.attemptsUsed.value, game.guessedIds.value, target.id)
  }
})

const score = computed(() =>
  game.status.value === 'won' ? `${game.attemptsUsed.value}/${total.value}` : `X/${total.value}`,
)
const shareText = computed(() =>
  buildShareText({
    header: t('share.header', { game: props.universe.game.title, mode: t('modes.b.name'), score: score.value }),
    grid: outcomesToRow(game.guesses.value.map((guess) => guess.entity.id === target.id)),
    url: location.origin + location.pathname + '?m=b',
  }),
)
const answerMsg = computed(() =>
  game.status.value === 'won' ? t('result.wonIn', { n: game.attemptsUsed.value }) : t('result.defeat', { name: target.name[locale.value] || target.name.en }),
)
</script>

<template>
  <section>
    <p class="mode-intro">{{ t('b.howto') }}</p>

    <div class="clues">
      <div v-for="(attribute, index) in revealed" :key="attribute.key" class="clue">
        <span class="label">{{ t('b.clue', { n: index + 1 }) }} · {{ attrLabel(attribute.key) }}</span>
        <span class="val">{{ valueLabel(attribute.key, getAttr(target, attribute.key)) }}</span>
      </div>
    </div>

    <GuessInput v-if="!game.isOver.value" :pool="pool" :universe="universe" :used-ids="game.guessedIds.value" @guess="game.submit"/>

    <div v-if="game.guesses.value.length" class="btn-row" style="margin-top: 14px">
      <span v-for="guess in game.guesses.value" :key="guess.entity.id" class="tab" :class="{ active: guess.entity.id === target.id }" style="cursor: default">
        {{ guess.entity.name[locale] || guess.entity.name.en }}
      </span>
    </div>

    <template v-if="game.isOver.value">
      <ResultBanner :won="game.status.value === 'won'" :name="target.name[locale] || target.name.en" :image="imageUrl(universe, target)" :message="answerMsg">
        <ShareButton :text="shareText" />
      </ResultBanner>
      <StatsBar :progress="player.mode('b')" />
      <NextTimer />
    </template>
  </section>
</template>
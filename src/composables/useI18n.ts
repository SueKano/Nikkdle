import { computed, watch } from 'vue'
import en from '@/i18n/en'
import es from '@/i18n/es'
import { useStorage } from './useStorage'

export type Locale = 'en' | 'es'
export const SUPPORTED_LOCALES: Locale[] = ['en', 'es']

const messages: Record<Locale, Record<string, unknown>> = { en, es }

function detectLocale(): Locale {
  const prefs = navigator.languages?.length ? navigator.languages : [navigator.language]
  for (const pref of prefs) {
    const code = pref.slice(0, 2).toLowerCase()
    if ((SUPPORTED_LOCALES as string[]).includes(code)) return code as Locale
  }
  return 'en'
}

const locale = useStorage<Locale>('nikkdle.lang', detectLocale())
watch(locale, (newLocale) => { document.documentElement.lang = newLocale }, { immediate: true })

function lookup(tree: Record<string, unknown>, path: string): unknown {
  return path.split('.').reduce<unknown>((node, key) => {
    if (node && typeof node === 'object') return (node as Record<string, unknown>)[key]
    return undefined
  }, tree)
}

function interpolate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template
  return template.replace(/\{(\w+)\}/g, (_, varName: string) => (varName in vars ? String(vars[varName]) : `{${varName}}`))
}

export function useI18n() {
  function t(key: string, vars?: Record<string, string | number>): string {
    const raw = lookup(messages[locale.value], key) ?? lookup(messages.en, key)
    return typeof raw === 'string' ? interpolate(raw, vars) : key
  }

  function tc(key: string, count: number, vars?: Record<string, string | number>): string {
    const raw = lookup(messages[locale.value], key) ?? lookup(messages.en, key)
    if (typeof raw !== 'string') return key
    const forms = raw.split(' | ')
    const form = (count === 1 ? forms[0] : forms[1]) ?? forms[0] ?? raw
    return interpolate(form, { n: count, ...vars })
  }

  function attrLabel(key: string): string {
    return t(`attr.${key}`)
  }

  function valueLabel(attrKey: string, value: unknown): string {
    if (value === null || value === undefined || value === '') return t('common.unknown')
    const key = `value.${attrKey}.${String(value).toLowerCase()}`
    const raw = lookup(messages[locale.value], key) ?? lookup(messages.en, key)
    return typeof raw === 'string' ? raw : String(value)
  }

  function setLocale(next: Locale) {
    locale.value = next
  }

  const localeRef = computed(() => locale.value)

  return { locale: localeRef, t, tc, attrLabel, valueLabel, setLocale, supported: SUPPORTED_LOCALES }
}
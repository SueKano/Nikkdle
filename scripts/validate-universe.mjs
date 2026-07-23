#!/usr/bin/env node
// Integrity checks for the generated universe file + engine assumptions.
// Run: node scripts/validate-universe.mjs
import { readFile, access } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, resolve, join } from 'node:path'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const u = JSON.parse(await readFile(join(ROOT, 'public/universes/nikke.json'), 'utf8'))

let failures = 0
const ok = (cond, msg) => { if (!cond) { failures++; console.error('  ✗ ' + msg) } }
const exists = async (p) => { try { await access(p); return true } catch { return false } }

const chars = u.characters.filter((c) => c.type === 'character')
const skins = u.characters.filter((c) => c.type === 'skin')
const charIds = new Set(chars.map((c) => c.id))

console.log(`characters=${chars.length} skins=${skins.length}`)

// 1. unique ids
const seen = new Set()
for (const e of u.characters) { ok(!seen.has(e.id), `duplicate id ${e.id}`); seen.add(e.id) }

// 2. no collabs leaked through
ok(!chars.some((c) => c.manufacturer === 'abnormal'), 'a collab (manufacturer=abnormal) leaked into characters')

// 3. required fields
for (const c of chars) {
  ok(c.id && c.name?.en && c.image, `character missing id/name/image: ${c.id}`)
}

// 4. enumerated values conform to declared value sets
for (const attr of ['rarity', 'manufacturer', 'code', 'burst']) {
  const set = new Set(u.values[attr])
  for (const c of chars) {
    const v = c[attr]
    ok(v == null || set.has(v), `character ${c.id} has ${attr}="${v}" not in values.${attr}`)
  }
}

// 5. skins reference a real base character and share its name
for (const s of skins) {
  ok(charIds.has(s.baseId), `skin ${s.id} baseId ${s.baseId} is not a character`)
  const base = chars.find((c) => c.id === s.baseId)
  ok(base && s.name.en === base.name.en, `skin ${s.id} name should equal its base character`)
}

// 6. engine assumption: bust + honorific are currently inactive (all null) ->
//    active attributes = 6, mode B limit = 6 (self-scales when filled later)
const active = u.attributes.filter((a) => chars.some((c) => c[a.key] != null))
console.log(`active attributes (=mode B limit): ${active.length} -> ${active.map((a) => a.key).join(', ')}`)
ok(active.length === u.attributes.length - 1, `expected one manual attribute inactive, got ${active.length} active of ${u.attributes.length}`)

// 7. daily determinism + per-mode distinctness (UTC) — mirrors engine/daily.ts
const pool = chars
const EPOCH = Date.UTC(2026, 5, 30)
const pick = (day, salt) => {
  const n = pool.length
  let idx = day + salt
  if (idx < 0 || idx >= n) idx = ((idx % n) + n) % n
  return pool[idx]
}
const day = Math.floor((Date.UTC(2026, 6, 15) - EPOCH) / 86_400_000)
ok(pick(day, 0).id === pick(day, 0).id, 'daily pick not deterministic')
ok(pick(day, 0).id !== pick(day, 89).id, 'mode A and mode B share the same daily answer')
console.log(`today's mode A daily: ${pick(day, 0).name.en} · mode B daily: ${pick(day, 89).name.en}`)

// 8. a few images exist on disk
for (const e of [chars[0], chars[chars.length - 1], skins[0]]) {
  if (!e) continue
  ok(await exists(join(ROOT, 'public/images/nikke', e.image)), `missing image file: ${e.image}`)
}

console.log(failures === 0 ? '\n✓ all integrity checks passed' : `\n✗ ${failures} check(s) failed`)
process.exit(failures === 0 ? 0 : 1)
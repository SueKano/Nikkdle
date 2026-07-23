import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { createWriteStream } from 'node:fs'
import { Readable } from 'node:stream'
import { pipeline as streamPipeline } from 'node:stream/promises'
import { fileURLToPath } from 'node:url'
import { dirname, resolve, join } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')

const API = 'https://nikke-goddess-of-victory-international.fandom.com/api.php'
const UA = 'NikkdleBot/0.1 (non-commercial fan project; +https://github.com/)'
const INFOBOX_TEMPLATE = 'Playable Character'
const COSTUME_DATA_MODULE = 'Module:NikkeCostume/data'
const COLLAB_MANUFACTURER = 'abnormal' 
const POLITE_DELAY_MS = 250 
const BATCH = 50 

const FLAGS = new Set(process.argv.slice(2))
const DO_WRITE = FLAGS.has('--write')
const DO_IMAGES = FLAGS.has('--images')

const OUT_UNIVERSE = join(ROOT, 'public', 'universes', 'nikke.json')
const OUT_REPORT = join(ROOT, 'scripts', 'output', 'report.json')
const IMAGE_DIR = join(ROOT, 'public', 'images', 'nikke')
const IMAGE_BASE_PUBLIC = 'https://cdn.nikkdle.org/' 

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const chunk = (arr, n) => Array.from({ length: Math.ceil(arr.length / n) }, (_, i) => arr.slice(i * n, i * n + n))
const warnings = []
const warn = (msg) => { warnings.push(msg); console.warn('  ⚠ ' + msg) }

function slugify(name) {
  return name
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[:'’.]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

async function api(params, { retries = 3 } = {}) {
  const url = new URL(API)
  url.search = new URLSearchParams({ format: 'json', formatversion: '2', ...params }).toString()
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      await sleep(POLITE_DELAY_MS)
      const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Encoding': 'gzip' } })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const json = await res.json()
      if (json.error) throw new Error(`API error: ${json.error.info || json.error.code}`)
      return json
    } catch (err) {
      if (attempt === retries) throw err
      const backoff = 800 * (attempt + 1)
      warn(`API retry (${attempt + 1}/${retries}) after "${err.message}" — waiting ${backoff}ms`)
      await sleep(backoff)
    }
  }
}


function extractTemplate(wikitext, templateName) {
  const startRe = new RegExp('\\{\\{\\s*' + templateName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
  const m = startRe.exec(wikitext)
  if (!m) return null
  let i = m.index
  let depth = 0
  for (; i < wikitext.length - 1; i++) {
    const two = wikitext.slice(i, i + 2)
    if (two === '{{') { depth++; i++; continue }
    if (two === '}}') { depth--; i++; if (depth === 0) return wikitext.slice(m.index, i + 1) }
  }
  return null 
}

function cleanValue(v) {
  return v
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '')
    .replace(/<ref[^>]*\/>/gi, '')
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]+)\]\]/g, '$1') // [[link|text]] -> text
    .trim()
}

function parseInfoboxFields(templateBody) {
  const inner = templateBody.replace(/^\{\{\s*[^|\n]*/, '').replace(/\}\}\s*$/, '')
  const lines = inner.split('\n')
  const fields = {}
  let curKey = null
  let curVal = []
  const flush = () => { if (curKey !== null) fields[curKey] = cleanValue(curVal.join('\n')) }
  for (const line of lines) {
    const fm = /^\s*\|\s*([A-Za-z0-9_]+)\s*=(.*)$/.exec(line)
    if (fm) {
      flush()
      curKey = fm[1].toLowerCase()
      curVal = [fm[2]]
    } else if (curKey !== null) {
      curVal.push(line)
    }
  }
  flush()
  return fields
}

const MONTHS = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
}
function parseReleaseDate(raw) {
  if (!raw) return { year: null, raw: raw ?? null }
  const yearMatch = raw.match(/\b(19|20)\d{2}\b/)
  const year = yearMatch ? parseInt(yearMatch[0], 10) : null
  let month = null, day = null
  const dm = raw.toLowerCase().match(/\b(\d{1,2})\s+([a-z]{3,})/)
  if (dm) { day = parseInt(dm[1], 10); month = MONTHS[dm[2].slice(0, 3)] ?? null }
  return { year, month, day, raw: raw.trim() }
}

const BURST_MAP = { '1': 'I', '2': 'II', '3': 'III', all: 'All' }
const CODE_MAP = { fire: 'fire', water: 'water', wind: 'wind', electric: 'electric', iron: 'iron' }

async function enumerateCharacters() {
  const titles = []
  let cont
  do {
    const json = await api({
      action: 'query', list: 'embeddedin',
      eititle: 'Template:' + INFOBOX_TEMPLATE,
      einamespace: '0', eilimit: 'max',
      ...(cont || {}),
    })
    for (const p of json.query.embeddedin) titles.push(p.title)
    cont = json.continue
  } while (cont)
  return titles
}

async function fetchWikitexts(titles) {
  const map = new Map()
  for (const group of chunk(titles, BATCH)) {
    const json = await api({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', titles: group.join('|') })
    for (const page of json.query.pages) {
      if (page.missing) { warn(`missing page: ${page.title}`); continue }
      map.set(page.title, page.revisions?.[0]?.slots?.main?.content ?? '')
    }
    for (const n of json.query.normalized || []) {
      if (map.has(n.to)) map.set(n.from, map.get(n.to))
    }
  }
  return map
}

async function fetchPortraits(titles) {
  const map = new Map()
  for (const group of chunk(titles, BATCH)) {
    const json = await api({ action: 'query', prop: 'pageimages', piprop: 'original|name', pilimit: 'max', titles: group.join('|') })
    for (const page of json.query.pages) {
      if (page.original?.source) map.set(page.title, { url: page.original.source, file: page.pageimage })
    }
    for (const n of json.query.normalized || []) {
      if (map.has(n.to)) map.set(n.from, map.get(n.to))
    }
  }
  return map
}

async function resolveFileUrl(fileTitle) {
  const json = await api({ action: 'query', titles: 'File:' + fileTitle, prop: 'imageinfo', iiprop: 'url' })
  const page = json.query.pages?.[0]
  return page?.imageinfo?.[0]?.url || null
}

function cleanImageUrl(url) {
  if (!url) return null
  return url.replace(/\/revision\/latest.*$/, '').replace(/\?.*$/, '')
}

function balanceBraces(text, open) {
  let depth = 0
  for (let i = open; i < text.length; i++) {
    const ch = text[i]
    if (ch === '{') depth++
    else if (ch === '}') { depth--; if (depth === 0) return text.slice(open, i + 1) }
  }
  return null
}

const luaStr = (block, key) => {
  const m = new RegExp(key + '\\s*=\\s*"((?:[^"\\\\]|\\\\.)*)"').exec(block)
  return m ? m[1] : undefined
}

function parseCostumeData(luaText) {
  const out = {} 
  const assignRe = /data\[\s*"((?:[^"\\]|\\.)*)"\s*\]\s*=\s*\{/g
  let m
  while ((m = assignRe.exec(luaText))) {
    const charName = m[1]
    const openIdx = luaText.indexOf('{', m.index + m[0].length - 1)
    const block = balanceBraces(luaText, openIdx)
    if (!block) continue
    const cm = /costumes\s*=\s*\{/.exec(block)
    const header = cm ? block.slice(0, cm.index) : block
    const entry = { filechar: luaStr(header, 'filechar'), filekey: luaStr(header, 'filekey'), costumes: [] }
    if (cm) {
      const costumesBlock = balanceBraces(block, block.indexOf('{', cm.index + cm[0].length - 1))
      if (costumesBlock) {
        let i = 1 
        while (i < costumesBlock.length) {
          if (costumesBlock[i] === '{') {
            const cb = balanceBraces(costumesBlock, i)
            if (!cb) break
            entry.costumes.push({
              name: luaStr(cb, 'name'),
              series: luaStr(cb, 'series'),
              obtain: luaStr(cb, 'obtain'),
              filekey: luaStr(cb, 'filekey'),
              filechar: luaStr(cb, 'filechar'),
            })
            i += cb.length
          } else i++
        }
      }
    }
    out[charName] = entry
  }
  return out
}

function costumeFileBase(costume, charName, charEntry) {
  const char = costume.filechar || charEntry.filechar || charName
  const key = costume.filekey !== undefined ? costume.filekey
    : charEntry.filekey !== undefined ? charEntry.filekey : undefined
  if (key !== undefined) return key === '' ? char : `${char} (${key})`
  return `${char} (${costume.name})`
}

async function resolveFileUrls(fileTitles) {
  const map = new Map()
  for (const group of chunk(fileTitles, BATCH)) {
    const json = await api({ action: 'query', prop: 'imageinfo', iiprop: 'url', titles: group.join('|') })
    for (const page of json.query.pages || []) {
      if (!page.missing && page.imageinfo?.[0]?.url) map.set(page.title, page.imageinfo[0].url)
    }
  }
  return map
}

async function buildSkins(charByName) {
  console.log('▶ Fetching costume module + building skins…')
  const json = await api({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', titles: COSTUME_DATA_MODULE })
  const lua = json.query.pages[0]?.revisions?.[0]?.slots?.main?.content || ''
  const data = parseCostumeData(lua)

  const candidates = [] 
  for (const [charName, entry] of Object.entries(data)) {
    const baseChar = charByName.get(charName)
    if (!baseChar) continue 
    for (const costume of entry.costumes) {
      if (!costume.name || costume.name === 'Default') continue 
      const base = costumeFileBase(costume, charName, entry)
      candidates.push({ base, baseChar, costume })
    }
  }
  console.log(`  ${candidates.length} non-default costumes across ${new Set(candidates.map((c) => c.baseChar.id)).size} characters`)

  const miTitles = candidates.map((c) => `File:${c.base} MI.png`)
  const miUrls = await resolveFileUrls(miTitles)
  const misses = candidates.filter((c) => !miUrls.has(`File:${c.base} MI.png`))
  const fbUrls = await resolveFileUrls(misses.map((c) => `File:${c.base} FB.png`))

  const usedIds = new Set(charByName.values ? [...charByName.values()].map((c) => c.id) : [])
  const uniqueId = (...parts) => {
    const base = slugify(parts.filter(Boolean).join(' '))
    let id = base, n = 2
    while (usedIds.has(id)) id = `${base}-${n++}`
    usedIds.add(id)
    return id
  }

  const skins = []
  let dropped = 0
  for (const c of candidates) {
    const url = miUrls.get(`File:${c.base} MI.png`) || fbUrls.get(`File:${c.base} FB.png`)
    if (!url) { dropped++; continue }
    const b = c.baseChar
    skins.push({
      id: uniqueId(c.base, c.base === b.name.en ? c.costume.name : ''),
      type: 'skin',
      baseId: b.id,
      name: b.name, 
      variant: c.costume.name,
      series: c.costume.series || null,
      rarity: b.rarity, manufacturer: b.manufacturer, squad: b.squad,
      code: b.code, burst: b.burst, year: b.year,
      bust: null, honorific: null,
      _imageUrlRaw: url,
    })
  }
  console.log(`  resolved ${skins.length} skin images (dropped ${dropped} without a usable image)`)
  return skins
}

const EXT_BY_TYPE = { 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif' }

async function downloadImage(url, id) {
  await sleep(100)
  const res = await fetch(cleanImageUrl(url), { headers: { 'User-Agent': UA, Accept: 'image/webp,image/png,image/*' } })
  if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`)
  const ext = EXT_BY_TYPE[(res.headers.get('content-type') || '').split(';')[0].trim()] || 'png'
  const file = `${id}.${ext}`
  await streamPipeline(Readable.fromWeb(res.body), createWriteStream(join(IMAGE_DIR, file)))
  return file
}

async function downloadAll(entries) {
  await mkdir(IMAGE_DIR, { recursive: true })
  const queue = entries.filter((e) => e._imageUrlRaw)
  let done = 0, failed = 0
  const CONCURRENCY = 8
  const workers = Array.from({ length: CONCURRENCY }, async () => {
    while (queue.length) {
      const e = queue.shift()
      try {
        e._localImage = await downloadImage(e._imageUrlRaw, e.id)
        if (++done % 50 === 0) console.log(`  downloaded ${done}/${entries.length}…`)
      } catch (err) { failed++; warn(`image download failed for ${e.name?.en || e.id}: ${err.message}`) }
    }
  })
  await Promise.all(workers)
  console.log(`  downloaded ${done} images (${failed} failed)`)
}

function buildUniverse(characters, skins, existingManual) {
  const finalImage = (e) => DO_IMAGES ? (e._localImage || null) : cleanImageUrl(e._imageUrlRaw)
  const manual = (id, e) => {
    const prev = existingManual.get(id)
    return { bust: prev?.bust ?? e.bust, honorific: prev?.honorific ?? e.honorific }
  }
  const stripChar = (c) => ({
    id: c.id, type: c.type, name: c.name,
    rarity: c.rarity, manufacturer: c.manufacturer, squad: c.squad,
    code: c.code, burst: c.burst, year: c.year, ...manual(c.id, c),
    image: finalImage(c),
  })
  const stripSkin = (s) => ({
    id: s.id, type: s.type, baseId: s.baseId, name: s.name, variant: s.variant, series: s.series,
    rarity: s.rarity, manufacturer: s.manufacturer, squad: s.squad,
    code: s.code, burst: s.burst, year: s.year, ...manual(s.id, s),
    image: finalImage(s),
  })

  const distinct = (key) => [...new Set(characters.map((c) => c[key]).filter((v) => v != null))]
  const byOrder = (arr, order) => order.filter((v) => arr.includes(v)).concat(arr.filter((v) => !order.includes(v)).sort())

  return {
    schemaVersion: 1,
    game: { id: 'nikke', title: 'Nikkdle', universe: 'Nikke: Goddess of Victory' },
    imageBaseUrl: DO_IMAGES ? IMAGE_BASE_PUBLIC : '',
    copyright: {
      en: 'Nikkdle is an unofficial fan game. All characters and images are property of Shift Up / Level Infinite.',
      es: 'Nikkdle es un fan game no oficial. Todos los personajes e imágenes son propiedad de Shift Up / Level Infinite.',
    },
    attributes: [
      { key: 'rarity',       kind: 'categorical', hint: 4 },
      { key: 'manufacturer', kind: 'categorical', hint: 1 },
      { key: 'squad',        kind: 'categorical', hint: 6, freeText: true },
      { key: 'code',         kind: 'categorical', hint: 2 },
      { key: 'burst',        kind: 'categorical', hint: 3 },
      { key: 'year',         kind: 'numeric',     hint: 5, directional: true },
      { key: 'bust',         kind: 'categorical', hint: 7, manual: true },
    ],
    bonusHint: { key: 'honorific' },
    values: {
      rarity: byOrder(distinct('rarity'), ['R', 'SR', 'SSR']),
      manufacturer: distinct('manufacturer').sort(),
      code: byOrder(distinct('code'), ['fire', 'water', 'wind', 'electric', 'iron']),
      burst: byOrder(distinct('burst'), ['I', 'II', 'III', 'All']),
      bust: ['small', 'medium', 'large'], // categories TBD in the manual pass
    },
    characters: characters.map(stripChar).concat(skins.map(stripSkin)),
  }
}

async function loadExistingManualData() {
  try {
    const prev = JSON.parse(await readFile(OUT_UNIVERSE, 'utf8'))
    const map = new Map()
    const ids = new Set()
    for (const e of prev.characters ?? []) {
      ids.add(e.id)
      if (e.bust != null || e.honorific != null) map.set(e.id, { bust: e.bust, honorific: e.honorific })
    }
    return { manual: map, ids }
  } catch {
    return { manual: new Map(), ids: new Set() } // no previous file (first run) -> nothing to carry over
  }
}

async function main() {
  console.log('▶ Enumerating characters via Template:' + INFOBOX_TEMPLATE)
  const allTitles = await enumerateCharacters()
  console.log(`  found ${allTitles.length} transcluding pages`)

  console.log('▶ Fetching wikitext (batched)…')
  const wikitexts = await fetchWikitexts(allTitles)

  console.log('▶ Fetching portraits (batched)…')
  const portraits = await fetchPortraits(allTitles)

  const characters = []
  const excluded = []
  for (const title of allTitles) {
    const wt = wikitexts.get(title)
    if (!wt) { warn(`no wikitext for ${title}`); continue }
    const tpl = extractTemplate(wt, INFOBOX_TEMPLATE)
    if (!tpl) { warn(`no infobox parsed for ${title}`); continue }
    const f = parseInfoboxFields(tpl)

    const manufacturer = (f.manufacturer || '').toLowerCase().trim()
    if (manufacturer === COLLAB_MANUFACTURER) {
      excluded.push({ title, reason: 'collab (manufacturer=abnormal)', squad: f.squad || null })
      continue
    }

    const date = parseReleaseDate(f.releasedate)
    const portrait = portraits.get(title)
    const imageUrlRaw = portrait?.url || null

    const entry = {
      id: slugify(f.name_en || title),
      type: 'character',
      name: { en: f.name_en || title, kr: f.name_kr || null, jp: f.name_jp || null },
      rarity: (f.rarity || '').toUpperCase().trim() || null,
      manufacturer: manufacturer || null,
      squad: (f.squad || '').trim() || null,
      code: CODE_MAP[(f.code || '').toLowerCase().trim()] || ((f.code || '').toLowerCase().trim() || null),
      burst: BURST_MAP[(f.burst || '').trim()] || ((f.burst || '').trim() || null),
      year: date.year,
      releaseRaw: date.raw,
      bust: null, // see spec — subjective manual categorisation, filled in a later pass
      honorific: null, // not present in the infobox; bonus hint in mode A when known
      _wikiPage: title,
      _imageUrlRaw: imageUrlRaw,
      _imageFile: portrait?.file || null,
    }
    characters.push(entry)
  }

  const distinct = (key) => [...new Set(characters.map((c) => c[key]).filter((v) => v != null))].sort()
  const report = {
    generatedAt: new Date().toISOString(),
    enumerated: allTitles.length,
    includedCharacters: characters.length,
    excludedCollabs: excluded,
    coverage: {
      withYear: characters.filter((c) => c.year != null).length,
      withImage: characters.filter((c) => c._imageUrlRaw).length,
      missingImage: characters.filter((c) => !c._imageUrlRaw).map((c) => c.name.en),
      missingRarity: characters.filter((c) => !c.rarity).map((c) => c.name.en),
      missingCode: characters.filter((c) => !c.code).map((c) => c.name.en),
      missingBurst: characters.filter((c) => !c.burst).map((c) => c.name.en),
      missingSquad: characters.filter((c) => !c.squad).map((c) => c.name.en),
      missingYear: characters.filter((c) => c.year == null).map((c) => ({ name: c.name.en, raw: c.releaseRaw })),
    },
    distinct: {
      rarity: distinct('rarity'),
      manufacturer: distinct('manufacturer'),
      code: distinct('code'),
      burst: distinct('burst'),
      squad: distinct('squad'),
      years: distinct('year'),
    },
    sample: characters.slice(0, 5),
  }

  await mkdir(dirname(OUT_REPORT), { recursive: true })
  await writeFile(OUT_REPORT, JSON.stringify(report, null, 2))
  console.log('\n===== REPORT =====')
  console.log(`enumerated: ${report.enumerated}`)
  console.log(`included characters: ${report.includedCharacters}`)
  console.log(`excluded collabs: ${excluded.length} -> ${excluded.map((e) => e.title).join(', ')}`)
  console.log(`coverage: year ${report.coverage.withYear}/${characters.length}, image ${report.coverage.withImage}/${characters.length}`)
  console.log('rarity:', report.distinct.rarity.join(', '))
  console.log('manufacturer:', report.distinct.manufacturer.join(', '))
  console.log('code:', report.distinct.code.join(', '))
  console.log('burst:', report.distinct.burst.join(', '))
  console.log(`squads (${report.distinct.squad.length}):`, report.distinct.squad.join(', '))
  console.log('years:', report.distinct.years.join(', '))
  if (report.coverage.missingImage.length) console.log('MISSING IMAGE:', report.coverage.missingImage.join(', '))
  if (report.coverage.missingCode.length) console.log('MISSING CODE:', report.coverage.missingCode.join(', '))
  if (report.coverage.missingBurst.length) console.log('MISSING BURST:', report.coverage.missingBurst.join(', '))
  if (report.coverage.missingYear.length) console.log('MISSING YEAR:', JSON.stringify(report.coverage.missingYear))
  console.log(`warnings: ${warnings.length}`)
  console.log('full report -> ' + OUT_REPORT)

  // ---- skins (mode C) ----------------------------------------------------
  const charByName = new Map()
  for (const c of characters) { charByName.set(c.name.en, c); charByName.set(c._wikiPage, c) }
  const skins = await buildSkins(charByName)

  // duplicate-id sanity check across the whole pool
  const seen = new Map()
  for (const e of [...characters, ...skins]) {
    if (seen.has(e.id)) warn(`DUPLICATE id "${e.id}" (${seen.get(e.id)} vs ${e.name?.en ?? e.variant})`)
    else seen.set(e.id, e.name?.en ?? e.variant)
  }

  report.skins = skins.length
  report.skinSample = skins.slice(0, 3).map((s) => ({ id: s.id, base: s.name.en, variant: s.variant }))
  await writeFile(OUT_REPORT, JSON.stringify(report, null, 2))
  console.log(`skins: ${skins.length}`)
  console.log(`warnings: ${warnings.length}`)
  console.log('full report -> ' + OUT_REPORT)

  if (!DO_WRITE) {
    console.log('\n(report-only run; pass --write to emit the universe file, --images to download)')
    return
  }

  if (DO_IMAGES) {
    console.log('▶ Downloading images…')
    await downloadAll([...characters, ...skins])
  }

  console.log('▶ Assembling universe file…')
  const { manual: existingManual, ids: prevIds } = await loadExistingManualData()
  console.log(`  carrying over manual bust/honorific for ${existingManual.size} existing entries`)
  const universe = buildUniverse(characters, skins, existingManual)
  await mkdir(dirname(OUT_UNIVERSE), { recursive: true })
  await writeFile(OUT_UNIVERSE, JSON.stringify(universe, null, 2))
  console.log(`  ${universe.characters.length} entries -> ${OUT_UNIVERSE}`)
  console.log(`  active value sets: ${Object.entries(universe.values).map(([k, v]) => `${k}(${v.length})`).join(', ')}`)

  // ---- what's new since the last run — the checklist for a biweekly pass ---
  const isNew = (e) => prevIds.size > 0 && !prevIds.has(e.id)
  const newCharacters = characters.filter(isNew)
  const newSkins = skins.filter(isNew)
  if (prevIds.size === 0) {
    console.log('\n(first run — nothing to diff against, every entry is "new")')
  } else if (!newCharacters.length && !newSkins.length) {
    console.log('\n✓ no new characters or skins since the last run')
  } else {
    console.log(`\n===== NEW SINCE LAST RUN (${newCharacters.length} characters, ${newSkins.length} skins) =====`)
    for (const c of newCharacters) console.log(`  [character] ${c.name.en}  (honorific: fill in manually)`)
    for (const s of newSkins) console.log(`  [skin] ${s.name.en} · ${s.variant}`)
    console.log('  -> fill honorific for the new characters above, then run `npm run data:upload`.')
  }
}

main().catch((e) => { console.error(e); process.exit(1) })
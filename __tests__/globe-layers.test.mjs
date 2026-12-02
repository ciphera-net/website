import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * The globe's endless animations live in an SVG of their own.
 *
 * The arc's travelling light and the two rings (`eo-pulse`, `eo-ring`) animate for ever. Inside the SVG that holds the
 * dot-field picture of the land and the city lights, under one clip, they made Safari re-render that whole clipped group
 * on every frame: the home page measured 37 fps at rest in WebKit with them running and 60 without (02-12-2026). Each
 * globe layer is now two SVGs of one box, the animated pieces in the second, on a layer of its own.
 *
 * Source-level, like the other guards here.
 */

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const globe = readFileSync(join(root, 'components/overhaul/GlobeEurope.tsx'), 'utf-8')

const layer = globe.slice(globe.indexOf('function Layer('), globe.indexOf('export function GlobeEurope('))
const opens = [...layer.matchAll(/<svg \{\.\.\.box\}/g)].map((m) => m.index)

test('each globe layer is two SVGs of the same box', () => {
  assert.equal(opens.length, 2)
})

test('the first SVG animates nothing', () => {
  const first = layer.slice(opens[0], opens[1])
  assert.doesNotMatch(first, /eo-pulse|eo-ring/)
  assert.match(first, /<image href=/, 'the dot-field picture stays in the first SVG')
})

test('the animated pieces are in the second SVG, which is a layer of its own', () => {
  const second = layer.slice(opens[1])
  assert.match(layer.slice(opens[1], opens[1] + 120), /willChange: 'transform'/)
  assert.ok((second.match(/className="eo-pulse"/g) ?? []).length >= 2)
  assert.match(second, /className="eo-ring"/)
})

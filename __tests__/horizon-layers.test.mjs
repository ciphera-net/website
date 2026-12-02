import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * The horizon animates only plain elements.
 *
 * Until 02-12-2026 the glow rose and breathed on `<g>` groups inside one SVG with two Gaussian blurs and a full-size
 * grain. No browser can fade that as a layer, and WebKit draws SVG filters on the CPU, so Safari redrew the whole
 * blurred scene on every frame (pulse.ciphera.net's copy measured 0–1 fps at rest in WebKit). The glows now rise and
 * breathe on their wrapper `div`s over stacked SVG layers.
 *
 * Source-level, like the other guards here: it must not depend on build output or a browser.
 */

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const horizon = readFileSync(join(root, 'components/overhaul/Horizon.tsx'), 'utf-8')
const css = readFileSync(join(root, 'styles/overhaul.css'), 'utf-8')

test('no SVG element carries the glow animation class', () => {
  const svgTags = /<(g|path|circle|ellipse|rect|svg|polygon|line|use)\b[^>]*hz-glow/g
  assert.deepEqual(horizon.match(svgTags) ?? [], [])
})

test('both glows are plain wrapper elements', () => {
  const wrappers = horizon.match(/<div className="hz-glow[^"]*"/g) ?? []
  assert.equal(wrappers.length, 2)
})

test('the blurs live only inside the glow layers, and the rim draws in an SVG of its own', () => {
  // the blurred paths are written between the front glow wrapper and the rim's layer
  const front = horizon.indexOf('{/* The front glow')
  const rim = horizon.indexOf('{/* The rim')
  assert.ok(front > 0 && rim > front)
  const blurred = [...horizon.matchAll(/filter=\{`url\(#\$\{id\('b[12]'\)\}\)`\}/g)].map((m) => m.index)
  assert.ok(blurred.length >= 3)
  for (const at of blurred) assert.ok(at > front && at < rim, 'a blurred path outside the front glow layer')
  const rimLayer = horizon.slice(rim, horizon.indexOf('{/* The grain'))
  assert.doesNotMatch(rimLayer, /filter=|mask=/)
})

test('every layer of a scene is the same box, sliced the same way', () => {
  const svgs = horizon.match(/<svg[^>]*>/g) ?? []
  assert.equal(svgs.length, 1, 'one layer() helper draws every SVG')
  assert.match(svgs[0], /viewBox=\{`0 0 \$\{s\.w\} \$\{s\.h\}`\}/)
  assert.match(svgs[0], /preserveAspectRatio=\{s\.align\}/)
})

test('the glow animation is on .hz-glow, faded as a layer', () => {
  assert.match(css, /\.hz-glow \{[^}]*will-change: opacity;[^}]*hz-breathe/s)
})

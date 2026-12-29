// The starter AGENTS.md read as text. The AI loads the whole file at every
// session, so it stays short; a rule without its reason gets argued away, so every rule line carries one.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'

const file = resolve(dirname(fileURLToPath(import.meta.url)), '../templates/AGENTS.md')
const text = readFileSync(file, 'utf8')
const lines = text.trimEnd().split(/\r?\n/)

/** Every line is loaded at every session: past this budget, a rule has to replace another one. */
const LINE_BUDGET = 60

/** A line longer than this would be several lines hidden in one, which the line budget would not see. */
const LINE_WIDTH = 200

const PLACE_TO_FILL = '[FILL IN]'

/** The one section whose bullets are facts about the project (its stack, its commands), not rules. */
const PROJECT_SECTION = 'The project'

/** The rule, a full stop, then its reason: "Do this. Reason: why." */
const RULE_WITH_REASON = /^- \S.*\S Reason: \S.*\.$|^- \[FILL IN\] Reason: \[FILL IN\]$/

const FAMILIES = ['Personal data', 'Security', 'Payment', 'Hard to undo', 'Recurring costs']

function sections(): Map<string, string[]> {
  const found = new Map<string, string[]>()
  let current: string[] = []
  for (const line of lines) {
    if (line.startsWith('## ')) {
      current = []
      found.set(line.slice(3), current)
    } else {
      current.push(line)
    }
  }
  return found
}

function section(start: string): string[] {
  const entry = [...sections()].find(([title]) => title.startsWith(start))
  assert.ok(entry, `section "${start}" is missing`)
  return entry[1]
}

function ruleLines(): string[] {
  return [...sections()]
    .filter(([title]) => !title.startsWith(PROJECT_SECTION))
    .flatMap(([, body]) => body.filter((line) => line.startsWith('- ')))
}

describe('starter AGENTS.md', () => {
  it('stays under the line budget', () => {
    assert.ok(lines.length <= LINE_BUDGET, `${lines.length} lines, ${LINE_BUDGET} at most`)
  })

  it('hides no paragraph in a single line', () => {
    assert.deepEqual(
      lines.filter((line) => line.length > LINE_WIDTH),
      [],
    )
  })

  it('gives a reason to every rule', () => {
    assert.ok(ruleLines().length > 0)
    assert.deepEqual(
      ruleLines().filter((line) => !RULE_WITH_REASON.test(line)),
      [],
    )
  })

  it('names the five sensitive families among what the AI never decides alone', () => {
    const stops = section('Stop and ask').filter((line) => line.startsWith('- '))
    assert.deepEqual(
      stops.map((line) => line.slice(2, line.indexOf(':'))),
      FAMILIES,
    )
  })

  it('holds the twenty rules the README announces, thirteen that never bend and seven the team may change', () => {
    const rules = (start: string): number => section(start).filter((line) => line.startsWith('- ')).length
    assert.deepEqual([rules('Protections'), rules('Preferences')], [13, 7])
  })

  it('leaves a place for the stack and the commands of the team', () => {
    const places = section(PROJECT_SECTION).filter((line) => line.includes(PLACE_TO_FILL))
    assert.ok(places.some((line) => line.includes('Run the tests')))
    assert.ok(places.some((line) => line.includes('Languages and tools')))
  })

  it('leaves a place for the rules of the team', () => {
    assert.ok(section('Our rules').some((line) => line.includes(PLACE_TO_FILL)))
  })

  it('names neither a tool vendor nor a task', () => {
    assert.doesNotMatch(text, /claude|anthropic|\b[A-Z]{2,5}-\d+\b/i)
  })

  it('points to no path of a repository', () => {
    assert.doesNotMatch(text, /(?:^|[\s`(])\.?[\w-]+\/[\w.-]+/m)
  })

  it('uses only characters that survive a paste into an editor', () => {
    // No non-breaking or narrow space, no long dash, no middle dot.
    assert.doesNotMatch(text, /[\u00a0\u202f\u2013\u2014\u00b7\u2022]/)
  })
})

// The two files that give the AI a second reader: the reviewer subagent and the skill that
// launches it. They are read here as text: a wrong header and the tool ignores the file without a word.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'

const files = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const reviewer = readFileSync(resolve(files, 'agents/reviewer.md'), 'utf8')
const skill = readFileSync(resolve(files, 'skills/finish/SKILL.md'), 'utf8')

// The header of such a file: `key: value` lines between two `---` lines, at the very top.
function header(text: string): Map<string, string> {
  const lines = text.split(/\r?\n/)
  const end = lines.indexOf('---', 1)
  assert.ok(lines[0] === '---' && end > 0, 'the file does not open with a header between two --- lines')
  const fields = new Map<string, string>()
  for (const line of lines.slice(1, end)) {
    const colon = line.indexOf(':')
    assert.ok(colon > 0, `a header line is not "key: value": ${line}`)
    fields.set(line.slice(0, colon).trim(), line.slice(colon + 1).trim())
  }
  return fields
}

// Tools that only read. Bash is left out on purpose: a subagent that runs commands can change files through them.
const READ_ONLY_TOOLS = ['Read', 'Grep', 'Glob']

// The five families of choices a person decides, under the same names in both files and in the rules file.
const FAMILIES = ['payment', 'security', 'personal data', 'something hard to undo', 'a recurring cost']

describe('reviewer subagent file', () => {
  it('has the scope angle report a choice of each of the five sensitive families', () => {
    const scope = reviewer.slice(reviewer.indexOf('- **scope**'), reviewer.indexOf('- **skeptic**'))
    assert.deepEqual(
      FAMILIES.filter((family) => !scope.includes(family)),
      [],
    )
  })

  it('declares the name and the description a subagent file must have', () => {
    const fields = header(reviewer)
    assert.equal(fields.get('name'), 'reviewer')
    assert.ok((fields.get('description') ?? '').length > 0, 'description missing or empty')
  })

  it('lists its tools, and only tools that read', () => {
    // Without a `tools` line a subagent inherits every tool, the writing ones included.
    const tools = (header(reviewer).get('tools') ?? '').split(',').map((tool) => tool.trim())
    assert.deepEqual(
      tools.filter((tool) => !READ_ONLY_TOOLS.includes(tool)),
      [],
    )
  })
})

describe('AI features reviewer', () => {
  it('goes through the ten points of the OWASP list, each once and in order', () => {
    const text = readFileSync(resolve(files, 'agents/ai-features-reviewer.md'), 'utf8')
    const points = [...text.matchAll(/^- \*\*(LLM\d\d) /gm)].map((match) => match[1])
    assert.deepEqual(points, ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10'].map((n) => `LLM${n}`))
  })
})

describe('security reviewer', () => {
  it('goes through the ten points of the OWASP web list, each once and in order', () => {
    const text = readFileSync(resolve(files, 'agents/security-reviewer.md'), 'utf8')
    const points = [...text.matchAll(/^- \*\*(A\d\d) /gm)].map((match) => match[1])
    assert.deepEqual(points, ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10'].map((n) => `A${n}`))
  })
})

describe('finish skill file', () => {
  it('declares the command name the install steps give, and a description', () => {
    const fields = header(skill)
    assert.equal(fields.get('name'), 'finish')
    assert.ok((fields.get('description') ?? '').length > 0, 'description missing or empty')
  })

  it('stops on the five sensitive families, and on no other', () => {
    const stops = [...skill.matchAll(/^- \*\*(.+?)\*\*: /gm)].map((match) => match[1])
    assert.deepEqual(stops, FAMILIES)
  })

  it('asks for the reviewer by the exact name the subagent file declares', () => {
    const name = header(reviewer).get('name') ?? ''
    assert.ok(skill.includes(`the \`${name}\` subagent`), `the skill never launches the \`${name}\` subagent`)
  })
})

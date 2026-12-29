// What makes the kit load: every hook points to a script that exists, every skill has its header and is in the README.

import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const text = (path: string) => readFileSync(join(root, path), 'utf8')

describe('the plugin', () => {
  it('declares hooks whose scripts exist', () => {
    const paths = [...text('hooks/hooks.json').matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/([^"]+)/g)]
    const scripts = paths.map((match) => match[1] ?? '')
    assert.ok(scripts.length > 0)
    assert.deepEqual(
      scripts.filter((script) => !existsSync(join(root, script))),
      [],
    )
  })

  for (const file of readdirSync(join(root, 'agents'))) {
    const name = file.replace(/\.md$/, '')

    it(`gives ${name} its file name and tools that only read`, () => {
      const [, header = ''] = text(`agents/${file}`).split(/^---$/m)
      assert.match(header, new RegExp(`^name: ${name}$`, 'm'))
      assert.match(header, /^description: \S.{40,}/m)
      assert.match(header, /^tools: Read, Grep, Glob$/m)
    })

    it(`has the finish skill call ${name}, and the README present it`, () => {
      assert.ok(text('skills/finish/SKILL.md').includes(`\`${name}\``))
      assert.ok(text('README.md').includes(`agents/${file}`))
    })
  }

  for (const guide of readdirSync(join(root, 'skills/practices')).filter((file) => file !== 'SKILL.md')) {
    it(`lists the guide ${guide} in the practices skill and in the README`, () => {
      assert.ok(text('skills/practices/SKILL.md').includes(`](${guide})`))
      assert.ok(text('README.md').includes(`](skills/practices/${guide})`))
    })
  }

  for (const skill of readdirSync(join(root, 'skills'))) {
    it(`gives the skill ${skill} its folder name and a description`, () => {
      const [, header = ''] = text(`skills/${skill}/SKILL.md`).split(/^---$/m)
      assert.match(header, new RegExp(`^name: ${skill}$`, 'm'))
      assert.match(header, /^description: \S.{40,}/m)
    })

    it(`lists the skill ${skill} in the README`, () => {
      assert.ok(text('README.md').includes(`/kit:${skill}`))
    })
  }
})

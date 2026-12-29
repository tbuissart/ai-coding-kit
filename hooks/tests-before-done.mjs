#!/usr/bin/env node
// tests-before-done.mjs: when the AI has changed code and stops without a passing test run, it is sent back once.
//
// How it works:
//   - after a write (PostToolUse on Edit, Write...), it notes the file: code changed, tests needed;
//   - after a shell command that succeeded and ran the tests, it clears the note. Claude Code calls PostToolUse only
//     when the command succeeded, so a red test run clears nothing;
//   - when the AI stops (Stop) and the note is still there, it refuses and says why. Once: the second time it lets
//     go, so a project without tests is never stuck.
//
// The note is a small file per session in the plugin's data folder. If the hook itself fails, the AI goes on.
//
// It does not see: a file changed by a shell command, and whether the tests that ran cover the change.
// Your test command is not recognized? Set AI_KIT_TEST_COMMAND to the way it starts, for example "make check-all".

import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'

const WRITES = ['Edit', 'Write', 'MultiEdit', 'NotebookEdit']
const SHELLS = ['Bash', 'PowerShell']
const NOT_CODE = /\.(md|mdx|txt|rst|adoc|png|jpe?g|gif|svg|webp|pdf)$/i

const TEST_COMMANDS = [
  // npm test, pnpm run test:unit, yarn --silent test, pnpm --filter api test
  /^(npm|pnpm|yarn|bun)(\s+(--?(filter|prefix|workspace|dir|cwd|w|C)[= ]\S+|-\S+|run))*\s+(t|test)(?=[\s:]|$)/,
  /^((npx|bunx|pnpm exec|yarn exec|yarn)\s+)?(vitest|jest|mocha|ava|playwright test|cypress run)\b/,
  /^node\s+(-\S+\s+)*--test\b/,
  /^deno test\b/,
  /^((uv|poetry|pipenv|pdm) run\s+)?((python3?|py)\s+(-m\s+(pytest|unittest)|\S*manage\.py\s+test)|pytest|tox|nox)\b/,
  /^go test\b/,
  /^cargo (test|nextest)\b/,
  /^(\.[\\/])?(mvnw?|gradlew?)(\.(cmd|bat))?\s(.*\s)?(\S*:)?(test|verify|check|build)\b/,
  /^dotnet test\b/,
  /^(bundle exec\s+)?(rspec|rails test|rake test)\b/,
  /^((\.\/)?vendor\/bin\/)?(phpunit|pest)\b/,
  /^(composer|mix|make|just|task) test\b/,
]

/** True when the command runs the tests and its exit code is theirs: `npm test | tail` and `npm test; ls` hide it. */
function runsTests(commandLine, custom = process.env.AI_KIT_TEST_COMMAND) {
  const unquoted = commandLine.replace(/"[^"]*"|'[^']*'/g, 'x').replace(/\d?>&\d/g, '')
  // The exit code is the one of the last command, and of a chain of && that leads to it.
  const last = unquoted.trim().split(/[;\n]/).pop()
  const steps = last.split('&&').map((step) => step.trim().replace(/^(\w+=\S*\s+)+/, ''))
  if (steps.some((step) => /[|&]/.test(step))) return false
  return steps.some(
    (step) => (custom && step.startsWith(custom)) || TEST_COMMANDS.some((pattern) => pattern.test(step)),
  )
}

function noteOf(session) {
  const folder = join(process.env.CLAUDE_PLUGIN_DATA || join(tmpdir(), 'ai-coding-kit'), 'untested')
  mkdirSync(folder, { recursive: true })
  return join(folder, String(session).replace(/[^\w-]/g, '_'))
}

function read(file) {
  try {
    return readFileSync(file, 'utf8')
  } catch {
    return ''
  }
}

/** Returns what the AI is told when it may not stop yet, or null. */
function handle(input) {
  const note = noteOf(input.session_id)
  const { tool_name: tool, tool_input: toolInput = {} } = input

  if (input.hook_event_name === 'Stop') {
    const changed = read(note)
    if (!changed) return null
    if (input.stop_hook_active) {
      rmSync(note, { force: true })
      return null
    }
    return (
      `Not done yet: ${changed} changed and no passing test run came after it.\n` +
      'Run the project\'s tests as one plain command (no pipe, no ";": they hide the result), ' +
      'and fix what your change broke.\n' +
      'If a failure needs a decision, or a change nobody asked for, leave it red, say so to the developer and stop.\n' +
      'If there are no tests, or they cannot run here, say so clearly to the developer.'
    )
  }

  if (WRITES.includes(tool)) {
    const file = String(toolInput.file_path ?? toolInput.notebook_path ?? '')
    if (file && !NOT_CODE.test(file)) writeFileSync(note, basename(file.replaceAll('\\', '/')))
  } else if (SHELLS.includes(tool) && !toolInput.run_in_background && runsTests(String(toolInput.command ?? ''))) {
    rmSync(note, { force: true })
  }
  return null
}

try {
  process.stdin.setEncoding('utf8')
  let text = ''
  for await (const chunk of process.stdin) text += chunk
  const refusal = handle(JSON.parse(text))
  if (refusal) {
    // Exit code 2 on Stop keeps the AI working, and hands it this text as the reason.
    process.stderr.write(`${refusal}\n`)
    process.exitCode = 2
  }
} catch {
  // A bug of this hook never blocks the work.
}

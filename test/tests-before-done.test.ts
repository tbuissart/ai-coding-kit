// The "tests before done" hook, run as Claude Code runs it: one JSON event on stdin, exit code 2 to send the AI back.

import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { after, describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'

const hook = resolve(dirname(fileURLToPath(import.meta.url)), '../hooks/tests-before-done.mjs')
const data = mkdtempSync(join(tmpdir(), 'tests-before-done-'))
after(() => rmSync(data, { recursive: true, force: true }))

let sessions = 0

/** One session of the AI: each call sends an event and gives back the exit code and the message. */
function newSession(variables: Record<string, string> = {}) {
  sessions += 1
  const session = `session-${sessions}`
  const send = (event: object): { status: number | null; stderr: string } => {
    const { status, stderr } = spawnSync(process.execPath, [hook], {
      input: JSON.stringify({ session_id: session, ...event }),
      encoding: 'utf8',
      env: { ...process.env, CLAUDE_PLUGIN_DATA: data, ...variables },
    })
    return { status, stderr }
  }
  const succeeded = (tool: string, input: object) =>
    send({ hook_event_name: 'PostToolUse', tool_name: tool, tool_input: input })
  return {
    write: (path: string) => succeeded('Write', { file_path: path }),
    run: (command: string, more: object = {}) => succeeded('Bash', { command, ...more }),
    stop: (alreadySentBack = false) => send({ hook_event_name: 'Stop', stop_hook_active: alreadySentBack }),
  }
}

const SENT_BACK = 2
const LET_GO = 0

describe('stopping after a change', () => {
  it('sends the AI back when code changed and no test ran, and names the file', () => {
    const session = newSession()
    session.write('/app/src/invoice.ts')
    const { status, stderr } = session.stop()
    assert.equal(status, SENT_BACK)
    assert.match(stderr, /invoice\.ts changed and no passing test run came after it/)
    assert.match(stderr, /needs a decision, or a change nobody asked for, leave it red/)
  })

  it('lets the AI stop once the tests have passed', () => {
    const session = newSession()
    session.write('/app/src/invoice.ts')
    session.run('npm test')
    assert.equal(session.stop().status, LET_GO)
  })

  it('sends the AI back when code changed again after the tests', () => {
    const session = newSession()
    session.write('/app/src/invoice.ts')
    session.run('npm test')
    session.write('/app/src/invoice.ts')
    assert.equal(session.stop().status, SENT_BACK)
  })

  it('sends the AI back once, then lets it go', () => {
    const session = newSession()
    session.write('/app/src/invoice.ts')
    assert.equal(session.stop().status, SENT_BACK)
    assert.equal(session.stop(true).status, LET_GO)
    assert.equal(session.stop().status, LET_GO)
  })

  it('lets the AI stop when only a document changed', () => {
    const session = newSession()
    session.write('/app/README.md')
    assert.equal(session.stop().status, LET_GO)
  })

  it('lets the AI stop when nothing changed', () => {
    assert.equal(newSession().stop().status, LET_GO)
  })

  it('keeps two sessions apart', () => {
    newSession().write('/app/src/invoice.ts')
    assert.equal(newSession().stop().status, LET_GO)
  })
})

describe('what counts as a test run', () => {
  const statusAfter = (command: string, more: object = {}, variables: Record<string, string> = {}) => {
    const session = newSession(variables)
    session.write('/app/src/invoice.ts')
    session.run(command, more)
    return session.stop().status
  }

  const testRuns = [
    'npm test',
    'npm run test:unit',
    'pnpm --filter api test',
    'yarn test --watch=false',
    'npx vitest run src/invoice.test.ts',
    'node --experimental-strip-types --test test/',
    'python -m pytest -q',
    'uv run pytest',
    'python manage.py test',
    'go test ./...',
    'cargo test',
    './mvnw -q verify',
    './gradlew :api:test',
    'dotnet test',
    'bundle exec rspec',
    'vendor/bin/phpunit',
    'make test',
    'cd api && CI=1 npm test',
    'cd api; npm test 2>&1',
    'npm test && npm run lint',
  ]
  for (const command of testRuns) {
    it(`accepts \`${command}\``, () => {
      assert.equal(statusAfter(command), LET_GO)
    })
  }

  const notTestRuns = [
    'npm install',
    'npm run build',
    'npm install test-helpers',
    'echo "npm test"',
    'npm test | tail -20',
    'npm test; ls',
    'npm test || true',
    'git commit -m "test: cover the invoice"',
  ]
  for (const command of notTestRuns) {
    it(`does not accept \`${command}\``, () => {
      assert.equal(statusAfter(command), SENT_BACK)
    })
  }

  it('does not accept tests started in the background, whose result is not known yet', () => {
    assert.equal(statusAfter('npm test', { run_in_background: true }), SENT_BACK)
  })

  it('accepts the command the team declares', () => {
    assert.equal(statusAfter('./ci/check.sh all', {}, { AI_KIT_TEST_COMMAND: './ci/check.sh' }), LET_GO)
  })
})

describe('when the hook cannot read its input', () => {
  it('lets the AI go', () => {
    const { status } = spawnSync(process.execPath, [hook], { input: '{ not json', encoding: 'utf8' })
    assert.equal(status, LET_GO)
  })
})

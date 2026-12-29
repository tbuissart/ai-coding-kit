// Checks on the workflow: what keeps it safe to drop into somebody else's repository.
// No YAML library here: the file is read as lines, and a block is what is indented deeper than its key.

import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { after, describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'

const file = resolve(dirname(fileURLToPath(import.meta.url)), '../templates/pull-request-checks.yml')
const lines = readFileSync(file, 'utf8').split(/\r?\n/)

function indentOf(line: string): number {
  return line.length - line.trimStart().length
}

function isComment(line: string): boolean {
  return line.trimStart().startsWith('#')
}

/** The lines of every block opened by a line that matches `opening`, one array per block. */
function blocksAfter(opening: RegExp): string[][] {
  const blocks: string[][] = []
  lines.forEach((line, index) => {
    if (!opening.test(line)) return
    const rest = lines.slice(index + 1)
    const end = rest.findIndex((next) => next.trim() !== '' && indentOf(next) <= indentOf(line))
    blocks.push(end === -1 ? rest : rest.slice(0, end))
  })
  return blocks
}

/** The content of a block: its lines without their indentation, blank lines and comments left out. */
function contentOf(block: string[]): string[] {
  return block.filter((line) => line.trim() !== '' && !isComment(line)).map((line) => line.trim())
}

const scripts = blocksAfter(/^\s*(- )?run: \|$/).map((block) => block.join('\n'))
const actions = lines.filter((line) => !isComment(line) && /\buses:/.test(line))
const yamlLines = lines.filter((line) => !isComment(line))

describe('the pull request workflow', () => {
  it('pins every action by a full commit, with its version beside it', () => {
    assert.ok(actions.length > 0, 'no action found: the test reads nothing')
    for (const action of actions) {
      assert.match(action, /uses: [\w.-]+\/[\w.-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+$/, action.trim())
    }
  })

  it('runs on pull_request only, never with the rights of the main branch', () => {
    assert.deepEqual(blocksAfter(/^on:$/).map(contentOf), [['pull_request:']])
  })

  it('gives its token the right to read the code and nothing else', () => {
    const permissions = yamlLines.filter((line) => /^\s*permissions:/.test(line))
    assert.deepEqual(permissions, ['permissions:'], 'one permissions block, for the whole workflow')
    assert.deepEqual(blocksAfter(/^permissions:$/).map(contentOf), [['contents: read']])
  })

  it('keeps no credential in the copy after each checkout', () => {
    const checkouts = actions.filter((action) => action.includes('actions/checkout@'))
    const kept = yamlLines.filter((line) => line.trim() === 'persist-credentials: false')
    assert.ok(checkouts.length > 0, 'no checkout found: the test reads nothing')
    assert.equal(kept.length, checkouts.length)
  })

  it('writes no workflow expression into a script', () => {
    assert.ok(scripts.length > 0, 'no script found: the test reads nothing')
    for (const script of scripts) {
      assert.ok(!script.includes('${{'), `an expression is written into a script:\n${script}`)
    }
  })

  it('checks the Gitleaks archive against a SHA-256 before unpacking it', () => {
    const install = scripts.find((script) => script.includes('tar -x'))
    assert.ok(install, 'no script unpacks an archive')
    const check = install.indexOf('echo "$GITLEAKS_SHA256  $RUNNER_TEMP/$archive" | sha256sum --check --strict')
    assert.ok(check !== -1, 'the archive is not checked against GITLEAKS_SHA256')
    assert.ok(check < install.indexOf('tar -x'), 'the archive is unpacked before it is checked')
  })

  it('pins the expected SHA-256 of the Gitleaks archive in the file itself', () => {
    const pinned = yamlLines.filter((line) => /^\s*GITLEAKS_SHA256: '[0-9a-f]{64}'$/.test(line))
    assert.equal(pinned.length, 1)
  })
})

// The step that looks for lockfiles, run for real on scratch repositories: what a pull request would get.
// Git for Windows ships the bash used on a Windows machine; the bash of System32 is another system's.
const gitBash = join(process.env.ProgramFiles ?? '', 'Git', 'bin', 'bash.exe')
const bash = process.platform === 'win32' ? gitBash : 'bash'
const noBash = process.platform === 'win32' && !existsSync(gitBash) ? 'Git Bash is not on this machine' : false

const detection = scripts.find((script) => script.includes('"$RUNNER_TEMP/lockfiles"') && script.includes('find '))
const scratch = mkdtempSync(join(tmpdir(), 'pull-request-checks-'))
let runs = 0

interface Detection {
  status: number | null
  /** What the developer reads: the log of the step, which also goes to the summary of the run. */
  log: string
  summary: string
  /** How many lockfiles the audit step is given, as the step tells the next ones. */
  count: string | undefined
}

/** Runs the detection step in a new repository that holds `files`, the way GitHub runs a step: bash -e. */
function detect(files: string[]): Detection {
  assert.ok(detection, 'no script looks for lockfiles')
  runs += 1
  const repository = join(scratch, `repository-${runs}`)
  const runnerTemp = join(scratch, `temp-${runs}`)
  mkdirSync(runnerTemp, { recursive: true })
  mkdirSync(repository, { recursive: true })
  for (const path of files) {
    mkdirSync(dirname(join(repository, path)), { recursive: true })
    writeFileSync(join(repository, path), '{}')
  }
  const forBash = (path: string): string => path.replaceAll('\\', '/')
  const summary = join(runnerTemp, 'summary')
  const output = join(runnerTemp, 'output')
  writeFileSync(summary, '')
  writeFileSync(output, '')
  const run = spawnSync(bash, ['-e', '-c', detection], {
    cwd: repository,
    encoding: 'utf8',
    env: {
      ...process.env,
      RUNNER_TEMP: forBash(runnerTemp),
      GITHUB_STEP_SUMMARY: forBash(summary),
      GITHUB_OUTPUT: forBash(output),
    },
  })
  return {
    status: run.status,
    log: run.stdout,
    summary: readFileSync(summary, 'utf8'),
    count: /^count=(\d+)$/m.exec(readFileSync(output, 'utf8'))?.[1],
  }
}

describe('the step that looks for lockfiles', { skip: noBash }, () => {
  after(() => {
    rmSync(scratch, { recursive: true, force: true })
  })

  it('passes a repository with no JavaScript project, and says nothing was checked', () => {
    const run = detect(['README.md'])
    assert.equal(run.status, 0)
    assert.equal(run.count, '0')
    assert.match(run.summary, /no dependency was checked/)
  })

  it('hands a lockfile at the root to the audit', () => {
    const run = detect(['package.json', 'package-lock.json'])
    assert.equal(run.status, 0)
    assert.equal(run.count, '1')
    assert.equal(run.summary, '')
  })

  it('hands every lockfile to the audit when the projects sit in folders', () => {
    const run = detect(['frontend/package.json', 'frontend/package-lock.json', 'api/package.json', 'api/yarn.lock'])
    assert.equal(run.status, 0)
    assert.equal(run.count, '2')
  })

  it('fails when a package.json has no lockfile, names it and says what to do', () => {
    const run = detect(['package.json'])
    assert.equal(run.status, 1)
    assert.match(run.log, /No lockfile for \.\/package\.json/)
    assert.match(run.summary, /run your package manager's install/)
  })

  it('fails when one folder has its lockfile and another has none', () => {
    const run = detect(['frontend/package.json', 'frontend/pnpm-lock.yaml', 'api/package.json'])
    assert.equal(run.status, 1)
    assert.match(run.log, /No lockfile for \.\/api\/package\.json/)
    assert.doesNotMatch(run.log, /frontend/)
  })

  it('takes the lockfile of a workspace for the package.json files below it', () => {
    const run = detect(['package.json', 'pnpm-lock.yaml', 'packages/app/package.json'])
    assert.equal(run.status, 0)
    assert.equal(run.count, '1')
  })

  it('does not take the lockfile of a folder beside for a package.json', () => {
    const run = detect(['app/package.json', 'app/package-lock.json', 'app-admin/package.json'])
    assert.equal(run.status, 1)
    assert.match(run.log, /for \.\/app-admin\/package\.json/)
  })

  it('leaves installed packages out, their package.json and their lockfiles', () => {
    const run = detect([
      'package.json',
      'package-lock.json',
      'node_modules/left/package.json',
      'node_modules/right/yarn.lock',
    ])
    assert.equal(run.status, 0)
    assert.equal(run.count, '1')
  })
})

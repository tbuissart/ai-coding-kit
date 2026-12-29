#!/usr/bin/env node
// command-guard.mjs: a guard for Claude Code. It runs before each tool call (a PreToolUse hook) and refuses the
// few actions that cannot be undone or that leak a secret. One file, Node 20 or later, no dependency.
//
// It refuses:
//   - reading, editing or naming in a shell command a secrets file: .env, .env.local, *.pem, *.key, *.p12, *.pfx,
//     id_rsa and the other SSH private keys, credentials.json (.env.example and .env.sample stay allowed);
//   - git push to main or master (named in the command, or a bare push while on that branch), and any force push;
//   - switching Git's own guards off: --no-verify, core.hooksPath, commit.gpgsign=false, --no-gpg-sign;
//   - rm -r, Remove-Item -Recurse and rd /s on the project folder, a .git folder, your home folder, a disk root,
//     or any folder that contains one of them.
// Everything else passes. If the guard itself fails (unreadable input, a bug), the command passes too.
//
// It does not: understand a whole shell. It reads the command as text, so a script, an alias, a variable that
// holds a path, `find -delete` or an encoded command get around it. It catches mistakes, not a determined detour.
// A search over a whole folder (Grep, grep -r) still reads the secrets files in it. And a word that only looks like
// a key file is refused too (`echo event.key`), except the pattern of a search tool (`grep event.key src`) and a
// property in code (`node -e "..."`, a here-document), where only a quoted name is taken for a file.
//
// The kit installs it (hooks/hooks.json). To use it alone, copy this file to .claude/hooks/ and declare it as a
// PreToolUse hook in .claude/settings.json (Claude Code 2.1.139 or later: an older version does not read `args`,
// runs `node` alone and refuses nothing).

import { execFileSync } from 'node:child_process'
import { homedir } from 'node:os'
import { parse, resolve, sep } from 'node:path'

const WINDOWS = process.platform === 'win32'
const MAIN_BRANCHES = ['main', 'master']
const READABLE_ENV_FILES = ['.env.example', '.env.sample']
const SECRET_NAME = /^(\.env([._-].*)?|.*\.(pem|key|p12|pfx)|id_(rsa|dsa|ecdsa|ed25519)|credentials\.json)$/
const DELETE_COMMANDS = ['rm', 'rmdir', 'rd', 'del', 'erase', 'ri', 'remove-item']
const SEARCH_TOOLS = ['grep', 'egrep', 'fgrep', 'rg', 'jq', 'sed', 'awk']
// `event.key` in code is a property. A file name stands between quotes there, or after a slash: `'certs/server.key'`.
const KEY_PROPERTY = /(?<![\w$."'`/\\-])[A-Za-z_$][\w$]*(\??\.[\w$]+)*\??\.key\b(?![\w."'`/\\-])/g
const HERE_DOCUMENT = /^(.*<<-?[ ]*(["']?)(\w+)\2.*\n)([\s\S]*?\n)(?=\s*\3[ ]*$)/gm
const RUNS_A_SHELL = /\b(ba|z|da|k)?sh\b|\bpwsh\b|\bpowershell\b/
const INLINE_CODE = /\b(node|bun|python3?|ruby|perl)\s+(-\S+\s+)*(-p?[epc]|--eval|--print)\s+("(\\.|[^"\\])*"|'[^']*')/g
// A Git setting written to switch a guard off: `git config core.hooksPath /dev/null`, `git -c commit.gpgsign=false`.
const GUARD_OFF = /(-c|config) .*(core\.hookspath[= ]\S|commit\.gpgsign[= ](false|0|no|off))|unset\S* core\.hookspath/i
// Short flags of `git commit` grouped around -n (--no-verify), none taking a value but the last: `git commit -anm`.
const COMMIT_FLAGS_WITH_N = /^-[aeiopqsvz]*n[aeinopqsvz]*[mF]?$/

// What the AI reads after a refusal: what was refused, then for each rule why, and what to do instead.
const ADVICE = {
  secret: ['its content would go into the conversation with the AI, and from there into a log or a commit',
    'read .env.example to know which variables are expected; the person reads or edits this file themselves'],
  delete: ['a recursive delete skips the recycle bin, nothing can be recovered',
    'delete one specific subfolder (node_modules, dist), or let the person do it themselves'],
  guards: ['the team put these checks there, and a commit that skips them goes out unverified',
    'fix what the check reports, then run the command again without this option'],
  force: ["it overwrites the history of the remote repository, and other people's work with it",
    'push a new commit; if a rewrite is really wanted, the person runs the command themselves'],
  main: ['the main branch is the one the team ships, nothing reaches it without a review',
    'create a working branch, push the commits to it, then open a pull request'],
}
const refusal = (what, rule) => `Refused: ${what}.\nWhy: ${ADVICE[rule][0]}.\nInstead: ${ADVICE[rule][1]}.`
const refuseSecret = (path) => refusal(`"${lastSegment(path)}" is a secrets file`, 'secret')
const lastSegment = (path) => path.split(/[\\/]/).filter(Boolean).pop() ?? ''

function isSecretFile(path) {
  // Windows opens `.env.` and `.env ` as `.env`, and `cat .env*` reaches it too.
  const name = lastSegment(path).toLowerCase().replace(/[.*? ]+$/, '')
  return SECRET_NAME.test(name) && !READABLE_ENV_FILES.includes(name)
}

// Takes the `.key` properties out of the code a command carries. The text of a here-document given to a shell stays:
// there, `cat server.key` does open a file.
function withoutKeyProperties(commandLine) {
  const clean = (code) => code.replace(KEY_PROPERTY, 'property')
  return commandLine
    .replace(HERE_DOCUMENT, (all, opening, _quote, _end, body) =>
      RUNS_A_SHELL.test(opening) ? all : opening + clean(body),
    )
    .replace(INLINE_CODE, clean)
}

// Splits a command line into simple commands, each a list of words. Quotes group a word, then are dropped.
function simpleCommands(commandLine) {
  const commands = [[]]
  for (const token of commandLine.match(/(?:"[^"]*"|'[^']*'|[^\s"';|&])+|[;|&\n]+/g) ?? []) {
    if (/^[;|&\n]/.test(token)) commands.push([])
    else commands.at(-1).push(token.replace(/["']/g, ''))
  }
  return commands.filter((words) => words.length > 0)
}

// The program a simple command runs, without `sudo`, `VAR=value`, its folder or `.exe`, and its arguments.
function program(words) {
  const start = words.findIndex((word) => word !== 'sudo' && !/^\w+=/.test(word))
  if (start < 0) return { name: '', args: [] }
  const name = lastSegment(words[start].replace(/^[$({`]+/, '')).toLowerCase().replace(/\.exe$/, '')
  return { name, args: words.slice(start + 1) }
}

// The absolute path a shell would open: `~`, the home and project variables and the drives of Git Bash (`/c/...`)
// resolved, a trailing `*` dropped. A variable this guard does not know counts as empty, as in `rm -rf "$DIR/"`.
// Null when nothing is left.
function absolutePath(target, dir, projectRoot) {
  const known = { HOME: homedir(), USERPROFILE: homedir(), PWD: dir, CLAUDE_PROJECT_DIR: projectRoot }
  let path = (target.replace(/\*+$/, '') || '.')
    .replace(/\$\(pwd\)|`pwd`/g, dir)
    .replace(/\$\{?(?:env:)?(\w+)\}?|%(\w+)%/gi, (_, name, cmdName) => known[(name ?? cmdName).toUpperCase()] ?? '')
    .replace(/^~(?=$|[\\/])/, homedir())
  if (WINDOWS) path = path.replace(/^\/([a-z])(?=\/|$)/i, '$1:/')
  return path === '' ? null : resolve(dir, path)
}

// True when deleting `path` takes `folder` with it: the folder itself, or a folder that contains it.
function takesAway(path, folder) {
  const [outer, inner] = WINDOWS ? [path.toLowerCase(), folder.toLowerCase()] : [path, folder]
  return inner === outer || inner.startsWith(outer.endsWith(sep) ? outer : outer + sep)
}

function checkDelete(args, dir, projectRoot) {
  const recursive = args.some(
    (arg) => /^(-[rfidv]*r[rfidv]*|--recursive|\/s)$/i.test(arg) || /^-rec?u?r?s?e?$/i.test(arg),
  )
  if (!recursive) return null
  const targets = args.filter((arg) => !arg.startsWith('-') && !/^\/[sq]$/i.test(arg)).flatMap((arg) => arg.split(','))
  for (const target of targets.filter(Boolean)) {
    const path = absolutePath(target, dir, projectRoot)
    if (path === null) continue
    const lost =
      (parse(path).root === path && 'a whole disk') ||
      (takesAway(path, homedir()) && 'the home folder') ||
      (takesAway(path, resolve(projectRoot)) && 'the whole project') ||
      (lastSegment(path) === '.git' && "the project's Git history")
    if (lost) return refusal(`deleting "${target}" would take ${lost} with it`, 'delete')
  }
  return null
}

// '' when the branch is unknown (not a Git folder, Git missing, detached HEAD): on purpose, the push then passes.
function currentBranch(dir) {
  try {
    const options = { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 5000 }
    return execFileSync('git', ['symbolic-ref', '--short', 'HEAD'], options).trim()
  } catch {
    return ''
  }
}

function checkGit(words, dir, projectRoot) {
  // The word after -m or --message is a commit message, not a command: `git commit -m "docs: explain core.hooksPath"`.
  const args = words.filter((arg, at) => !/^(-[a-z]*m|--message) | --message=/.test(`${words[at - 1] ?? ''} ${arg}`))
  // Global options come before the subcommand: `git -C other/folder -c key=value push`.
  const first = args.findIndex((arg, at) => !arg.startsWith('-') && !['-C', '-c'].includes(args[at - 1]))
  const [subcommand, ...rest] = first < 0 ? [] : args.slice(first)
  const elsewhere = args.indexOf('-C')
  const gitDir = (elsewhere >= 0 && absolutePath(args[elsewhere + 1] ?? '.', dir, projectRoot)) || dir
  const skipsGuards =
    args.includes('--no-verify') ||
    args.includes('--no-gpg-sign') ||
    GUARD_OFF.test(args.join(' ')) ||
    (subcommand === 'commit' && rest.some((arg) => COMMIT_FLAGS_WITH_N.test(arg)))
  if (skipsGuards) return refusal("the command switches off one of Git's guards (hooks or signing)", 'guards')
  if (subcommand !== 'push') return null
  const forced = rest.some((arg) => /^(--force|-[a-z]*f[a-z]*$|\+)/i.test(arg))
  if (forced) return refusal('a forced push (git push --force)', 'force')
  // The first word is the remote's name, the others say what is sent where: `git push origin feature:main`.
  const [, ...refs] = rest.filter((arg) => !arg.startsWith('-'))
  const destinations = refs.map((ref) => ref.split(':').pop().replace(/^refs\/heads\//, ''))
  // A push that names no branch sends the current one, except with --tags or --delete: no commit goes to it.
  if (destinations.length === 0 && !rest.some((arg) => ['--tags', '--delete'].includes(arg))) destinations.push('HEAD')
  if (rest.includes('--all') || rest.includes('--mirror')) destinations.push(MAIN_BRANCHES[0])
  const branch = destinations
    .map((destination) => (destination === 'HEAD' ? currentBranch(gitDir) : destination))
    .find((destination) => MAIN_BRANCHES.includes(destination))
  return branch === undefined ? null : refusal(`a direct push to the ${branch} branch`, 'main')
}

function checkShell(commandLine, cwd, projectRoot) {
  let dir = cwd
  for (const words of simpleCommands(withoutKeyProperties(commandLine))) {
    const { name, args } = program(words)
    // The first argument of a search tool that is not an option is its pattern: text, not a file to open.
    const pattern = SEARCH_TOOLS.includes(name) ? args.find((arg) => !arg.startsWith('-')) : undefined
    // A file name can be glued to an option or a redirection: `--file=.env`, `cat<.env`.
    const names = words.filter((word) => word !== pattern).flatMap((word) => word.split(/[=<>,:(){}`]/))
    const secret = names.find(isSecretFile)
    if (secret !== undefined) return refuseSecret(secret)
    const moves = /^(cd|pushd|sl|set-location)$/.test(name) && args.length > 0
    if (moves) dir = absolutePath(args[0], dir, projectRoot) ?? dir
    const refused =
      (name === 'git' && checkGit(args, dir, projectRoot)) ||
      (DELETE_COMMANDS.includes(name) && checkDelete(args, dir, projectRoot))
    if (refused) return refused
  }
  return null
}

// Reads the hook's JSON on stdin and returns the refusal, or null when the tool call may go on.
async function judge() {
  process.stdin.setEncoding('utf8')
  let input = ''
  for await (const chunk of process.stdin) input += chunk
  const { tool_name: tool, tool_input: toolInput = {}, cwd = process.cwd() } = JSON.parse(input)
  const projectRoot = process.env.CLAUDE_PROJECT_DIR || cwd
  if (['Bash', 'PowerShell'].includes(tool)) return checkShell(String(toolInput.command ?? ''), cwd, projectRoot)
  const targets = [toolInput.file_path, toolInput.notebook_path, toolInput.path, toolInput.glob]
  const secret = targets.find((target) => typeof target === 'string' && isSecretFile(target))
  return secret === undefined ? null : refuseSecret(secret)
}

try {
  const refused = await judge()
  if (refused) {
    // Exit code 2 blocks the tool call, and Claude Code hands this text to the AI as the reason.
    process.stderr.write(`${refused}\n`)
    process.exitCode = 2
  }
} catch {
  // A guard never blocks work by its own bug: on any internal error the command passes.
}

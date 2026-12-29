// Proof of the two-accounts test: it is run as a developer would run it, with
// `node --test` in a separate process, against a small invoice server started here, once leaky and once correct.

import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { type AddressInfo } from 'node:net'
import { dirname, resolve } from 'node:path'
import { describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const resource = resolve(here, '../templates/tenant-isolation.test.mjs')

/**
 * How the invoice server treats a request for an invoice of account A:
 * - correct: only account A gets it, anyone else gets a bare 404;
 * - leaky: any signed-in account gets it, the flaw the test looks for;
 * - open: nobody has to sign in;
 * - chatty: account B is refused, but the refusal quotes the invoice;
 * - hiding: leaky, and a visitor who is not signed in gets a 404 that hides the address instead of a 401;
 * - unauthorizing: account B is answered 401, as if it were not signed in.
 * An account always gets its own invoice.
 */
type Behaviour = 'correct' | 'leaky' | 'open' | 'chatty' | 'hiding' | 'unauthorizing'

interface Received {
  method: string
  path: string
}

const INVOICE = { id: 1042, owner: 'a', customer: 'Smith Bakery', total: 1280 }
const INVOICE_PATH = '/invoices/1042'
const INVOICE_OF_B_PATH = '/invoices/2077'
const INVOICES = new Map([
  [INVOICE_PATH, INVOICE],
  [INVOICE_OF_B_PATH, { id: 2077, owner: 'b', customer: 'Miller Garage', total: 640 }],
])
const ACCOUNTS = new Map([
  ['Bearer token-a', 'a'],
  ['Bearer token-b', 'b'],
  ['session=cookie-a', 'a'],
  ['session=cookie-b', 'b'],
])

function answer(behaviour: Behaviour, request: IncomingMessage): { status: number; body: unknown } {
  const account = ACCOUNTS.get(request.headers.authorization ?? request.headers.cookie ?? '')
  const invoice = INVOICES.get(request.url ?? '')
  const shared = behaviour === 'leaky' || behaviour === 'hiding' || behaviour === 'open'
  if (invoice === undefined) return { status: 404, body: { error: 'not found' } }
  if (account === undefined && behaviour === 'hiding') return { status: 404, body: { error: 'not found' } }
  if (account === undefined && behaviour !== 'open') return { status: 401, body: { error: 'sign in' } }
  if (account === invoice.owner || shared) return { status: 200, body: invoice }
  if (behaviour === 'unauthorizing') return { status: 401, body: { error: 'sign in' } }
  if (behaviour === 'chatty') return { status: 403, body: { error: `invoice of ${INVOICE.customer}` } }
  return { status: 404, body: { error: 'not found' } }
}

interface Run {
  code: number
  output: string
  received: Received[]
}

/** Runs the resource against a server of the given behaviour and returns its exit code, its output and what it sent. */
async function runAgainst(behaviour: Behaviour, variables: Record<string, string>): Promise<Run> {
  const received: Received[] = []
  const server = createServer((request: IncomingMessage, response: ServerResponse) => {
    received.push({ method: request.method ?? '', path: request.url ?? '' })
    const { status, body } = answer(behaviour, request)
    response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body))
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  const { port } = server.address() as AddressInfo
  try {
    const result = await run({ ISOLATION_BASE_URL: `http://127.0.0.1:${port}`, ...variables })
    return { ...result, received }
  } finally {
    await new Promise((done) => server.close(done))
  }
}

/**
 * Runs the resource with these variables only: neither the developer's own ISOLATION_ variables nor the marker that
 * tells a `node --test` it runs inside another one reach it.
 */
function run(variables: Record<string, string>): Promise<{ code: number; output: string }> {
  const env = { PATH: process.env['PATH'], SystemRoot: process.env['SystemRoot'], ...variables }
  return new Promise((done) => {
    execFile(process.execPath, ['--test', '--test-reporter=spec', resource], { env }, (error, stdout, stderr) => {
      // A failed run exits with 1; anything else that stops the process counts as a failure too.
      done({ code: error === null ? 0 : 1, output: stdout + stderr })
    })
  })
}

const B_OWN = { ISOLATION_B_OWN_PATH: INVOICE_OF_B_PATH }
const TOKENS = { ISOLATION_A_TOKEN: 'token-a', ISOLATION_B_TOKEN: 'token-b', ...B_OWN }
const addresses = (...list: object[]): Record<string, string> => ({ ISOLATION_ADDRESSES: JSON.stringify(list) })
const READ = addresses({ path: INVOICE_PATH, marker: INVOICE.customer })
const WRITE = addresses({ method: 'PUT', path: INVOICE_PATH, body: { total: 0 } })

describe('the two-accounts test', () => {
  it('fails on a server where account B reads the invoice of account A, and names the address', async () => {
    const { code, output } = await runAgainst('leaky', { ...TOKENS, ...READ })
    assert.notEqual(code, 0, output)
    assert.match(output, /LEAK: account B can read GET \/invoices\/1042, which belongs to account A/)
  })

  it('passes on a server that refuses account B and the visitor who is not signed in', async () => {
    const { code, output } = await runAgainst('correct', { ...TOKENS, ...READ })
    assert.equal(code, 0, output)
  })

  it('signs the accounts in by cookie when no token is given', async () => {
    const cookies = { ISOLATION_A_COOKIE: 'session=cookie-a', ISOLATION_B_COOKIE: 'session=cookie-b' }
    const { code, output } = await runAgainst('correct', { ...cookies, ...B_OWN, ...READ })
    assert.equal(code, 0, output)
  })

  it('fails when the address is readable without signing in', async () => {
    const { code, output } = await runAgainst('open', { ...TOKENS, ...READ })
    assert.notEqual(code, 0, output)
    assert.match(output, /LEAK: without signing in, anyone can read GET \/invoices\/1042/)
  })

  it('fails when the refusal made to account B quotes the data of account A', async () => {
    const { code, output } = await runAgainst('chatty', { ...TOKENS, ...READ })
    assert.notEqual(code, 0, output)
    assert.match(output, /account B is refused on GET \/invoices\/1042 \(answer 403\), but the answer contains/)
  })

  it('fails when account A itself does not get the address, so a wrong address cannot pass', async () => {
    const { code, output } = await runAgainst('correct', { ...TOKENS, ...addresses({ path: '/invoices/9999' }) })
    assert.notEqual(code, 0, output)
    assert.match(output, /Account A does not get GET \/invoices\/9999/)
  })

  it('refuses to run without configuration and sends nothing', async () => {
    const { code, output, received } = await runAgainst('correct', { ISOLATION_BASE_URL: '' })
    assert.notEqual(code, 0, output)
    assert.match(output, /The test sent nothing, the configuration is incomplete/)
    assert.match(output, /ISOLATION_BASE_URL is missing/)
    assert.deepEqual(received, [])
  })

  it('refuses to run when an account has no credential', async () => {
    const { code, output, received } = await runAgainst('correct', { ISOLATION_A_TOKEN: 'token-a', ...B_OWN, ...READ })
    assert.notEqual(code, 0, output)
    assert.match(output, /Account B has no credential/)
    assert.deepEqual(received, [])
  })

  it('refuses to run without an address that belongs to account B and sends nothing', async () => {
    const accounts = { ISOLATION_A_TOKEN: 'token-a', ISOLATION_B_TOKEN: 'token-b' }
    const { code, output, received } = await runAgainst('correct', { ...accounts, ...READ })
    assert.notEqual(code, 0, output)
    assert.match(output, /The test sent nothing, the configuration is incomplete/)
    assert.match(output, /No address of account B/)
    assert.deepEqual(received, [])
  })

  it('fails when the credential of account B is not valid, on a leaky server that answers it 404', async () => {
    const { code, output } = await runAgainst('hiding', { ...TOKENS, ISOLATION_B_TOKEN: 'expired', ...READ })
    assert.notEqual(code, 0, output)
    assert.match(output, /Account B is not signed in: its own address \/invoices\/2077 answers 404/)
  })

  it('reports a 401 answered to account B on the address of account A as a missing sign-in, not a leak', async () => {
    const { code, output } = await runAgainst('unauthorizing', { ...TOKENS, ...READ })
    assert.notEqual(code, 0, output)
    assert.match(output, /Account B is not signed in: the server answers it 401 on GET \/invoices\/1042/)
    assert.doesNotMatch(output, /LEAK/)
  })

  it('refuses an address that leads to another server and sends nothing', async () => {
    const elsewhere = addresses({ path: '//127.0.0.1:1/invoices/1042' }, { path: '/\\127.0.0.1:1/invoices/1042' })
    const { code, output, received } = await runAgainst('correct', { ...TOKENS, ...elsewhere })
    assert.notEqual(code, 0, output)
    assert.match(output, /The test sent nothing, the configuration is incomplete/)
    assert.match(output, /\/\/127\.0\.0\.1:1\/invoices\/1042 leads to another server/)
    assert.match(output, /\/\\127\.0\.0\.1:1\/invoices\/1042 leads to another server/)
    assert.deepEqual(received, [])
  })

  it('refuses an address of account B that leads to another server and sends nothing', async () => {
    const elsewhere = { ISOLATION_B_OWN_PATH: '//127.0.0.1:1/invoices/2077' }
    const { code, output, received } = await runAgainst('correct', { ...TOKENS, ...elsewhere, ...READ })
    assert.notEqual(code, 0, output)
    assert.match(output, /\/\/127\.0\.0\.1:1\/invoices\/2077 leads to another server/)
    assert.deepEqual(received, [])
  })

  it('refuses a server that is not on this machine unless a variable allows it', async () => {
    const { code, output } = await run({ ...TOKENS, ...READ, ISOLATION_BASE_URL: 'https://app.example.com' })
    assert.notEqual(code, 0, output)
    assert.match(output, /app\.example\.com is not this machine/)
  })

  it('sends no write request unless a variable allows it', async () => {
    const { output, received } = await runAgainst('leaky', { ...TOKENS, ...WRITE })
    assert.deepEqual(received, [])
    assert.match(output, /ISOLATION_ALLOW_WRITES=1 to allow it/)
  })

  it('fails on a server where account B changes the invoice of account A, once writes are allowed', async () => {
    const { code, output } = await runAgainst('leaky', { ...TOKENS, ...WRITE, ISOLATION_ALLOW_WRITES: '1' })
    assert.notEqual(code, 0, output)
    assert.match(output, /LEAK: account B can change PUT \/invoices\/1042/)
  })
})

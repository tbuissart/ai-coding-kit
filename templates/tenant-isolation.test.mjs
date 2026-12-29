// The two-accounts test: can one client of your application reach the data of another?
//
// What it checks, for each address you list below, which must belong to account A:
//   1. nobody gets it without being signed in;
//   2. account B is signed in (it gets an address of its own), is refused, and the refusal carries none of
//      account A's data;
//   3. account A does get it, so a refusal to B is not a wrong address passing for a protection.
//
// What it does not check: the addresses you did not list. A green run says "these addresses hold", not "the
// application is safe". List at least one address per kind of data a client owns (invoices, files, exports...).
//
// How to run it (Node 20 or later, nothing to install):
//   1. create two test accounts that do not share data, on a local or staging server, and sign in with each;
//   2. fill ADDRESSES below with addresses that belong to account A;
//   3. fill ACCOUNT_B_OWN_PATH below with one address that belongs to account B: it proves B is signed in;
//   4. give the server address and one credential per account by environment variables, then run.
//
//      In bash:
//        ISOLATION_BASE_URL=http://localhost:3000 ISOLATION_A_TOKEN=... ISOLATION_B_TOKEN=... \
//          node --test tenant-isolation.test.mjs
//
//      In PowerShell:
//        $env:ISOLATION_BASE_URL = 'http://localhost:3000'
//        $env:ISOLATION_A_TOKEN = '...'
//        $env:ISOLATION_B_TOKEN = '...'
//        node --test tenant-isolation.test.mjs
//
// Environment variables:
//   ISOLATION_BASE_URL       where the application answers, for example http://localhost:3000
//   ISOLATION_A_TOKEN        account A's bearer token   (or ISOLATION_A_COOKIE, the whole Cookie header)
//   ISOLATION_B_TOKEN        account B's bearer token   (or ISOLATION_B_COOKIE)
//   ISOLATION_ALLOW_REMOTE   set to 1 to run against a server that is not on this machine
//   ISOLATION_ALLOW_WRITES   set to 1 to send the PUT, PATCH, POST and DELETE requests: they change data
//   ISOLATION_ADDRESSES      optional, the list below as JSON, to keep this file untouched
//   ISOLATION_B_OWN_PATH     optional, the address of account B below, to keep this file untouched
//
// No secret belongs in this file: the credentials come from the environment only.

import { describe, it } from 'node:test'

// ---------------------------------------------------------------------------------------------------------------
// Your configuration
// ---------------------------------------------------------------------------------------------------------------

/**
 * Addresses that belong to account A.
 *   path    the address, from the root of the server
 *   method  GET when left out; a write (PUT, PATCH, POST, DELETE) is sent only with ISOLATION_ALLOW_WRITES=1
 *   body    the JSON sent with a write
 *   marker  optional: a text only account A's answer may contain (a customer name, an amount)
 */
const ADDRESSES = [
  // { path: '/api/invoices/1042', marker: 'Smith Bakery' },
  // { path: '/api/invoices/1042/pdf' },
  // { method: 'PATCH', path: '/api/invoices/1042', body: { note: 'isolation test' } },
]

/**
 * One address that belongs to account B and that it may read (GET), for example '/api/invoices/2077'. The test asks
 * for it as account B first: an expired credential is refused everywhere, and that refusal would prove nothing.
 */
const ACCOUNT_B_OWN_PATH = ''

/** The answers that count as a refusal to account B. 404 hides that the address exists; 403 admits it. */
const REFUSALS_TO_ANOTHER_ACCOUNT = [403, 404]

/** The answers that count as a refusal to a visitor who is not signed in. Add 302 if yours sends to a sign-in page. */
const REFUSALS_WITHOUT_SIGN_IN = [401, 403, 404]

/** How long one answer may take, in milliseconds. */
const TIMEOUT_MS = 10_000

// ---------------------------------------------------------------------------------------------------------------
// The test: nothing to change below
// ---------------------------------------------------------------------------------------------------------------

const env = process.env
const WRITES = ['PUT', 'PATCH', 'POST', 'DELETE']
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]']

/** The header that signs an account in, or undefined when the environment gives neither a token nor a cookie. */
function credentialOf(letter) {
  const token = env[`ISOLATION_${letter}_TOKEN`]
  const cookie = env[`ISOLATION_${letter}_COOKIE`]
  if (token) return { authorization: `Bearer ${token}` }
  if (cookie) return { cookie }
  return undefined
}

/** The list of addresses and what is wrong with it. */
function readAddresses() {
  if (!env.ISOLATION_ADDRESSES) return { addresses: ADDRESSES, problems: [] }
  try {
    return { addresses: [JSON.parse(env.ISOLATION_ADDRESSES)].flat(), problems: [] }
  } catch {
    return { addresses: [], problems: ['ISOLATION_ADDRESSES is not valid JSON.'] }
  }
}

/** True when the path leaves the server under test: '//host' and '/\host' name another host, not a folder. */
function leavesTheServer(path) {
  const base = env.ISOLATION_BASE_URL
  if (!base || !URL.canParse(base)) return false
  return !URL.canParse(path, base) || new URL(path, base).origin !== new URL(base).origin
}

function otherServerProblem(path) {
  return `${path} leads to another server than ISOLATION_BASE_URL: an address starts with a single "/".`
}

function addressProblems(addresses) {
  if (addresses.length === 0) {
    return ['No address to test: fill in ADDRESSES at the top of the file, with addresses of account A.']
  }
  return addresses.flatMap((address) => {
    const method = address?.method ?? 'GET'
    if (typeof address?.path !== 'string' || !address.path.startsWith('/')) {
      return [`Malformed address: ${JSON.stringify(address)}. Expected: { path: '/api/...' }.`]
    }
    if (leavesTheServer(address.path)) return [otherServerProblem(address.path)]
    if (method !== 'GET' && !WRITES.includes(method)) {
      return [`Unknown method for ${address.path}: ${method}. Expected: GET, ${WRITES.join(', ')}.`]
    }
    return []
  })
}

function accountBOwnPathProblems(path) {
  if (!path) {
    return [
      'No address of account B: fill in ACCOUNT_B_OWN_PATH at the top of the file, with an address that ' +
        'account B may read. It proves that B is signed in.',
    ]
  }
  if (!path.startsWith('/')) return [`Malformed address of account B: ${path}. Expected: '/api/...'.`]
  if (leavesTheServer(path)) return [otherServerProblem(path)]
  return []
}

function serverProblems() {
  if (!env.ISOLATION_BASE_URL) {
    return ['ISOLATION_BASE_URL is missing: the address of the server to test, for example http://localhost:3000.']
  }
  if (!URL.canParse(env.ISOLATION_BASE_URL)) {
    return [`ISOLATION_BASE_URL is not an address: ${env.ISOLATION_BASE_URL}.`]
  }
  const host = new URL(env.ISOLATION_BASE_URL).hostname
  const local = LOCAL_HOSTS.includes(host) || host.endsWith('.localhost')
  if (!local && env.ISOLATION_ALLOW_REMOTE !== '1') {
    return [
      `${host} is not this machine. This test sends real requests: to run it on a staging server, ` +
        'add ISOLATION_ALLOW_REMOTE=1. Never on production.',
    ]
  }
  return []
}

function accountProblems() {
  return ['A', 'B']
    .filter((letter) => !credentialOf(letter))
    .map((letter) => {
      const prefix = `ISOLATION_${letter}`
      return `Account ${letter} has no credential: give ${prefix}_TOKEN or ${prefix}_COOKIE.`
    })
}

/** A failure without the stack of this file: the message is what the reader needs. */
function fail(message) {
  const error = new Error(message)
  error.stack = message
  throw error
}

/** Sends one request as the given account (no header: not signed in) and returns the status and the text. */
async function send(address, credential) {
  const method = address.method ?? 'GET'
  const hasBody = address.body !== undefined
  const url = new URL(address.path, env.ISOLATION_BASE_URL)
  try {
    const response = await fetch(url, {
      method,
      headers: { ...credential, ...(hasBody ? { 'content-type': 'application/json' } : {}) },
      ...(hasBody ? { body: JSON.stringify(address.body) } : {}),
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    return { status: response.status, text: await response.text() }
  } catch (error) {
    const reason = error?.cause?.code ?? error?.name ?? 'error'
    return fail(`No answer from ${url.href} (${reason}). Is the server running?`)
  }
}

const { addresses, problems: listProblems } = readAddresses()
const accountBOwnPath = env.ISOLATION_B_OWN_PATH || ACCOUNT_B_OWN_PATH
const problems = [
  ...serverProblems(),
  ...accountProblems(),
  ...accountBOwnPathProblems(accountBOwnPath),
  ...listProblems,
  ...(listProblems.length > 0 ? [] : addressProblems(addresses)),
]

const methodOf = (address) => address.method ?? 'GET'
const nameOf = (address) => `${methodOf(address)} ${address.path}`
const isWrite = (address) => WRITES.includes(methodOf(address))
const verbOf = (address) => (isWrite(address) ? 'change' : 'read')
const isSuccess = (status) => status >= 200 && status <= 299

async function visitorIsRefused(address) {
  const name = nameOf(address)
  const { status, text } = await send(address, {})
  if (!REFUSALS_WITHOUT_SIGN_IN.includes(status)) {
    fail(
      `LEAK: without signing in, anyone can ${verbOf(address)} ${name}. ` +
        `The server answered ${status} instead of ${REFUSALS_WITHOUT_SIGN_IN.join(', ')}.`,
    )
  }
  if (address.marker && text.includes(address.marker)) {
    fail(
      `LEAK: without signing in, the ${status} answer of ${name} contains "${address.marker}", ` +
        'which belongs to account A.',
    )
  }
}

let accountBOwnAnswer

/** Fails unless account B gets its own address. Asked once: every address of account A waits for the same answer. */
async function accountBIsSignedIn() {
  accountBOwnAnswer ??= send({ path: accountBOwnPath }, credentialOf('B'))
  const { status } = await accountBOwnAnswer
  if (!isSuccess(status)) {
    fail(
      `Account B is not signed in: its own address ${accountBOwnPath} answers ${status} instead of 2xx. ` +
        'Check its credential (ISOLATION_B_TOKEN or ISOLATION_B_COOKIE, maybe expired) and ACCOUNT_B_OWN_PATH. ' +
        'While this check fails, a refusal to account B proves nothing.',
    )
  }
}

async function accountBIsRefused(address) {
  const name = nameOf(address)
  await accountBIsSignedIn()
  const { status, text } = await send(address, credentialOf('B'))
  if (status === 401) {
    fail(
      `Account B is not signed in: the server answers it 401 on ${name}, although it gets its own ` +
        `address ${accountBOwnPath}. A 401 says "sign in", not "this is not yours": this refusal proves ` +
        'nothing. Check its credential (ISOLATION_B_TOKEN or ISOLATION_B_COOKIE).',
    )
  }
  if (!REFUSALS_TO_ANOTHER_ACCOUNT.includes(status)) {
    fail(
      `LEAK: account B can ${verbOf(address)} ${name}, which belongs to account A. ` +
        `The server answered ${status} instead of ${REFUSALS_TO_ANOTHER_ACCOUNT.join(' or ')}.`,
    )
  }
  if (address.marker && text.includes(address.marker)) {
    fail(
      `LEAK: account B is refused on ${name} (answer ${status}), but the answer contains ` +
        `"${address.marker}", which belongs to account A.`,
    )
  }
}

async function accountAIsServed(address) {
  const name = nameOf(address)
  const { status, text } = await send(address, credentialOf('A'))
  if (!isSuccess(status)) {
    fail(
      `Account A does not get ${name}, which should belong to it: answer ${status}. Check the address ` +
        'and the credential of account A. While this check fails, the refusal to account B proves nothing.',
    )
  }
  if (address.marker && !isWrite(address) && !text.includes(address.marker)) {
    fail(
      `The answer to account A on ${name} does not contain "${address.marker}". Choose a text that ` +
        'is in its answer, otherwise its absence from the answer to account B proves nothing.',
    )
  }
}

/** Registers the three checks of one address. A write is skipped unless ISOLATION_ALLOW_WRITES allows it. */
function registerChecks(address) {
  const skip =
    isWrite(address) && env.ISOLATION_ALLOW_WRITES !== '1'
      ? 'request not sent, it changes data: ISOLATION_ALLOW_WRITES=1 to allow it'
      : false

  // Account A comes last: its own write (a DELETE above all) would otherwise make the refusals pass for nothing.
  describe(nameOf(address), () => {
    it('refuses a visitor who is not signed in', { skip }, () => visitorIsRefused(address))
    it('refuses account B', { skip }, () => accountBIsRefused(address))
    it('serves account A, which owns it', { skip }, () => accountAIsServed(address))
  })
}

function registerConfigurationFailure() {
  it('the configuration is complete', () => {
    fail(`The test sent nothing, the configuration is incomplete.\n${problems.map((p) => `  - ${p}`).join('\n')}`)
  })
}

if (problems.length > 0) registerConfigurationFailure()
else for (const address of addresses) registerChecks(address)

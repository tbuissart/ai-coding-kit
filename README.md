<p align="center"><img src="docs/banner.jpg" alt="AI coding kit: skills, hooks and good practices for your AI" width="100%"></p>

You ask for a feature. The AI writes it, says "done, everything works", and the tests never ran.

This kit for Claude Code adds six skills, seven reviewers and two hooks that change how that goes.

```
/plugin install kit --marketplace tbuissart/ai-coding-kit
```

Needs Claude Code 2.1.275 or later, and Node 20 or later.

## What it looks like

The AI changes `invoice.ts` and wants to stop there. The hook sends it back:

```
Not done yet: invoice.ts changed and no passing test run came after it.
Run the project's tests as one plain command (no pipe, no ";": they hide the result),
and fix what your change broke.
If a failure needs a decision, or a change nobody asked for, leave it red, say so to the
developer and stop.
```

It tries to push straight to `main`:

```
Refused: a direct push to the main branch.
Why: the main branch is the one the team ships, nothing reaches it without a review.
Instead: create a working branch, push the commits to it, then open a pull request.
```

## Skills

| Type | When | What you get |
|:--|:--|:--|
| `/kit:spec` | before a feature | One page with examples of the expected result, and the choices you have to make. [See an example](examples/cancel-an-order.md) |
| `/kit:fix-bug` | something is broken | A failing test, the cause in one sentence, one fix |
| `/kit:finish` | a task looks done | The tests run, the reviewers attack the change, and you read what was not verified |
| `/kit:adr` | a choice later code will depend on | An Architecture Decision Record: the options compared, who decided, why. [See an example](examples/0007-separate-customers-in-the-database.md) |
| `/kit:practices` | while writing code | The guide for the work at hand, [see below](#best-practices) |
| `/kit:try-tool` | a new AI tool comes out | A trial with an end date, then keep or drop |

## Reviewers

`/kit:finish` calls the ones the change needs. You can also ask for one by name: "have the gdpr-reviewer read this branch".

| Reviewer | The question it asks |
|:--|:--|
| [`gdpr-reviewer`](agents/gdpr-reviewer.md) | Where does this person's data go, and does deleting the account reach it? |
| [`security-reviewer`](agents/security-reviewer.md) | What can I send that the author did not expect? Follows the OWASP Top 10 (2025) |
| [`isolation-reviewer`](agents/isolation-reviewer.md) | Can customer B see something that belongs to customer A? |
| [`ai-features-reviewer`](agents/ai-features-reviewer.md) | What could a hidden sentence make the model do? Follows the OWASP Top 10 for LLM Applications (2026) |
| [`interface-reviewer`](agents/interface-reviewer.md) | Can I use this screen without a mouse, and understand its errors? |
| [`readability-reviewer`](agents/readability-reviewer.md) | Could I fix a bug in this code a year from now? |
| [`reviewer`](agents/reviewer.md) | Is it correct, tested, and only what was asked? It then tries to refute what the others found |

None of them can change a file. They help you find mistakes. They don't replace a security audit or a lawyer.

A full `/kit:finish` takes time and quota: on a small test project that touched all six subjects, it launched twelve agents and ran for about seven minutes, fixes included. Keep it for real changes, not for a typo.

## Best practices

Eight one-page guides. The AI opens the one it needs, and you can read them too.

| Guide | What is in it |
|:--|:--|
| [`simplicity.md`](skills/practices/simplicity.md) | KISS, YAGNI, DRY |
| [`clean-code.md`](skills/practices/clean-code.md) | Clean code, SOLID |
| [`architecture.md`](skills/practices/architecture.md) | DDD, hexagonal and clean architecture |
| [`testing.md`](skills/practices/testing.md) | TDD, BDD, which test for what |
| [`errors.md`](skills/practices/errors.md) | Errors, timeouts, retries, idempotency |
| [`database.md`](skills/practices/database.md) | Queries, migrations, several customers in one database |
| [`security.md`](skills/practices/security.md) | OWASP, OWASP LLM, GDPR |
| [`git.md`](skills/practices/git.md) | Small pull requests, commits, how to read a change |

Your project's own rules come first.

## Hooks

They run on their own, whatever the AI remembers.

- **tests-before-done**: when code changed and no test passed after it, the AI cannot stop. It is sent back once, so a project without tests is never stuck.
- **command-guard**: refuses to read `.env`, push to `main`, force a push, skip Git's checks or delete the project.

Both read commands as text. A script or an alias can get around them, so keep your branch protection on.

## Files to copy into your project

| File | What it does |
|:--|:--|
| [`AGENTS.md`](templates/AGENTS.md) | Twenty rules for the AI, each with its reason. Fill in the lines marked `[FILL IN]` |
| [`pull-request-checks.yml`](templates/pull-request-checks.yml) | On each pull request, looks for leaked secrets and vulnerable JavaScript packages. Goes in `.github/workflows/` |
| [`tenant-isolation.test.mjs`](templates/tenant-isolation.test.mjs) | Uses customer B's account and tries to open customer A's invoices |

## Why it is built this way

[The method behind the kit](docs/practices.md): twelve habits, why each one matters, and what holds it in place.

## Change it

Your team works differently, so fork the kit and edit it. Skills are plain text, and each hook is a single file with no dependency. Run `npm test` after a change (Node 22.18 or later).

Did something get past it? [Open an issue](../../issues) with the command or the case.

[MIT license](LICENSE)

# The method behind the kit

How to work with an AI. For how to write the code itself, see the [eight guides](../skills/practices/SKILL.md).

An instruction can be missed. Whenever a script can hold a practice, the kit uses a script.

| Practice | Why | What holds it |
|:--|:--|:--|
| Write the request before the code | The AI builds what it understood. You want to see what it understood first. | `/kit:spec` |
| A person makes the sensitive choices | Personal data, security, payment, what is hard to undo, recurring costs: a mistake there costs customers or money. | `/kit:spec`, `/kit:finish`, `AGENTS.md` |
| Write the test before the code | A test written afterwards approves the code as it is, mistakes included. | `AGENTS.md`, the reviewer |
| Run the tests before saying "done" | The AI can say it is finished when nothing has run. | the `tests-before-done` hook |
| Have the change read by someone else | An author who re-reads their work sees what they meant to write. | `/kit:finish` and the reviewers |
| Give each reader one subject | A reader asked for everything reads nothing closely. | seven reviewers, called when the change touches their subject |
| Block what cannot be undone | A deleted folder or a leaked key does not come back. | the `command-guard` hook |
| Check again outside the AI's session | A hook runs on one machine. The pull request is the same for everyone. | `pull-request-checks.yml` |
| Test with two customers | With a single test account, you never see that customer B can open customer A's invoice. | `tenant-isolation.test.mjs` |
| Fix the cause of a bug | A fix where the bug shows leaves it alive somewhere else. | `/kit:fix-bug` |
| Keep Architecture Decision Records (ADR) | Otherwise the next person, or the next AI session, undoes a choice without knowing why it was made. | `/kit:adr`, read again by `/kit:spec`, `/kit:finish` and the reviewer |
| Give every new tool an end date | A trial without one becomes a habit nobody chose. | `/kit:try-tool` |

## How the files follow each other

1. `/kit:spec` writes what the feature does. The examples become the tests.
2. `/kit:adr` writes how it is built, when the choice will last. A person decides, and the file keeps the reason.
3. The AI builds one example at a time. The hooks watch the tests and the commands.
4. `/kit:finish` has the change read by the reviewers, who also compare it with the ADRs.

The next session starts by reading these files. It knows what was decided, and what was already ruled out.

## When the AI makes the same mistake twice

1. Look for a check that would catch it: a type, a lint rule, a test, a hook.
2. If there is none, add one line to `AGENTS.md`, with its reason.
3. From time to time, remove the lines nobody can explain any more. The AI reads all of them at every session.

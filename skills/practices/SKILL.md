---
name: practices
description: Read this before you write or change code, even when nobody names a practice. A new feature or a change in behaviour goes through the spec skill first, and this one comes when the code starts. It points to the one-page guide for the work at hand (tests, errors and outside calls, database, security and personal data, structure, clean code, simplicity, Git). Also use when someone asks which practice applies.
argument-hint: <a subject, or nothing>
---

# Practices

The subject: $ARGUMENTS

A new feature, or a change in behaviour of more than a few lines, and no specification the developer agreed to? Use the
`spec` skill first and come back here when the code starts.

Open the guide the work calls for, one or two at most, and only when you need it.

| You are about to | Read |
|:--|:--|
| add an option, a layer or a library, or factor out a duplicate | [simplicity.md](simplicity.md): KISS, YAGNI, DRY |
| name, cut or reshape functions and modules | [clean-code.md](clean-code.md): clean code, SOLID |
| decide where a business rule goes, or split the code | [architecture.md](architecture.md): DDD, hexagonal, clean architecture |
| write a test, or code that needs one | [testing.md](testing.md): TDD, BDD |
| handle a failure, or call an outside service | [errors.md](errors.md): timeouts, retries, idempotency |
| write a query, a table or a migration | [database.md](database.md) |
| touch access rights, input, secrets, personal data or a model call | [security.md](security.md): OWASP, GDPR |
| commit, open a pull request or review one | [git.md](git.md) |

**The project comes first.** Its ADRs, its `AGENTS.md` and what the code already does everywhere win over these guides. If
you think the project should change, say so. Do not start a second style next to the first.

When two practices disagree, take the simpler code and say what you gave up.

When someone asks about a practice, answer with an example from their own code, and say when it does not apply.

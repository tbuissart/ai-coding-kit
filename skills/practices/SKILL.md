---
name: practices
description: Short guides on the practices to follow while writing or reviewing code - KISS, YAGNI, DRY, clean code, SOLID, DDD, hexagonal and clean architecture, TDD, error handling, database, security, Git. Use before writing more than a few lines of code, when choosing how to structure something, or when someone asks which practice applies.
argument-hint: <a subject, or nothing>
---

# Practices

The subject: $ARGUMENTS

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

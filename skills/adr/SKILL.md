---
name: adr
description: Writes or replaces an Architecture Decision Record (ADR) - the context, the options compared, the decision and who made it, the consequences. Use before a choice that later code will depend on (database, framework, provider, protocol, security rule, code structure), when a change goes against an existing ADR, or when someone asks why the project is built the way it is.
argument-hint: <the decision to make, or the question>
---

# Architecture Decision Record

The subject: $ARGUMENTS

An ADR is a short file that says why the project is built the way it is. Developers come and go, and an AI session starts
from nothing each time. Without the reason, someone undoes the choice six months later and meets the same problem again.
The format comes from Michael Nygard ("Documenting Architecture Decisions", 2011).

## 1. Read the ones that exist

Read the index in `docs/adr/README.md`, then every ADR on the same subject.

- The question was "why is it like this?": answer from the ADR, quote its number and stop. If no ADR says it, say so. A
  reason guessed from the code is a guess, and you present it as one.
- An accepted ADR already settles the subject: follow it. If you think it no longer holds, say what changed since, and
  go to step 5.

## 2. Is it worth an ADR?

Yes when later code will depend on it, or when going back would be expensive: storage, framework, provider, protocol,
security rule, the way the code is split. No for a bug fix, a name, or a library used in one file. A product rule goes in
the specification.

## 3. Compare before choosing

Give two or three options that could really be picked, "change nothing" included when it is one. For each: what it makes
easy, what it makes hard, what it costs, how to get out of it. Check facts in the official documentation and link it.
Then say which one you would take, and why.

**A person decides.** Show the comparison and wait. Until they answer, the status is "Proposed" and no code depends on it.

## 4. Write it

`docs/adr/<NNNN>-<short-name>.md`, with the next free number (a number is never used twice), one page at most:

```markdown
# NNNN. The decision, as a sentence

Status: Accepted. Date: YYYY-MM-DD.
Decided by: <a person>. Proposed by: <a person, or the AI>.

## Context
The problem and what limits the choice. Facts, no opinions.

## Decision
What we do, in the present tense.

## Options ruled out
Each one, and why it lost.

## Consequences
What gets easier, what gets harder, what is left to do. What would make us change our mind.
```

Never make up a reason, and never put a person's name on a choice they did not make. Add the line to the index: number,
title, status. The ADR goes in the same pull request as the code it explains.

If a test or a lint rule can hold the decision ("the core never imports the database"), suggest it and name it in the
consequences. An ADR explains, a check prevents.

## 5. Change your mind

An accepted ADR is never rewritten or deleted: it is the history. Write a new one that says what changed, then edit only
the status of the old one: "Replaced by NNNN". Update both lines of the index.

| Status | Meaning |
|:--|:--|
| Proposed | written, waiting for a person |
| Accepted | new code follows it |
| Deprecated | old code still does this, new code must not |
| Replaced by NNNN | read the other one |

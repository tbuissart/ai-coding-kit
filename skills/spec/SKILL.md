---
name: spec
description: Writes a feature request down before any code - what it does, examples of the expected result, and the sensitive choices a person has to make. Use when someone asks for a new feature, or for a change in behaviour that takes more than a few lines.
argument-hint: <what you want to build>
---

# Write the request before the code

The request: $ARGUMENTS

The result is one short file the developer reads and corrects before you write any code. Fixing a misunderstanding here
costs one sentence. Fixing it after the code costs an afternoon.

## 1. Read first

Read the code the request touches, and the decisions in `docs/adr/` on the same subject. Then say in one line what is really missing. If it already exists, say where and
stop.

## 2. Ask only what the code cannot answer

Ask at most three questions, together, each with the answer you would pick. When you have no real question, do not
invent one.

## 3. Write the file

Write `docs/specs/<short-name>.md`, one page at most, in the team's language:

- **Why**: who needs it and what they cannot do today. Two sentences.
- **Examples**: one per behaviour, written as Given / When / Then with real values ("an order of 40 EUR", not "an
  order"). Include at least one refusal and one empty or missing case. Each example becomes a test.
- **To decide**: every choice about personal data, security, payment, something hard to undo or a recurring cost. For
  each: the options, what each one costs, the one you suggest. Leave the answer empty. You never fill it in yourself.
  A choice that later code will depend on (a database, a provider, a structure) gets its own ADR: use the `adr` skill.
- **Not included**: what someone could expect and will not get this time.

## 4. Stop

Show the "To decide" list and wait. The code starts when the developer has answered it and agreed to the examples.
Write each answer in the file with the name of the person and the date.

Then open the guide of the `practices` skill that fits, and build one example at a time: the failing test, the code, the test passing.

---
name: fix-bug
description: Fixes a bug from its cause - reproduces it with a failing test, finds the cause, makes one fix, then looks for the same mistake elsewhere. Use when something is broken, a test fails for no clear reason, or a first fix did not hold.
argument-hint: <what goes wrong>
---

# Fix a bug from its cause

The bug: $ARGUMENTS

## 1. See it fail

Reproduce the bug before you change anything, with a test when a test can show it. Run it and read the whole error.
If you cannot reproduce it, say what you tried and what you need (a log, an input, a version). Do not fix a bug you
have not seen.

## 2. Find the cause

Follow the wrong value back to where it first goes wrong. `git log -p` on the file often shows when it started. Write
the cause in one sentence: "the total is wrong because the discount is applied twice, in the cart and in the invoice".
If the sentence needs a "maybe", keep looking.

## 3. Make one fix

Change what causes the bug, not the place where it shows. One fix at a time, and nothing else in the same change. The
test from step 1 passes, and so does the rest of the suite.

If the fix fails, undo it before you try another. After three failed fixes, stop. Tell the developer what you know,
what you ruled out and what you suspect: the problem is probably not where you are looking.

If the fix means a choice about personal data, security, payment, something hard to undo or a recurring cost, describe
the options and wait for an answer.

## 4. Look for the others

Search the project for the same mistake. List the places, fix those that share the same cause, and leave the rest to
the developer.

## 5. Tell the developer

The cause, the fix, the test that proves it, and the other places you found. If the mistake could come back, suggest
the one check that would catch it.

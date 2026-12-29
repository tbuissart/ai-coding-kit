# Git and reviews

- **Small pull requests**, one subject each. Past a few hundred lines, reviewers approve instead of reading. An AI writes a
  thousand lines as easily as ten, so cut before you ask it.
- **Conventional Commits**: `fix: refuse an expired reset link`. The title says what changes, the body says why.
- **Refactoring apart from behaviour**: two pull requests, or at least two commits.
- **Short branches**, merged within a day or two.
- **The checks run on the pull request** and block the merge: tests, types, lint, secrets. What runs only on one laptop
  proves nothing to the others.
- **Never force a shared branch**, and never skip a hook to get through.

## Reading a change

Start with the tests: they say what the author wanted. Then look for what is missing (an error case, an access check)
rather than for what you would have written differently.

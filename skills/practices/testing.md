# TDD and tests

## TDD (Test-Driven Development)

1. **Red**: write one test for the next behaviour. Run it and read why it fails. A test that has never failed proves nothing.
2. **Green**: write the least code that makes it pass.
3. **Refactor**: tidy up while everything is green.

With an AI, the red step matters even more: tests written after the code tend to describe the code, mistakes included.

## A test worth keeping

- **Tests a behaviour**, seen from the caller. It survives a rewrite of the inside.
- **Is named after what it checks**: "refuses to cancel a shipped order", not "test cancel 2".
- **Checks one thing**, so that a failure tells you what broke.
- **Uses your real code**. Replace only what you do not control: a payment provider, the clock, an AI model.

```ts
it('refuses to cancel a shipped order', () => {
  const order = anOrder({ status: 'shipped' })
  assert.deepEqual(cancel(order), { refused: 'already_shipped' })
})
```

## Which kind

| Kind | For |
|:--|:--|
| Unit | the business rules, with their edges: zero, empty, the last day, the exact limit |
| Integration | the queries, on the same database engine as production |
| End to end | the few paths that cost money when they break: sign in, pay, export |

Coverage shows what no test runs. It does not show what is well tested.

**BDD (Behaviour-Driven Development)**: Given / When / Then examples agreed with the person who asked become the tests.
`/kit:spec` writes them.

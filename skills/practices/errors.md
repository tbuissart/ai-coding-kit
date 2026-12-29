# Errors and calls to the outside

- **Expected or not?** "Card declined" is expected: return it as a value with a name. A database that has gone away is
  not: let it throw, and catch it once at the edge.
- **Never an empty `catch`**. Handle it, add context and throw again, or do not catch it.
- **Two messages**: one for the person (what happened, what to do), one for the log (ids and technical detail, never
  personal data or a secret).

```ts
type Payment = { ok: true; receipt: string } | { ok: false; reason: 'declined' | 'expired_card' }
```

## When you depend on someone else

- **Timeout** on every call. Without one, their outage becomes yours.
- **Retry** only what can be repeated without harm, a few times, with a growing and slightly random wait.
- **Idempotency**: a payment or an email sent twice is a bug the customer sees. Send a key that identifies the operation.
- **Fallback**: decide what the screen shows when the service is down, before it happens.

# KISS, YAGNI, DRY

**KISS (Keep It Simple)**: take the simplest solution that answers the request. A few lines of plain code before a library,
a function before a class, a table before a new service.

**YAGNI (You Aren't Gonna Need It)**: build what was asked today. No option "just in case", no interface with a single
implementation, no setting nobody asked for. Adding it later costs less than carrying it until then.

**DRY (Don't Repeat Yourself)**: a piece of knowledge lives in one place. It is about rules, not about lines that look alike.

```ts
// Two copies of one rule: the VAT rate will change in one and not in the other.
const total = net * 1.2          // invoice.ts
const exported = net * 1.2       // export.ts

// One place.
export const totalCents = (netCents: number) => netCents + Math.round((netCents * VAT_PERCENT) / 100)
```

## When they pull in different directions

- Two pieces of code look alike but change for different reasons: leave them apart. A wrong abstraction is harder to undo
  than a copy.
- Wait for the third case before you generalize. With two, you are still guessing what they share.
- Simple does not mean careless: input checks, error handling and access rights are part of the request.

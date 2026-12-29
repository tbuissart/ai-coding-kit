# Clean code and SOLID

## Clean code

- **Names say what a thing is for**: `overdueInvoices`, not `data` or `list2`. One word per idea across the project.
- **A function does one thing**, at one level of detail. If you need "and" to describe it, cut it.
- **Leave early**: deal with the refusals first, and the normal case stays flat.
- **Comments give the reason**, never a translation of the code. If a comment explains what a line does, rename something.
- **No dead code**, no commented-out code. Git remembers.

```ts
function shippingCost(order: Order): Cents {
  if (order.lines.length === 0) return 0
  if (order.totalCents >= FREE_SHIPPING_CENTS) return 0
  // The carrier charges by started kilogram, even for 10 grams.
  return Math.ceil(order.weightKg) * RATE_PER_KG_CENTS
}
```

## SOLID, in one line each

- **Single responsibility**: a module has one reason to change. The invoice total and its PDF do not belong together.
- **Open/closed**: a new payment method is a new file, not one more `if` in ten places.
- **Liskov substitution**: whatever replaces a type keeps its promises. A read-only list that throws on `add` breaks them.
- **Interface segregation**: ask for what you use. A function that needs an email takes an email, not the whole user.
- **Dependency inversion**: the business rules define what they need, and the database adapts to them.

These are tools to talk about a problem you have. Splitting ten lines into five classes to respect them creates one.

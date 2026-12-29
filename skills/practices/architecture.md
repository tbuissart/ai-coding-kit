# DDD, hexagonal and clean architecture

The three share one goal: find a business rule quickly, and change the database or a provider without rewriting it.

## DDD (Domain-Driven Design)

- **One language**: the word the business uses is the word in the code, the database and the screen. If they say "credit
  note", there is no `NegativeInvoice`.
- **Folders by domain** (`billing/`, `orders/`), not by kind (`controllers/`, `services/`).
- **Bounded contexts**: "customer" does not mean the same thing to billing and to support. Two models, and a small
  translation between them.
- **Aggregates**: an order and its lines change together, through the order. Nobody edits a line behind its back.
- **Value objects**: an amount, an email or a period is a small type that refuses a wrong value once, at its creation.

## Hexagonal (ports and adapters)

The rules sit in the middle and import nothing from outside: no framework, no SQL, no HTTP. They declare a port, and the
outside provides an adapter.

```ts
// billing/domain: no import from the outside
export interface Invoices {
  find(account: AccountId, id: InvoiceId): Promise<Invoice | undefined>
}
export function cancel(invoice: Invoice): Cancelled | Refused {
  if (invoice.paid) return { refused: 'already_paid' }
  return { ...invoice, cancelled: true }
}

// billing/infrastructure: knows SQL and implements the port
export class SqlInvoices implements Invoices { /* ... */ }
```

## Clean architecture

The same idea drawn in circles, with one rule to remember: **dependencies point inwards**. A lint rule on imports can
hold it. Add one the day you decide it.

## How much of it

Rules that a business expert would argue about deserve all this. A page that lists rows and edits them does not: a route
and a query are enough. Record the choice in an ADR (`/kit:adr`).

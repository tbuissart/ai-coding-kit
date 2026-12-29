# 0007. The database keeps customers apart

*A made-up example of the file `/kit:adr` writes.*

Status: Accepted. Date: 2026-01-12.
Decided by: Claire Martin, technical director. Proposed by: the AI.

## Context

All customers share the same tables. Each query filters on the customer, and it is up to the developer to remember it.
In December, an export written without the filter showed one customer the invoices of another. The application has
about sixty queries, and new ones arrive every week.

## Decision

The database applies the filter itself, with row-level security on every table that holds customer data. The application
gives the customer at the start of each transaction. Without it, a query returns nothing.

## Options ruled out

- **Keep the filter in each query, with more reviews.** Nothing to install, but a single omission is enough, and the
  December export had been reviewed.
- **One database per customer.** The strongest separation. Each migration would run once per customer, and two people
  look after the servers.

## Consequences

- An omission shows up as an empty list, no longer as a leak.
- Background jobs have to say which customer they work for. Four of them need to change.
- A test opens each table as customer B and expects to see nothing of customer A. A new table without a rule fails it.
- We would look at this again if a customer asked for a database of their own in the contract.

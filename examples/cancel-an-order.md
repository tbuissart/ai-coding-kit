# Cancel an order

*A made-up example of the file `/kit:spec` asks for.*

**Why**: a customer who ordered by mistake has to call support. Support spends time on it, and the parcel sometimes
leaves before anyone answers.

## Examples

- **Given** an order of 40 EUR, paid and not shipped, **when** its customer cancels it, **then** the order is cancelled
  and the customer sees "Your order is cancelled".
- **Given** an order that has already shipped, **when** its customer cancels it, **then** it is refused with "Your order
  has left. You can return it once you receive it."
- **Given** an order that belongs to customer A, **when** customer B asks to cancel it, **then** the answer is "Order not
  found", and nothing changes.
- **Given** an order that is already cancelled, **when** its customer cancels it again, **then** nothing is refunded twice.

## To decide

| Choice | Options | Suggested | Answer |
|:--|:--|:--|:--|
| Payment: when is the money returned? | At once, automatically / after a person checks it | A person checks above 100 EUR | |
| Hard to undo: do we keep cancelled orders? | Keep them / delete them after a year | Keep them | |

## Not included

Cancelling part of an order.

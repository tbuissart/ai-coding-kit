# Database

- **Parameters, always**. A value never goes into the SQL text. A column name chosen by the user comes from a fixed list.
- **Constraints in the database**: `NOT NULL`, unique, foreign keys. Code has several ways in, the table has one.
- **A transaction** around what must succeed or fail together.
- **No query in a loop** (N+1). Read the set in one go.
- **Paginate** any list that can grow, with a cursor when it grows a lot.
- **An index** for each filter or join on a large table, checked with the query plan rather than guessed.

## Migrations

- One versioned file per change. A file that has been merged is never edited: it may have run somewhere.
- **Expand, then contract**: add the new column, ship the code that writes both, copy the old data, ship the code that
  reads the new one, and only then drop the old one. The running version never misses a column.

## Several customers in one database

Do not count on every query remembering the filter. Put it in one place that queries cannot avoid: row-level security, or
a single access layer. Then test it as customer B.

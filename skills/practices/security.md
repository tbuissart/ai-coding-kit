# Security

Start from the [OWASP Top 10](https://top10.owasp.org/2025). The `security-reviewer` goes through the ten points. While
you write, keep these in mind:

- **Access checked on the server, on every request**: who is asking, and is this row theirs? A hidden button protects
  nothing.
- **Least privilege**: a key, a role or a token gets what it needs and no more.
- **Validate at the edge**: parse what comes in with a schema, and work with typed values after that.
- **Escape at the exit**: text from a person, or from an AI model, is shown as text and never as HTML.
- **Secrets** live in the environment or a vault. One that has been committed is replaced, not just deleted.
- **Dependencies**: a lockfile, an audit on each pull request, and a real reason for each new one.

```ts
// Knowing the number is not enough: the owner is part of the question.
db.prepare('SELECT * FROM invoices WHERE id = ? AND account_id = ?').get(id, session.accountId)
```

## Personal data (GDPR)

Collect what you use, say how long you keep it, and make sure that deleting an account reaches every copy. Keep names and
emails out of the logs: an id is enough to find the problem.

## AI features (OWASP Top 10 for LLM Applications)

What a model reads may hold instructions from a stranger, and a sentence in the prompt will not stop them. Limit what the
model can do, check its answers against a schema, and ask a person before anything that cannot be undone. Assume that users can read your prompt: no
secret in it, and no access rule that exists only there. The `ai-features-reviewer` goes through the ten points.

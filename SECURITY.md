# Security policy

## Reporting a vulnerability

Please don't open a public issue for security problems. Email **contact@feectory.com** with "Security" in the subject, and include:

- what the problem is and where (URL, file or endpoint);
- steps to reproduce it;
- what an attacker could do with it.

We'll confirm we received your report within 3 working days and keep you updated until it's fixed. Please give us a reasonable chance to fix it before telling anyone else.

## Scope

This covers the code in this repository and the hosted version at feectory.com, including the MCP server (`/mcp`), its OAuth metadata (`/.well-known/oauth-protected-resource`) and the OAuth consent page (`/oauth/consent`). Please don't access other users' data, run denial-of-service tests, or test against accounts that aren't yours.

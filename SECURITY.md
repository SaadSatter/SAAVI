# Security and privacy

The public demonstration uses synthetic data. The native importer uses explicit field projection and a constrained Studio schema. Raw report text, source, patches, test logs, paths, PR URLs, prompt or response text, hidden tests, and reasoning traces are outside that projection. Reasoning token counts are numeric accounting information. The demo diff is standalone illustrative code.

Choose repository aliases, stable IDs, benchmark case names, commit references and PR numbers that have been approved for the intended audience. A stable ID derived from a private repository name would still be an identifier. The importer rejects common credential-shaped strings and unsafe identifier characters. Approval still matters for syntactically valid identifiers and for correlations that can arise from sharing timestamps or other structured telemetry. Preview a sanitized export before sharing it.

User-supplied text is rendered through React with normal escaping. Imports accept bounded files, validate runtime schemas and avoid raw private artifact text in errors. The browser file picker reads the file locally, with localStorage persistence scoped to the browser origin. Clipboard use is limited to documentation examples.

CLI records are scoped to an ignored local directory and stored with owner-only permissions when created. Start a server displaying local telemetry with `STUDIO_LOCAL_IMPORTS=1` on loopback. The opt-in exposes the selected local file contents to every visitor who can reach that server. Studio disables the file-backed viewer on Vercel. The build and preview use a public-safe baseline with no server write API.

For a local import interrupted by abrupt process termination, confirm no import is active before removing a stale `.studio-data/import.lock`. Owner-only permissions and the ignore rule do not replace appropriate workstation and repository access controls.

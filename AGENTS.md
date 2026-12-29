# JSON Tools for OpenChamber

Use [ai-de-harness](.harness-lock.json) at the pinned revision. Follow the
[Codex Cloud startup guide](https://github.com/sergioSN/opencode-harness/blob/e429e65ebe581e1d195b3e046e2c8f3256326ac9/docs/codex.md#start-each-codex-cloud-task)
and read the shared rules before editing. For substantial changes, use
`ship-change` and its references.

- Keep pasted logs in memory. Do not send them to a service, AI model or storage. Use fictional examples in all tests and screenshots.
- Keep the panel independent of file editors and projects. It needs no host permissions.
- Preserve number tokens, duplicate keys and the original input. Use text nodes for untrusted strings.
- With Node.js 24.14 or later and pnpm 12.30.1, run `pnpm install --frozen-lockfile`, `pnpm run lint` and `pnpm run bundle`. For UI changes run `pnpm run test:web` as described in [the README](README.md).
- Edit source in `src/` and static files in `panel/`. Commit regenerated `panel/main.js` and `NOTICE` so Git installation works. Publish only with authorization.

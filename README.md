# JSON Tools for OpenChamber

[Español](README.es.md) · [Download the installable ZIP](https://raw.githubusercontent.com/sergioSN/openchamber-json-tools/13d86ec27d0d35901aff7360052ceddb59beb044/v1.0.1/openchamber-json-tools.zip) · [SHA-256](https://raw.githubusercontent.com/sergioSN/openchamber-json-tools/13d86ec27d0d35901aff7360052ceddb59beb044/v1.0.1/SHA256SUMS)

Paste a log line, click **Extract** and follow a nested exception in **Tree**. The original line stays in its own tab. JSON Tools runs inside OpenChamber and works independently of the Files editor.

![JSON Tools displaying a one-line application log and the formatted result](docs/images/formatted.png)

## Install

1. In OpenChamber **2.11.0 or later**, open **Settings → Extensions → Add extension**.
2. Paste the Git URL below or select the [JSON Tools 1.0.1 ZIP](https://raw.githubusercontent.com/sergioSN/openchamber-json-tools/13d86ec27d0d35901aff7360052ceddb59beb044/v1.0.1/openchamber-json-tools.zip). Both options include the compiled panel.
3. Choose **Add** and enable the extension. Look for the `{…}` icon next to **JSON Tools** in the sidebar. Open it and click **Example**.

```text
https://github.com/sergioSN/openchamber-json-tools.git
```

## Inspect a log

Try this fictional log line in **Input**.

```text
2026-04-08 WARN {"context":{"error":"Invalid currency","orderId":9007199254740993},"retry":false}
```

Choose **Extract**, select **Tree** and search for `currency`. Copy the message or its JSON Pointer, `/context/error`. Switch to **Compact** to copy the entire event on one line. The order ID remains `9007199254740993`.

![Tree view showing the example event with the exception expanded](docs/images/tree.png)

| Task | How to do it |
| --- | --- |
| Validate | Paste JSON for automatic validation or press **Ctrl / ⌘ + Enter**. Click the error message to jump to the line and column. Comments and trailing commas are invalid. |
| Read long values | Switch between **Formatted** with 2 or 4 spaces, **Compact** and **Tree**. Toggle wrapping or use **Ctrl / ⌘ + F** in either editor. |
| Compare events | Use **+** for another tab. Each input has its own undo history. Up to 12 tabs can be open at once. |
| Inspect embedded JSON | **Unescape** opens a JSON string containing an object or array in a new tab. Use the **+** next to a nested JSON string in the tree to inspect its contents. |
| Inspect multiple events | **Join lines** combines up to 10,000 complete objects or arrays, one per line, into an array in a new tab. |
| Copy a field | In the tree, copy a value or its [JSON Pointer](https://www.rfc-editor.org/rfc/rfc6901). Strings are copied as decoded text. The main **Copy** button in Tree copies the whole compact document. |

Formatting retains key order, repeated keys, original number tokens and string escapes. The footer counts repeated keys. A JSON Pointer cannot distinguish two keys with the same name within one object.

## Privacy and limits

- The panel requests no project permissions. Parsing and searching run locally in the extension. The panel does not send logs to an AI model or an external service. **Copy** sends only the selected content to the clipboard through OpenChamber or the browser. If automatic copying is unavailable, you can copy the selected text manually.
- Tabs live in memory. Copy anything you need before closing the panel or reloading. The extension asks before discarding a non-empty tab. Full-page mode also reports unsaved input when the host supports it.
- A document can contain up to 1,000,000 UTF-16 code units, 100,000 tokens and 128 nesting levels. Formatting falls back to **Compact** if indentation would take the output over 5,000,000 code units.
- To inspect the editor integration for navigating code, see [Go to Definition](https://github.com/sergioSN/openchamber-go-to-definition). You can install either extension on its own.

## Develop

Use Node.js 24.14 or later and pnpm 12.30.1. With Corepack, run `corepack enable pnpm` once to use the version pinned in `package.json`. The Web tests were run with Node 24, OpenChamber Web 2.11.1 and Chromium.

```sh
pnpm install --frozen-lockfile
pnpm run lint
pnpm run bundle
```

The bundle command runs the unit tests, rebuilds `panel/main.js` and `NOTICE`, validates the manifest with the OpenChamber SDK and verifies the contents of `dist/openchamber-json-tools.zip`. The checksum is in `dist/SHA256SUMS`.

To test a real installation, provide Chrome or Chromium and a local OpenChamber Web executable. The test starts a temporary server on the loopback interface, installs the ZIP using the UI and copies synthetic data to the test browser clipboard.

```sh
mkdir -p dist/host
pnpm --dir dist/host add --ignore-workspace --ignore-scripts --save-exact @openchamber/web@2.11.1
pnpm run test:web
TEST_LOCALE=es pnpm run test:web
```

Set `OPENCHAMBER_BIN` or `CHROME_BIN` to use an existing installation. Use `SCREENSHOTS=1` to refresh the screenshots in the selected language. See [the project rules](AGENTS.md) for the pinned development harness.

[MIT license](LICENSE) · [Third-party notices](NOTICE)

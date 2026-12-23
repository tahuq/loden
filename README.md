# loden

loden is a command-line checker that scans JWT token lists for expired or unsigned tokens and prints one line per problem.

Decodes JSON Web Tokens, one per line, and reports expired tokens, missing exp claims and alg none.

## Install

```sh
git clone https://github.com/tahuq/loden
cd loden
```

It needs Node.js 22.18 or newer, which runs TypeScript directly; the whole tool is `index.ts`.

## Usage

```sh
node index.ts sample.txt
```

Pass several files at once, or `-` to read standard input. From your own code:

```ts
import { readFileSync } from "node:fs";
import { check } from "./index.ts";

for (const f of check(readFileSync("sample.txt", "utf8"))) console.log(f.line, f.message);
```

## What it checks

- A token whose `exp` claim is in the past, or that has no `exp` at all.
- A token whose header says `alg: none`.
- A line that does not have three base64url parts with JSON header and payload.

## Options

| Option | Effect |
|---|---|
| `--json` | print one JSON object per finding |
| `--quiet` | print nothing; only set the exit status |
| `--max N` | stop after N findings |

## Example

Running it on the `sample.txt` file in this repository prints:

```text
sample.txt:2: expired at 2021-01-01T00:00:00.000Z
sample.txt:3: alg is none (unsigned token)
sample.txt:4: no exp claim
sample.txt:5: not a JWT (need three base64url parts with JSON)
```

## Exit status

`0` when nothing is found, `1` when there are findings, `2` when a file cannot be read.

## Use in CI

Run `node index.ts <files>` as a build step. The job fails when loden finds expired or unsigned tokens in your JWT token lists, and the log shows each file and line. Add `--json` if another tool reads the output.

## Design

- Findings are sorted by line, so two runs over the same input print the same report.
- Findings go to standard output and errors to standard error.
- No network access, no configuration file and no dependencies; flags only.

## FAQ

**Does it change my files?**
No. loden only reads its input and never writes to it.

**Can it check many files at once?**
Yes. Pass them all on the command line; the exit status covers the whole run.

## Background

The exp claim is a NumericDate: seconds since 1970, not milliseconds. A token with alg none carries no signature, and accepting it is a classic bypass. Decoding a JWT does not verify it; this tool reads claims and never checks signatures. Tokens without exp stay valid until the signing key is rotated.

## Limitations

It never verifies signatures, so it is for test fixtures and logs, not for auth.

## License

MIT. See [LICENSE](LICENSE).

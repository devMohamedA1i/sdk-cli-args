# sdk-cli-args

Zero-dependency typed CLI parser with subcommands, short/long options, defaults, repeated values, did-you-mean suggestions, and generated help. Written in TypeScript for TypeScript SDK primitives, auth, telemetry, and developer tooling, it runs locally and is fully testable offline with Vitest.

## Problem

Hand-rolled argv parsing breaks on edge cases and typos. This parser declares options once, coerces types, enforces required flags, and suggests corrections.

## Quickstart

1. Install:

```bash
npm install
```

2. Use it:

```ts
import { parseArgs } from './src/index';
const parsed = parseArgs(process.argv.slice(2), spec);
```

3. Run checks:

```bash
npm run lint && npm test && npm run build
```

## Architecture

Specs declare `name/type/short/default/required/multiple` per option plus subcommands. `--name=value`, `-p8080`, `--` terminators, and boolean flags all parse; unknown options raise `CliParseError` with a Levenshtein suggestion.

## Usage

```ts
import { formatHelp } from './src/index';
console.log(formatHelp(spec));
```

## License

Apache-2.0. See [LICENSE](LICENSE).

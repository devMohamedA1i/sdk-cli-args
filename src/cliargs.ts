export type OptionType = 'string' | 'number' | 'boolean';

export interface OptionSpec {
  name: string;
  type?: OptionType;
  short?: string;
  default?: string | number | boolean;
  required?: boolean;
  multiple?: boolean;
  description?: string;
}

export interface CommandSpec {
  name: string;
  description?: string;
  options?: OptionSpec[];
  subcommands?: CommandSpec[];
}

export interface ParsedArgs {
  command: string[];
  options: Record<string, unknown>;
  positionals: string[];
}

export class CliParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CliParseError';
  }
}

function levenshtein(a: string, b: string): number {
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[b.length];
}

export function suggestion(name: string, candidates: string[]): string | null {
  let best: string | null = null;
  let bestDist = Infinity;
  for (const c of candidates) {
    const d = levenshtein(name, c);
    if (d < bestDist) { bestDist = d; best = c; }
  }
  return bestDist <= 2 ? best : null;
}

export function formatHelp(spec: CommandSpec, indent = ''): string {
  const lines: string[] = [];
  lines.push(`${indent}Usage: ${spec.name} [options]${spec.subcommands?.length ? ' <command>' : ''}`);
  if (spec.description) lines.push('', `${indent}${spec.description}`);
  if (spec.options?.length) {
    lines.push('', `${indent}Options:`);
    for (const opt of spec.options) {
      const short = opt.short ? `-${opt.short}, ` : '    ';
      const req = opt.required ? ' (required)' : '';
      const def = opt.default !== undefined ? ` [default: ${String(opt.default)}]` : '';
      lines.push(`${indent}  ${short}--${opt.name} <${opt.type ?? 'string'}>${req}${def}  ${opt.description ?? ''}`);
    }
  }
  if (spec.subcommands?.length) {
    lines.push('', `${indent}Commands:`);
    for (const sub of spec.subcommands) lines.push(`${indent}  ${sub.name}  ${sub.description ?? ''}`);
  }
  return lines.join('\n');
}

export function parseArgs(argv: string[], spec: CommandSpec): ParsedArgs {
  const byLong = new Map<string, OptionSpec>();
  const byShort = new Map<string, OptionSpec>();
  for (const opt of spec.options ?? []) {
    byLong.set(opt.name, opt);
    if (opt.short) byShort.set(opt.short, opt);
  }
  const options: Record<string, unknown> = {};
  for (const opt of spec.options ?? []) {
    if (opt.default !== undefined) options[opt.name] = opt.default;
  }
  const command: string[] = [];
  const positionals: string[] = [];
  let i = 0;
  let seenDashDash = false;
  while (i < argv.length) {
    const arg = argv[i];
    if (seenDashDash) { positionals.push(arg); i += 1; continue; }
    if (arg === '--') { seenDashDash = true; i += 1; continue; }
    if (arg === '--help' || arg === '-h') {
      throw new CliParseError(formatHelp(spec));
    }
    if (arg.startsWith('--')) {
      const eq = arg.indexOf('=');
      const name = eq >= 0 ? arg.slice(2, eq) : arg.slice(2);
      const inlineValue = eq >= 0 ? arg.slice(eq + 1) : undefined;
      const opt = byLong.get(name);
      if (!opt) {
        const hint = suggestion(name, [...byLong.keys()]);
        throw new CliParseError(`unknown option --${name}${hint ? `. Did you mean --${hint}?` : ''}`);
      }
      const type = opt.type ?? 'string';
      if (type === 'boolean') {
        options[name] = inlineValue === undefined ? true : coerceBoolean(inlineValue, name);
      } else {
        const raw = inlineValue ?? argv[i + 1];
        if (raw === undefined) throw new CliParseError(`--${name} requires a value`);
        if (inlineValue === undefined) i += 1;
        const value = coerceValue(raw, type, name);
        if (opt.multiple) {
          const existing = options[name];
          options[name] = Array.isArray(existing) ? [...existing, value] : [value];
        } else {
          options[name] = value;
        }
      }
      i += 1;
      continue;
    }
    if (arg.startsWith('-') && arg.length > 1) {
      const short = arg[1];
      const opt = byShort.get(short);
      if (!opt) throw new CliParseError(`unknown option -${short}`);
      const type = opt.type ?? 'string';
      if (type === 'boolean') {
        options[opt.name] = true;
      } else {
        const attached = arg.length > 2 ? arg.slice(2) : undefined;
        const raw = attached ?? argv[i + 1];
        if (raw === undefined) throw new CliParseError(`-${short} requires a value`);
        if (attached === undefined) i += 1;
        options[opt.name] = coerceValue(raw, type, opt.name);
      }
      i += 1;
      continue;
    }
    const subs = spec.subcommands ?? [];
    if (subs.some((s) => s.name === arg) && positionals.length === 0) {
      command.push(arg);
    } else {
      positionals.push(arg);
    }
    i += 1;
  }
  for (const opt of spec.options ?? []) {
    if (opt.required && options[opt.name] === undefined) {
      throw new CliParseError(`missing required option --${opt.name}`);
    }
  }
  return { command, options, positionals };
}

function coerceBoolean(raw: string, name: string): boolean {
  if (['true', '1'].includes(raw)) return true;
  if (['false', '0'].includes(raw)) return false;
  throw new CliParseError(`--${name} must be a boolean`);
}

function coerceValue(raw: string, type: OptionType, name: string): string | number {
  if (type === 'number') {
    const n = Number(raw);
    if (Number.isNaN(n)) throw new CliParseError(`--${name} must be a number`);
    return n;
  }
  return raw;
}

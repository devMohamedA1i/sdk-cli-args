import { describe, expect, it } from 'vitest';
import { CliParseError, formatHelp, parseArgs } from '../src/index';

const SPEC = {
  name: 'tool',
  options: [
    { name: 'port', type: 'number' as const, short: 'p', default: 3000 },
    { name: 'verbose', type: 'boolean' as const, short: 'v' },
    { name: 'tag', type: 'string' as const, multiple: true },
    { name: 'token', type: 'string' as const, required: true },
  ],
  subcommands: [{ name: 'serve', description: 'start server' }],
};

describe('parseArgs', () => {
  it('parses long, short, repeated, and boolean options', () => {
    const parsed = parseArgs(['serve', '--port', '8080', '-v', '--tag=a', '--tag', 'b', '--token', 'sekrit', 'extra'], SPEC);
    expect(parsed.command).toEqual(['serve']);
    expect(parsed.options.port).toBe(8080);
    expect(parsed.options.verbose).toBe(true);
    expect(parsed.options.tag).toEqual(['a', 'b']);
    expect(parsed.positionals).toEqual(['extra']);
  });

  it('applies defaults and rejects missing required', () => {
    const parsed = parseArgs(['--token', 't'], SPEC);
    expect(parsed.options.port).toBe(3000);
    expect(() => parseArgs([], SPEC)).toThrow(CliParseError);
  });

  it('suggests corrections and formats help', () => {
    expect(() => parseArgs(['--token', 't', '--prot', '1'], SPEC)).toThrow(/Did you mean --port/);
    expect(formatHelp(SPEC)).toContain('Usage: tool');
    expect(() => parseArgs(['--help'], SPEC)).toThrow(/Usage: tool/);
  });
});

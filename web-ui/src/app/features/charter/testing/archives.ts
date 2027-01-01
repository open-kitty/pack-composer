/** Archives of small packs, for tests. None is made with the code under test. */

export interface RawEntry {
  name: string;
  type?: string;
  text?: string;
  mode?: number;
  prefix?: string;
  /** What says which tar format it is. */
  magic?: string;
  /** Said in the header in place of the real size. */
  size?: string;
  /** Written in place of the right checksum. */
  checksum?: string;
}

/** One tar entry, written as told, right or wrong. */
export function rawEntry({ name, type = '0', text = '', mode = 0o644, prefix = '', magic = 'ustar\0' + '00', size, checksum }: RawEntry): Uint8Array {
  const body = new TextEncoder().encode(text);
  const bytes = new Uint8Array(512 + Math.ceil(body.length / 512) * 512);
  const put = (value: string, at: number) => bytes.set(new TextEncoder().encode(value), at);
  put(name, 0);
  put(mode.toString(8).padStart(7, '0'), 100);
  put(size ?? body.length.toString(8).padStart(11, '0'), 124);
  put('        ', 148);
  put(type, 156);
  put(magic, 257);
  put(prefix, 345);
  const sum = bytes.subarray(0, 512).reduce((a, b) => a + b, 0);
  put(checksum ?? sum.toString(8).padStart(6, '0') + '\0 ', 148);
  bytes.set(body, 512);
  return bytes;
}

export function rawTar(...entries: RawEntry[]): Uint8Array {
  return joined(...entries.map(rawEntry), new Uint8Array(1024));
}

export function joined(...parts: Uint8Array[]): Uint8Array {
  return new Uint8Array(parts.flatMap((p) => [...p]));
}

export async function gzipped(bytes: Uint8Array): Promise<Uint8Array<ArrayBuffer>> {
  const packed = new Response(bytes as Uint8Array<ArrayBuffer>).body!.pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(packed).arrayBuffer());
}

/** A pack with a text whose lines end in two ways, a script, a file that is not text, and a manifest. */
export const TEAM_RULES: Readonly<Record<string, string>> = {
  'pack.yaml': 'name: team-rules\npack_version: 1.0.0\n',
  'pack-manifest.yaml': 'files: []\n',
  'README.md': '# Team rules\n',
  'styleguides/names.styleguide.yaml': '# Kept as it is\ntitle:   Names\r\nscope: code\nunknown_field: 1\n',
  'assets/scan.py': 'print("hi")\n',
  'assets/logo.bin': '\0\u0001',
  'drg/fragment.yaml': 'nodes: []\n',
};

export function teamRules(changes: Record<string, string> = {}): Promise<Uint8Array<ArrayBuffer>> {
  const files = Object.entries({ ...TEAM_RULES, ...changes });
  return gzipped(rawTar(...files.map(([name, text]) => ({ name: `team-rules/${name}`, text, mode: name.endsWith('.py') ? 0o755 : 0o644 }))));
}

/**
 * The same three files as GNU tar writes them in its own format, as GNU tar
 * writes them with pax headers, and as `git archive` does. One path is 134
 * characters long; `assets/scan.py` is executable.
 */
export const BY_OTHER_PROGRAMS: Readonly<Record<string, string>> = {
  'GNU tar':
    'H4sIAAAAAAACA+2XyW6DMBRFWecrUFbt4jlMBimrfkD+obLAja2AiWzTKn9fky4i0UmRCpGaexYYMwiJ+4b7vBQd2aGVbhPNRRKoOD+vgen6xXlVlXkU82gB' +
    'BueFjePoTvEX/YVz0s8RBlfrn6ZZyaH/bfR3tTDseFpS/7SY6J/xMo3iBPrPztFq4x/WSq8fVxG45/w/ivrATqJr56j/ZVF8n/8Fn9Z/XhbI/yUwopPb+BIF' +
    'qzEKnl+ldbo32zhlCUtQGO4i/50/tXI/6OavZ4Hr/V+WZwX83xKwDds87Xqz32lzmHH++6n+Z1n5af6rwvy3g/63yn9B5x2dt/SmvSJBY68gr4Qn7agNMSPt' +
    'uDXhIKk3ktRgGisbqpWwovahiXzcahtSUjTh8f6Fwu+mMGKQGi9rM77ILp+exYCAm+r/q/+bzn95wvMK/m8R/bVvgwEcOwBsHgAAAAAAAAAAAAAA/4x3OfOg' +
    '0AAoAAA=',
  'GNU tar with pax headers':
    'H4sIAAAAAAACA+2X0WqDMBSGve5TSK+2i2MTZywUdr+LXewNxkGzJsxGSeLWvv2iG3RzlFKmLaznuzBqCAH/8x//JAsvcQO2raRbRNPAAksh+jEwHH/fc8Zz' +
    'FsUiOgOt82jD9tF1knzXH52TfvwyOF1/nuUp6X8p/V2BJml259OfZwP906XIo5iR/pPTWG38zVzp+e0sIq7b/w0Wr8kON9X4/T/PssP+z8Sw/y9zTv4/BwY3' +
    'chXva2DW1cDzm7RO12YV84QljBrDlfjf+V0l160uxz0LnJ7/UpFyyn8X1f8Jtw8Sy9AIFgj9BPQz8K69AoSucYBX6EE7qGqzlrZ7NOEioTYSVGtKK0so1LH+' +
    'n2b8p/53TPCQ/7ek/+TwnMcNenV/sBD+qj5aLHwoo8+pqgTVlxXULxC+PISzBqjutTbdwmS/dZ9E6N9zIf+PKPvR/Dc8/335n/Lf9HjtqxAAH4OWZDWCIAiC' +
    'IAiCIAiCIAiC+Gd8AGV9SEgAKAAA',
  'git archive':
    'H4sIAAAAAAACA+2Y326bMBTGue5TRL3aLszwPxwq9Q32DtHBPgloYBA4W/L2M/SiUqKsUlTY1p4fEsYYZMHnz+fYPZx2h6YrodlVCA6H5P3JInmez2XksoyN' +
    'KuGaCy2lUvN9rnRmkkOyAscxwBC7HLou/Om5t9ovP+4/QYuN7doWfXg2KLmWBq0FyJ3LC4G6EGJvOUhu3BaLkhcyUw8J8WEICC0bjg2O3xbrY/KDMfq2/+P1' +
    'hf9lPBJN/l9TfxhHDEsMgzv0V0pK0v+v6D9a8Gl/XlN/fhX/tREmyUj/xemH2ocvj1X9+JXi+ueO/z3YH+kZ2maZ/F/d9r/SV/O/kYL8vwIeWnzavI6Ch2kU' +
    '7H7iMNadf9rwNEszmhg+hf/HcG7wcKzde68F7sj/tDKC8r8VcEIrbkssrd3uhZW6FLhVkClR6q3SCh0UWhUm7eF07wbRW/s/QpoL/UUWE8DkRPovDtfFpodQ' +
    'Pd+YCIDNNTZX2a86VAzYFDRYqCCwemRN5w84TFUfT8g6j6w6ejegY7aCAWyI0eSlqXHsZRCxbs/if2dxrcGq6XbtpxfT167nTIQizz/jfwcBlsr/rtd/RglO' +
    '+d8a8b8OTUwAv0cTk9kIgiAIgiAIgiAI4oPyGz5mxgEAKAAA',
};

export function fromBase64(text: string): Uint8Array {
  return Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
}

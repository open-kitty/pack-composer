// Apart from relations.ts, because the routes use this in the first load.

/** The id in a URN such as `directive:DIRECTIVE_001`, which may hold colons itself. */
export function idOf(urn: string): string {
  return urn.slice(urn.indexOf(':') + 1);
}

/**
 * What a relations page is called: for its heading, and for the document while
 * the page is still on its way. An address names a node by its URN, or by kind
 * and id of its artefact.
 */
export function relationsTitle({ node, artifact }: { node?: string; artifact?: string }): string {
  if (node) return `Relations of ${idOf(node)}`;
  if (artifact) return `Relations of ${artifact.slice(artifact.indexOf('/') + 1) || artifact}`;
  return 'Relations';
}

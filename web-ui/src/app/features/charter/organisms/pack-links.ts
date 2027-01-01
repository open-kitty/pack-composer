import type { OfferingPack } from '../data-access/charter.models';

/** The pack at the other end of a dependency. */
export interface DependencyEnd {
  /** Its name in the offering, or the id the dependency gives if the offering has no such pack. */
  name: string;
  range?: string;
  /** Whether the offering has the pack. */
  held: boolean;
}

/** A pack with the dependencies it declares, and the same entries of the others read from the other end. */
export interface PackLinks {
  pack: OfferingPack;
  dependsOn: DependencyEnd[];
  neededBy: DependencyEnd[];
}

/**
 * The packs of an offering, their dependencies named by the names the same
 * offering gives. All in Charter's order; nothing is resolved here. The answer
 * names no parent pack, which Charter composes over as well.
 */
export function linkPacks(packs: OfferingPack[]): PackLinks[] {
  const links = packs.map<PackLinks>((pack) => ({ pack, dependsOn: [], neededBy: [] }));
  const byDescriptor = new Map(links.map((link) => [link.pack.descriptorPackId, link]));
  for (const { pack, dependsOn } of links) {
    for (const { descriptorPackId, range } of pack.dependsOn) {
      const other = byDescriptor.get(descriptorPackId);
      dependsOn.push({ name: other?.pack.packId ?? descriptorPackId, range, held: !!other });
      other?.neededBy.push({ name: pack.packId, range, held: true });
    }
  }
  return links;
}

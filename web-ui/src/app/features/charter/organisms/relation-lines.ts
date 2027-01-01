/** The part of a `DOMRect` the lines need. */
export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface LineGroup {
  dashed: boolean;
  /** The rows of the group that are shown. */
  rows: Box[];
}

/** The lines of one group: a comb that gathers its rows, and one curve between comb and card. */
export interface GroupLines {
  comb: string;
  curve: string;
  dashed: boolean;
}

/** How far the comb reaches from the group into the gap. */
const COMB = 22;

/**
 * The lines in the gap between a side and the card, as paths measured from the
 * gap's own corner. They stay inside the gap, so that no line lies over text.
 * An arrow goes the way the relation does: from the left side into the card,
 * from the card to the right side.
 */
export function relationLines(
  side: 'in' | 'out',
  gap: Box,
  card: Box,
  groups: LineGroup[],
): GroupLines[] {
  const width = gap.right - gap.left;
  // On a narrow window the gaps are not laid out.
  if (width <= 0) return [];

  const middle = (box: Box) => Math.round((box.top + box.bottom) / 2 - gap.top);
  const edge = side === 'in' ? 0 : width;
  const spine = side === 'in' ? COMB : width - COMB;
  const bend = Math.round(width * 0.65);

  return groups.flatMap(({ dashed, rows }, index) => {
    if (rows.length === 0) return [];
    const ys = rows.map(middle);
    const top = Math.min(...ys);
    const bottom = Math.max(...ys);
    const teeth = ys.map((y) => `M${edge} ${y}H${spine}`).join('');
    const from = Math.round((top + bottom) / 2);
    // The groups share the height of the card.
    const share = (card.bottom - card.top) / (groups.length + 1);
    const to = Math.round(card.top - gap.top + share * (index + 1));
    return {
      comb: `${teeth}M${spine} ${top}V${bottom}`,
      curve:
        side === 'in'
          ? `M${spine} ${from}C${bend} ${from} ${bend} ${to} ${width - 1} ${to}`
          : `M0 ${to}C${width - bend} ${to} ${width - bend} ${from} ${spine - 1} ${from}`,
      dashed,
    };
  });
}

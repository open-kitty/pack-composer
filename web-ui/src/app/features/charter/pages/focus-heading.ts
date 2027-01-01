/** Puts the focus on a heading, and scrolls only as far as needed; focus() alone may put it in the middle. */
export function focusHeading(heading: HTMLElement): void {
  heading.focus({ preventScroll: true });
  heading.scrollIntoView?.({ block: 'nearest' });
}

/**
 * Helpers for tests that read a box screen's text now that the standalone name MAXCOM is the wordmark image
 * (`<img alt="MAXCOM">`) and no longer a text node: the text is read with the alt text counted.
 */

/** The text of a node with every `<img>`'s alt text counted in its place (spaces kept as they are). */
export function textWithAlt(node: Node): string {
  if (node.nodeType === 3) return node.textContent ?? '';
  if (node.nodeType !== 1) return '';
  const el = node as Element;
  if (el.tagName === 'IMG') return el.getAttribute('alt') ?? '';
  let out = '';
  el.childNodes.forEach((c) => {
    out += textWithAlt(c);
  });
  return out;
}

const norm = (s: string) => s.replace(/\s+/g, ' ').trim();

/** The text of a node with alt text counted and white space collapsed. */
export function altText(node: Node): string {
  return norm(textWithAlt(node));
}

/**
 * The innermost element whose whole text (alt text counted, white space collapsed) is exactly `text`, or null:
 * what `getByText(text)` did while the name was text. Throws nothing; use `expect(...).not.toBeNull()`.
 */
export function findByAltText(root: ParentNode, text: string): Element | null {
  const want = norm(text);
  let found: Element | null = null;
  root.querySelectorAll('*').forEach((el) => {
    if (altText(el) !== want) return;
    // the innermost: an element none of whose element children carries the same whole text
    const inner = [...el.children].some((c) => altText(c) === want);
    if (!inner) found = found ?? el;
  });
  return found;
}

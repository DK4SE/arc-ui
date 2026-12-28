/**
 * Turns what is on screen into what it should be, and keeps every piece that is still wanted. A piece that stays can move:
 * a life that goes down, a slot that is spent. It also keeps the focus, and a click that was half done.
 * `data-is` says who a piece stands for. Without it the place decides.
 */
const ELEMENT = 1;
const who = node => (node.nodeType === ELEMENT ? node.getAttribute("data-is") : null);

export function patch(element, html) {
  const wanted = document.createElement("template");
  wanted.innerHTML = html;
  match(element, wanted.content);
}

/** Makes the children of `old` those of `next`. What `next` holds may be moved over. */
export function match(old, next) {
  const wanted = [...next.childNodes],
    names = new Set(wanted.map(who).filter(Boolean)),
    known = new Map();
  for (const child of [...old.childNodes]) {
    const name = who(child);
    if (!name) continue;
    if (names.has(name) && !known.has(name)) known.set(name, child);
    else child.remove();
  }
  let at = old.firstChild;
  for (const want of wanted) {
    const name = who(want),
      have = name ? known.get(name) : at && !who(at) ? at : null;
    known.delete(name);
    if (have?.nodeName !== want.nodeName) {
      old.insertBefore(want, at);
      continue;
    }
    if (have === at) at = at.nextSibling;
    else old.insertBefore(have, at);
    renew(have, want);
  }
  while (at) {
    const after = at.nextSibling;
    at.remove();
    at = after;
  }
}

function renew(have, want) {
  if (have.nodeType !== ELEMENT) {
    if (have.nodeValue !== want.nodeValue) have.nodeValue = want.nodeValue;
    return;
  }
  for (const name of have.getAttributeNames()) if (!want.hasAttribute(name)) have.removeAttribute(name);
  for (const name of want.getAttributeNames()) {
    const value = want.getAttribute(name);
    if (have.getAttribute(name) !== value) have.setAttribute(name, value);
  }
  match(have, want);
}

/** What stays on screen while a panel is drawn again. Without a browser: a small tree with the same methods. */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { match } from "../scripts/patch.mjs";

class Node {
  parent = null;
  childNodes = [];
  constructor(nodeName, attributes = {}, children = []) {
    this.nodeName = nodeName;
    this.nodeType = nodeName === "#text" ? 3 : 1;
    this.attributes = new Map(Object.entries(attributes));
    for (const child of children) this.insertBefore(child, null);
  }
  get firstChild() {
    return this.childNodes[0] ?? null;
  }
  get nextSibling() {
    return this.parent?.childNodes[this.parent.childNodes.indexOf(this) + 1] ?? null;
  }
  remove() {
    if (this.parent) this.parent.childNodes = this.parent.childNodes.filter(n => n !== this);
    this.parent = null;
  }
  insertBefore(node, before) {
    node.remove();
    const at = before ? this.childNodes.indexOf(before) : this.childNodes.length;
    assert.ok(at >= 0, "the place to insert at is not here");
    this.childNodes.splice(at, 0, node);
    node.parent = this;
  }
  getAttributeNames() {
    return [...this.attributes.keys()];
  }
  getAttribute(name) {
    return this.attributes.get(name) ?? null;
  }
  hasAttribute(name) {
    return this.attributes.has(name);
  }
  setAttribute(name, value) {
    this.attributes.set(name, value);
  }
  removeAttribute(name) {
    this.attributes.delete(name);
  }
}
const el = (attributes, ...children) => new Node("DIV", attributes, children);
const text = value => Object.assign(new Node("#text"), { nodeValue: value });
const plain = node =>
  node.nodeType === 3
    ? node.nodeValue
    : [node.nodeName, Object.fromEntries([...node.attributes].sort()), node.childNodes.map(plain)];

test("the same piece gets the new numbers: that is what lets it move", () => {
  const life = el({ style: "--at:1" }),
    root = el({}, el({ class: "card" }, life, text("41/41")));
  match(root, el({}, el({ class: "card bloodied" }, el({ style: "--at:0.2" }), text("9/41"))));
  assert.equal(root.childNodes[0].childNodes[0], life);
  assert.equal(life.getAttribute("style"), "--at:0.2");
  assert.deepEqual(plain(root), ["DIV", {}, [["DIV", { class: "card bloodied" }, [plain(life), "9/41"]]]]);
});
test("in a new turn each creature keeps its own piece", () => {
  const [a, b, c] = ["a", "b", "c"].map(id => el({ "data-is": id })),
    root = el({}, a, b, c);
  match(root, el({}, el({ "data-is": "b" }), el({ "data-is": "c" }), el({ "data-is": "a" })));
  assert.deepEqual(root.childNodes, [b, c, a]);
});
test("another creature does not take over the piece of the one before", () => {
  const root = el({}, el({ "data-is": "ann", style: "--at:1" })),
    ann = root.firstChild;
  match(root, el({}, el({ "data-is": "bob", style: "--at:0.1" })));
  assert.notEqual(root.firstChild, ann);
});
test("whatever was there, it becomes what it should be", () => {
  let seed = 7;
  const roll = n => (seed = (seed * 48271) % 2147483647) % n;
  const tree = depth =>
    Array.from({ length: roll(5) }, () => {
      if (!roll(5)) return text(`t${roll(4)}`);
      const node = new Node(["DIV", "SPAN", "B"][roll(3)], { class: `c${roll(3)}` }, depth ? tree(depth - 1) : []);
      // The same name twice too: a saved bar may hold one thing in two places.
      if (roll(2)) node.setAttribute("data-is", `k${roll(5)}`);
      return node;
    });
  const root = el({});
  for (let i = 0; i < 3000; i++) {
    const next = el({}, ...tree(3)),
      should = plain(next);
    match(root, next);
    assert.deepEqual(plain(root), should);
  }
});
test("the styles keep to the scale of ARC", () => {
  const loose = ["bar", "carved"].flatMap(name => [
    ...fs
      .readFileSync(new URL(`../styles/${name}.css`, import.meta.url), "utf8")
      .matchAll(/(?:font-size: [\d.]+px|border-radius: (?:[2-9]|\d\d)px|transition: \w+ [\d.])[^;]*/g)
  ]);
  assert.deepEqual(
    loose.map(m => m[0]),
    []
  );
});

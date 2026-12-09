// The <cite> interior grammar: its writing half is the inverse of its reading half (#477).
//
// `parseCiteInterior` reads an interior into citation items; `writeCiteInterior` writes
// items back as an interior. A re-serializer (the CLI's lift / lower) relies on the pair
// being inverses, so that it needs no knowledge of the grammar itself.

import assert from 'node:assert/strict';
import { parseCiteInterior, writeCiteInterior, citeArgsSource } from '../../src/interpreter/lib/cite-items.js';

// Interiors in every shape the grammar reads: key groups, each locator term, a bare-number
// locator, a multi-value locator, a prefix, a suffix with and without a locator, a suffix
// that starts with a number, and several items in one cite.
const INTERIORS = [
  '@smith2020',
  '@a, @b',
  '@a; @b',
  '@k, p. 4',
  '@k, pp. 10-12',
  '@k, 42',
  '@k, ch. 3',
  '@k, sec. 2',
  '@k, § 2.1',
  '@k, fig. 7',
  '@k, n. 5',
  '@k, vol. iv',
  '@k, para. 9',
  '@k, p. 4 7',
  'see @k',
  'see @k, p. 4',
  '@k, and passim',
  '@k and passim',
  '@k, p. 4, 12 more',
  '@k, p. foo',
  'see @a, ch. 3; @b, pp. 10-12; cf. @c and elsewhere',
  '@k, sec. 2, p. 9',
];

export function run() {
  let count = 0;

  // write ∘ parse is the identity on what parse produces: reading an interior, writing the
  // items, and reading that again gives the same items.
  for (const interior of INTERIORS) {
    const first = parseCiteInterior(interior);
    assert.equal(first.kind, 'items', `"${interior}" is read under the item grammar`);
    assert.deepEqual(first.malformed, [], `"${interior}" has no malformed item (the premise of this test)`);
    const written = writeCiteInterior(first.items);
    const second = parseCiteInterior(written);
    assert.deepEqual(second, first, `"${interior}" → items → "${written}" → the same items`);
    count++;
  }

  // …and writing is stable: the written interior, read and written again, is unchanged.
  for (const interior of INTERIORS) {
    const written = writeCiteInterior(parseCiteInterior(interior).items);
    assert.equal(writeCiteInterior(parseCiteInterior(written).items), written, `writing "${interior}" is a fixed point`);
    count++;
  }

  // A parsed cite is written back exactly as typed — generic attributes and all, and a
  // legacy bare-key interior left alone. The generic writer is not consulted.
  const unused = () => { throw new Error('the generic attribute writer must not be called for a parsed cite'); };
  for (const raw of ['style=narrative @k, sec. 2, p. 9', '@a, @b', 'a, b', '#c1 .x @k, p. 4']) {
    assert.equal(citeArgsSource({ rawArgs: raw, atRefs: ['k'] }, unused), ' ' + raw, `rawArgs "${raw}" is written verbatim`);
    count++;
  }

  // A synthesized cite (no rawArgs): its keys are written as items the grammar reads back
  // one per key; every other attribute is left to the caller's generic writer.
  const generic = (node) => {
    assert.deepEqual(node.atRefs, [], 'the keys are not handed to the generic writer a second time');
    return ' style=narrative';
  };
  const synthesized = citeArgsSource({ rawArgs: '', atRefs: ['a', 'b'], kwargs: { style: 'narrative' } }, generic);
  assert.equal(synthesized, ' @a; @b style=narrative', 'a synthesized cite: its keys as items, then generic attributes');
  assert.deepEqual(parseCiteInterior(synthesized).items.map((item) => item.key), ['a', 'b'], 'the keys read back as two items');
  assert.equal(citeArgsSource({ rawArgs: '', atRefs: [] }, () => ''), '', 'a cite with no arguments writes none');
  count += 3;

  console.log(`PASS: cite-items — the writing half is the inverse of the reading half (${count} checks)`);
}

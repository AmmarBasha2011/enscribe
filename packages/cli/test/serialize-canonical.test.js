// Unit bindings for the canonical serializer (#477).
//
// The register round-trip guard (register-roundtrip.test.js) states the law over whole
// documents. The tests here bind single mechanisms of the serializer to their one source,
// so that source cannot grow without the serializer following.
import assert from 'node:assert';
import { liftToCanonicalMdast } from '@enscribejs/enscribe';
import { defaultEnscribeTagAttrs } from '@enscribejs/enscribe/interpreter/lib/default-tag-attrs';
import { TAGNAME_TO_SIGIL } from '@enscribejs/enscribe/core/tagname-sigil-map';
import { parseCiteInterior } from '@enscribejs/enscribe/interpreter/lib/cite-items';
import { serializeCanonical } from '../src/serialize-canonical.js';

const TARGETS = ['canonical', 'shorthand', 'markdown'];

/** The first enscribeTag named `tagname` in a lift tree (document order). */
function findTag(node, tagname) {
  if (!node || typeof node !== 'object') return null;
  if (node.type === 'enscribeTag' && node.tagname === tagname) return node;
  for (const key of ['children', 'content']) {
    if (Array.isArray(node[key])) for (const child of node[key]) { const hit = findTag(child, tagname); if (hit) return hit; }
  }
  return null;
}

// ── Attributes: every field of a tag node survives every form ────────────────────────────
//
// `defaultEnscribeTagAttrs()` is the single statement of a tag node's attribute block. Each
// of its fields is either an attribute the serializer writes (one sample below) or is named
// in NOT_AN_ATTRIBUTE with the reason. A field added to the factory lands in neither list
// and fails here — so a new field cannot be added without the serializer handling it or
// this file saying why it need not.
const ATTRIBUTE_SAMPLES = {
  id:         '#key',
  classes:    '.wide',
  atRefs:     '@fig:one',
  positional: 'python',
  kwargs:     'width=50%',
  booleans:   '-numbered',
};
const NOT_AN_ATTRIBUTE = {
  rawArgs:     'the verbatim source text of the attributes above, kept for tags whose arguments are their own language (cite)',
  selfClosing: 'the form the tag was written in (`<tag />`), not an attribute of it',
};

// Every form a tag can be written in, with ATTRS marking where its attributes go: the three
// named forms, and the sigil form of every tag the cipher map gives a sigil.
const NAMED_FORMS = [
  { tagname: 'aside', source: '<aside ATTRS | Alpha bravo.>\n' },
  { tagname: 'aside', source: '<aside ATTRS>\nAlpha bravo.\n\nCharlie delta.\n</aside>\n' },
  { tagname: 'hr',    source: 'Alpha.\n\n<hr ATTRS />\n\nBravo.\n' },
];
const SIGIL_FORMS = Object.entries(TAGNAME_TO_SIGIL).map(([tagname, sigil]) => ({
  tagname,
  source: `Alpha.\n\n<${sigil} ATTRS | bravo ${sigil}>\n\nCharlie.\n`,
}));

const attributeBlock = (node) =>
  Object.fromEntries(Object.keys(defaultEnscribeTagAttrs()).filter((f) => !(f in NOT_AN_ATTRIBUTE)).map((f) => [f, node[f]]));

function attributeFieldsSurviveEveryForm() {
  for (const field of Object.keys(defaultEnscribeTagAttrs())) {
    assert.ok(field in ATTRIBUTE_SAMPLES || field in NOT_AN_ATTRIBUTE,
      `tag-node field "${field}" is new: the serializer must write it (add a sample here) or this file must say why it is not an attribute`);
  }
  let checks = 0;
  for (const [field, sample] of Object.entries(ATTRIBUTE_SAMPLES)) {
    for (const { tagname, source } of [...NAMED_FORMS, ...SIGIL_FORMS]) {
      const before = findTag(liftToCanonicalMdast(source.replace('ATTRS', sample)), tagname);
      assert.ok(before, `sample source for <${tagname}> with ${sample} parses to a <${tagname}> node`);
      for (const target of TARGETS) {
        const written = serializeCanonical(liftToCanonicalMdast(source.replace('ATTRS', sample)), { target });
        const after = findTag(liftToCanonicalMdast(written), tagname);
        assert.ok(after, `<${tagname}> with ${sample} is still a <${tagname}> after serializing to ${target}: ${JSON.stringify(written)}`);
        assert.deepStrictEqual(attributeBlock(after), attributeBlock(before),
          `${field} (${sample}) on <${tagname}> survives serializing to ${target}: ${JSON.stringify(written)}`);
        checks++;
      }
    }
  }
  return checks;
}

// A flag has a second home: the gate keeps some flags in `kwargs` as real booleans (a
// structured child's `+corresponding`). It must come back as a flag, not as `name=true`.
function flagKeptInKwargsSurvives() {
  const source = '<meta>\n<author +corresponding | Ada Lovelace>\n</meta>\n\nAlpha.\n';
  const before = findTag(liftToCanonicalMdast(source), 'author');
  assert.strictEqual(before.kwargs.corresponding, true, 'the gate keeps +corresponding in kwargs as a boolean (the premise of this test)');
  for (const target of TARGETS) {
    const written = serializeCanonical(liftToCanonicalMdast(source), { target });
    const after = findTag(liftToCanonicalMdast(written), 'author');
    assert.deepStrictEqual(attributeBlock(after), attributeBlock(before), `a boolean-valued kwarg survives serializing to ${target}: ${JSON.stringify(written)}`);
  }
}

// ── Attribute values: whatever the value, it reads back as itself ────────────────────────
//
// The serializer writes a value bare when the grammar reads the bare spelling back, and
// quoted otherwise; it asks the grammar's parser rather than keeping a copy of its rule.
// These values sit on both sides of that line. (Not here: a value holding a newline, or
// both quote characters. Quoted values have no escape, so the grammar has no spelling for
// them at all — a grammar gap, not a serializer one.)
const AWKWARD_VALUES = [
  'plain', '50%', '3', 'true', 'α', 'a=b', 'a/', 'a\\b', '#sec', '.cls', './next.html',   // read back bare
  '@fig:x', '-neg', '+pos', '[x]', 'a]b', 'a,b', 'a b', 'a|b', 'a>b', 'a<b', '',          // need quotes
  "it's", 'say "hi"', 'https://example.org/a,b?c=d&e=f',
];

function attributeValuesReadBack() {
  const source = '<aside width=PLACEHOLDER | Alpha bravo.>\n';
  for (const value of AWKWARD_VALUES) {
    const tree = liftToCanonicalMdast(source);
    findTag(tree, 'aside').kwargs.width = value;
    for (const target of TARGETS) {
      const written = serializeCanonical(tree, { target });
      const after = findTag(liftToCanonicalMdast(written), 'aside');
      assert.ok(after, `the tag carrying width=${JSON.stringify(value)} is still a tag after serializing to ${target}: ${JSON.stringify(written)}`);
      assert.deepStrictEqual(attributeBlock(after), { ...attributeBlock(findTag(tree, 'aside')) },
        `attribute value ${JSON.stringify(value)} reads back as itself after serializing to ${target}: ${JSON.stringify(written)}`);
    }
  }
}

// ── A tag whose arguments are their own language: <cite> ─────────────────────────────────
//
// The interior of a <cite> is written by the module that reads it (cite-items.js; its own
// test checks the two halves are inverses). What is bound here is that the serializer goes
// through it for BOTH shapes of cite node: a parsed one (the interior verbatim) and one an
// importer built (keys in the @ref channel, no verbatim interior).
function citeInteriorsSurvive() {
  const keysRead = (source) => {
    const cite = findTag(liftToCanonicalMdast(source), 'cite');
    return parseCiteInterior(cite.rawArgs).items.map((item) => [item.key, item.label, item.locator]);
  };
  for (const target of TARGETS) {
    const parsed = 'See <cite see @a, ch. 3; @b, pp. 10-12>.\n';
    const written = serializeCanonical(liftToCanonicalMdast(parsed), { target });
    assert.deepStrictEqual(keysRead(written), keysRead(parsed), `a parsed cite keeps its items after serializing to ${target}: ${JSON.stringify(written)}`);

    const tree = liftToCanonicalMdast('See <cite @a>.\n');
    Object.assign(findTag(tree, 'cite'), { rawArgs: '', atRefs: ['a', 'b'] }); // the importers' shape
    const synthesized = serializeCanonical(tree, { target });
    assert.deepStrictEqual(keysRead(synthesized).map(([key]) => key), ['a', 'b'],
      `an importer-built two-key cite reads back as two items after serializing to ${target}: ${JSON.stringify(synthesized)}`);
  }
}

// ── A `|` inside raw sigil content ───────────────────────────────────────────────────────
//
// In a sigil form the first `|` separates attributes from content. Raw content (math, code)
// that holds a `|` of its own must therefore come back with the separator written ahead of
// it. Checked for every sigil whose content is raw text — taken from the cipher map, so a
// sigil added there is covered here.
function rawContentWithPipeSurvives() {
  let sigils = 0;
  for (const [tagname, sigil] of Object.entries(TAGNAME_TO_SIGIL)) {
    const source = `Alpha.\n\n<${sigil} | a|b ${sigil}>\n\nCharlie.\n`;
    const before = findTag(liftToCanonicalMdast(source), tagname);
    if (typeof before.content !== 'string') continue; // a section sigil: its content is a parsed title
    sigils++;
    assert.ok(before.content.includes('a|b'), `<${sigil} | a|b ${sigil}> parses to raw content holding the pipe (the premise of this test)`);
    for (const target of TARGETS) {
      const written = serializeCanonical(liftToCanonicalMdast(source), { target });
      const after = findTag(liftToCanonicalMdast(written), tagname);
      assert.ok(after, `<${tagname}> is still a <${tagname}> after serializing to ${target}: ${JSON.stringify(written)}`);
      assert.strictEqual(after.content, before.content, `raw content holding a | survives in the ${sigil} sigil, target ${target}: ${JSON.stringify(written)}`);
      assert.deepStrictEqual(attributeBlock(after), attributeBlock(before), `…and gains no attribute, target ${target}: ${JSON.stringify(written)}`);
    }
  }
  return sigils;
}

// ── Totality: no node type serializes to nothing ─────────────────────────────────────────
//
// A node type the serializer has no case for must never vanish and must never be guessed
// at: a visible marker naming the type is written where the node stood. Checked with types
// that do not exist, at block and at inline position, with and without children — so the
// rule is about "any type without a case", not about a list of known ones.
function unknownNodeTypesLeaveAMarker() {
  const tree = {
    type: 'root',
    children: [
      { type: 'paragraph', children: [{ type: 'text', value: 'Alpha ' }, { type: 'inventedInline', value: 'x' }, { type: 'text', value: ' bravo.' }] },
      { type: 'inventedBlock', children: [{ type: 'paragraph', children: [{ type: 'text', value: 'Charlie.' }] }] },
      { type: 'paragraph', children: [{ type: 'inventedInlineParent', children: [{ type: 'text', value: 'delta' }] }] },
    ],
  };
  for (const target of TARGETS) {
    const written = serializeCanonical(tree, { target });
    for (const type of ['inventedInline', 'inventedBlock', 'inventedInlineParent']) {
      assert.ok(written.includes(`"${type}"`), `a "${type}" node leaves a marker naming it (target ${target}): ${JSON.stringify(written)}`);
    }
    assert.ok(written.includes('Alpha ') && written.includes(' bravo.'), `the nodes around an unknown one are still written (target ${target})`);
    assert.ok(!written.includes('Charlie') && !written.includes('delta'), `an unknown node's children are not guessed at (target ${target}): ${JSON.stringify(written)}`);
  }
}

// An error node is written as the source it was read from: both shapes (core/error-nodes.js),
// at block and at inline position.
function errorNodesKeepTheirSource() {
  const sources = [
    '<aside | Alpha \\z bravo.>\n',                        // inline, inside tag content: an unknown escape (a parse error with its source)
    '<aside | never closed\n\nand more text.\n',            // block: a pipe tag that never closes (source variant)
    '<article>\n\nBody text with no closing tag.\n',        // block: a long-form opener that never closes (tag-fields variant)
  ];
  const errorNodes = (node, out = []) => {
    if (!node || typeof node !== 'object') return out;
    if (node.type === 'enscribeTagError' || node.type === 'enscribeParseError') out.push(node.source ?? node.content);
    for (const key of ['children', 'content']) if (Array.isArray(node[key])) node[key].forEach((child) => errorNodes(child, out));
    return out;
  };
  for (const source of sources) {
    const before = errorNodes(liftToCanonicalMdast(source));
    assert.ok(before.length > 0, `${JSON.stringify(source)} parses to an error node (the premise of this test)`);
    for (const target of TARGETS) {
      const written = serializeCanonical(liftToCanonicalMdast(source), { target });
      assert.deepStrictEqual(errorNodes(liftToCanonicalMdast(written)), before, `the error node of ${JSON.stringify(source)} survives serializing to ${target}: ${JSON.stringify(written)}`);
    }
  }
}

// ── Strict mode: nothing is written in a register the document has switched off ──────────
//
// A document says which registers it reads (`<config strict-mode=…>`). Whatever target is
// asked for, the output must still be read as the same tags by that same document. Checked
// for every strict mode against every target.
function everyTargetIsReadInEveryStrictMode() {
  const tagnames = (node, out = []) => {
    if (!node || typeof node !== 'object') return out;
    if (node.type === 'enscribeTag') out.push(node.tagname);
    for (const key of ['children', 'content']) if (Array.isArray(node[key])) node[key].forEach((child) => tagnames(child, out));
    return out;
  };
  for (const mode of ['off', 'sigil', 'canonical']) {
    const source = `<config strict-mode=${mode} />\n\n<section #s1 | A title>\n\nSome <b | bold> and <i | italic> text.\n\n<sub-section | Deeper>\n\nMore.\n`;
    const before = tagnames(liftToCanonicalMdast(source));
    assert.ok(before.includes('section') && before.includes('b'), `the strict-mode=${mode} sample parses to its tags (the premise of this test)`);
    for (const target of TARGETS) {
      const written = serializeCanonical(liftToCanonicalMdast(source), { target });
      assert.deepStrictEqual(tagnames(liftToCanonicalMdast(written)), before,
        `a strict-mode=${mode} document still reads its own ${target} output as the same tags: ${JSON.stringify(written)}`);
    }
  }
}

// ── Lists: the markdown idiom is used only for a list it can hold ────────────────────────
//
// Whatever arguments a list carries, and whatever sits next to it, the lists read back
// after serializing are the lists that went in: same count, same kind, same start, same
// marker, same direction, same number of items. Under the markdown target this is the
// idiom's limit (round-trip law 6); under the other two it is the `<list>` form itself.
function listsSurviveWhateverTheyCarry() {
  const signature = (node, out = []) => {
    if (!node || typeof node !== 'object') return out;
    if (node.type === 'list') {
      out.push({ ordered: node.ordered === true, start: node.start ?? null, style: node.data?.hProperties?.style ?? null,
        reversed: Boolean(node.data?.hProperties?.reversed), items: node.children.length });
    }
    for (const key of ['children', 'content']) if (Array.isArray(node[key])) node[key].forEach((child) => signature(child, out));
    return out;
  };
  const items = '<li> one\n<li> two\n';
  const sources = {
    'plain':                 `<list>\n${items}</list>\n`,
    'ordered':               `<list ordered>\n${items}</list>\n`,
    'ordered start':         `<list ordered start=3>\n${items}</list>\n`,
    'marker':                `<list marker=square>\n${items}</list>\n`,
    'ordered marker':        `<list ordered marker=lower-roman>\n${items}</list>\n`,
    'reversed':              `<list ordered reversed>\n${items}</list>\n`,
    'everything':            `<list ordered marker=lower-roman start=3 reversed>\n${items}</list>\n`,
    'two bullet lists':      `<list>\n${items}</list>\n\n<list>\n<li> three\n</list>\n`,
    'two ordered lists':     `<list ordered>\n${items}</list>\n\n<list ordered>\n<li> three\n</list>\n`,
    'three bullet lists':    `<list>\n${items}</list>\n\n<list>\n<li> three\n</list>\n\n<list>\n<li> four\n</list>\n`,
    'ordered then bullets':  `<list ordered>\n${items}</list>\n\n<list>\n<li> three\n</list>\n`,
    'lists in a tag':        `<aside>\n<list>\n${items}</list>\n\n<list>\n<li> three\n</list>\n</aside>\n`,
  };
  for (const [name, source] of Object.entries(sources)) {
    const before = signature(liftToCanonicalMdast(source));
    for (const target of TARGETS) {
      const written = serializeCanonical(liftToCanonicalMdast(source), { target });
      assert.deepStrictEqual(signature(liftToCanonicalMdast(written)), before, `lists (${name}) read back the same after serializing to ${target}: ${JSON.stringify(written)}`);
    }
  }
  return Object.keys(sources).length;
}

// ── Angle brackets and pipes in text, inside tag content ─────────────────────────────────
//
// Text that holds `<`, `>` or `|` must read back as the same text wherever it sits: in pipe
// content, in nested tags, in a title (named, sigil and markdown forms), in a list item.
// (One place is left out: a `|` in a section title. In the sigil form the parser takes even
// an escaped `|` for the attribute separator — a parser root, registered as class U8 with
// its own fixture in the round-trip guard. The title sample below holds brackets only.)
function bracketsAndPipesInTextSurvive() {
  const text = (node, out = []) => {
    if (!node || typeof node !== 'object') return out;
    if (node.type === 'text') out.push(node.value);
    for (const key of ['children', 'content']) if (Array.isArray(node[key])) node[key].forEach((child) => text(child, out));
    return out.join('');
  };
  const brackets = 'the tag &lt;aside&gt; holds 1 &lt; 2 &gt; 0';
  const prose = `${brackets} and a \\| b`;
  const sources = [
    `Alpha ${prose}.\n`,
    `<aside | Alpha ${prose}.>\n`,
    `<aside | Alpha <b | ${prose}> bravo.>\n`,
    `<aside>\nAlpha ${prose}.\n\nCharlie <i | ${prose}>.\n</aside>\n`,
    `<section | Title: ${brackets}>\n\nBody.\n`,
    `<list>\n<li> ${prose}\n<li> two\n</list>\n`,
  ];
  for (const source of sources) {
    const before = text(liftToCanonicalMdast(source));
    assert.ok(before.includes('<aside>') && before.includes('2 > 0'), `${JSON.stringify(source)} parses to text holding the brackets (the premise of this test)`);
    for (const target of TARGETS) {
      const written = serializeCanonical(liftToCanonicalMdast(source), { target });
      assert.strictEqual(text(liftToCanonicalMdast(written)), before, `text holding < > | reads back the same after serializing to ${target}: ${JSON.stringify(written)}`);
    }
  }
  return sources.length;
}

export function run_tests() {
  const checks = attributeFieldsSurviveEveryForm();
  console.log(`PASS: every tag-node attribute field survives every tag form (${checks} field × form × target checks)`);
  flagKeptInKwargsSurvives();
  console.log('PASS: a flag the gate keeps in kwargs is written back as a flag');
  attributeValuesReadBack();
  console.log(`PASS: attribute values read back as themselves (${AWKWARD_VALUES.length} values, bare and quoted)`);
  citeInteriorsSurvive();
  console.log('PASS: a <cite> interior survives, parsed or importer-built');
  const sigils = rawContentWithPipeSurvives();
  console.log(`PASS: raw content holding a | survives in every raw-content sigil (${sigils} sigils)`);
  unknownNodeTypesLeaveAMarker();
  console.log('PASS: a node type with no case leaves a visible marker (never dropped, never guessed at)');
  errorNodesKeepTheirSource();
  console.log('PASS: error nodes are written back as their source');
  everyTargetIsReadInEveryStrictMode();
  console.log('PASS: every target is written in a register the document reads (3 strict modes × 3 targets)');
  const lists = listsSurviveWhateverTheyCarry();
  console.log(`PASS: lists read back the same whatever arguments and neighbours they have (${lists} shapes × 3 targets)`);
  const places = bracketsAndPipesInTextSurvive();
  console.log(`PASS: text holding < > | reads back the same wherever it sits (${places} places × 3 targets)`);
}

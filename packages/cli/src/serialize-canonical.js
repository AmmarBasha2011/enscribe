// Canonical-Enscribe serializer for `enscribe lift`.
//
// Walks the post-normalize mdast tree (from liftToCanonicalMdast) and emits
// equivalent Enscribe source in canonical named-tag form. The output, re-parsed
// and re-normalized, reproduces the same tree (round-trip fidelity) for common
// documents; pathological edge cases (see the LIMITATIONS notes below) may need
// manual cleanup.
//
// Three deviations from "pure named tags", all forced by round-trip fidelity —
// the named form of these would NOT re-parse to the same tree, so the canonical
// form that DOES round-trip is used instead:
//
//   1. inline / display math → the `<$ … $>` / `<$$ … $$>` sigils, and inline
//      code / code blocks → the `` <`…`> `` / `<``` … ```>` sigils. These tags'
//      content is OPAQUE, but their canonical *names* (`inline-math`, `code-block`,
//      …) are not registered as opaque content handlers (only the sigils are), so
//      `<inline-math>x^2</inline-math>` re-parses as prose and loses the math.
//      The sigils are the canonical Enscribe forms for these opaque elements.
//   2. Lists re-emit as the canonical `<list>` / `<li>` open-marker construct
//      (notes/specs/lists.md); the `markdown` target keeps the bare `- item` /
//      `1. item` idiom.
//   3. Markdown links de-lift to `<span>` during normalization (Enscribe has no
//      markdown-link form); the span's literal text is preserved.

// Section tagnames derive from the interpreter's single source (#224), so the serializer
// can never disagree with the parser/interpreter on the section ladder.
import { SECTION_TAGNAMES } from '@enscribejs/enscribe/interpreter/lib/section-kinds';
// A tag's sigil comes from the cipher map (DESIGN.md §"Lift and lower": its tagname → sigil
// direction is this pass's). No sigil is spelled out by hand in this file.
import { TAGNAME_TO_SIGIL } from '@enscribejs/enscribe/core/tagname-sigil-map';
// The grammar's generated parser: asked which attribute values read back bare (quoteKwarg).
import { parse as parseTag } from '@enscribejs/enscribe/parser/generated/parser';
// The <cite> interior grammar's own writer (see ARGUMENT_INTERIORS).
import { citeArgsSource } from '@enscribejs/enscribe/interpreter/lib/cite-items';

// Tags whose content is opaque and round-trips via their named long form
// (these names ARE registered opaque handlers). Emitted verbatim, no escaping.
// #22 slice 3: `diagram` is the canonical host for the external diagram engines
// (the legacy `mermaid`/`abc` tags are now gate shorthands → `<diagram …>`), so
// the serializer must treat `<diagram mermaid | …>` as opaque-named — its
// content (Mermaid `-->`, etc.) needs the truly-opaque long form to round-trip.
const OPAQUE_NAMED = new Set(['table', 'library', 'diagram', 'mermaid', 'abc', 'math', 'csv', 'tsv', 'matrix', 'cases', 'align', 'eqnarray']);

// Structural section tags: title lives in `content`; body is a sibling. Derived from
// the interpreter's SECTION_TAGNAMES.
const SECTION_TAGS = new Set(SECTION_TAGNAMES);

// Apparatus containers serialized as multi-line long form holding block children.
const BLOCK_CONTAINER_TAGS = new Set(['data', 'config', 'meta', 'bibliography']);

// Output register, set per-call (synchronous; no concurrency). Drives the
// form-selection deviations of `enscribe lower`:
//   'canonical' — pure named tags (the `lift` default; round-trip-faithful).
//   'shorthand' — section sigils (`<# T #>`) where they exist; else canonical.
//   'markdown'  — markdown heading / bold / italic / strike where they exist;
//                 else shorthand/canonical (Enscribe-only elements stay).
let TARGET = 'canonical';

/**
 * Serialize a tree (Root) to Enscribe source.
 * @param {import('mdast').Root} tree
 * @param {{ target?: 'canonical'|'shorthand'|'markdown' }} [opts]
 */
export function serializeCanonical(tree, { target = 'canonical' } = {}) {
  TARGET = target;
  const body = serializeBlocks(tree.children ?? []);
  return body.replace(/\n+$/, '') + '\n';
}

/** Join block-level nodes with blank lines. */
function serializeBlocks(nodes) {
  const parts = [];
  for (const n of nodes) {
    const s = serializeBlock(n);
    if (s != null && s.length > 0) parts.push(s);
  }
  return parts.join('\n\n');
}

function serializeBlock(node) {
  switch (node.type) {
    case 'paragraph':     return serializeInline(node.children ?? []);
    case 'text':          return escapeText(node.value ?? '', false); // stray top-level text
    case 'thematicBreak': return '---';
    case 'html':          return node.value ?? '';                    // raw HTML verbatim
    case 'blockquote':    return serializeBlockquote(node);
    case 'list':          return serializeList(node);
    case 'code':          return fence(node.lang, node.value ?? '');  // native fenced code
    case 'enscribeTag':   return serializeTag(node, /* block */ true);
    default:
      if (Array.isArray(node.children)) return serializeBlocks(node.children);
      return '';
  }
}

/**
 * Serialize an inline node sequence to canonical Enscribe source, independent of
 * any in-flight `serializeCanonical` target. Used by the JATS importer (#105) to
 * turn converted table-cell content (math / cite / note / formatting nodes) into
 * the inline source it embeds in a `<table csv parse-columns=…>` cell, which #21's
 * cell-parse plugin then re-parses to the same nodes on both render channels.
 *
 * @param {Array} nodes - inline mdast / enscribeTag nodes
 * @returns {string} canonical Enscribe inline source
 */
export function inlineToCanonicalSource(nodes) {
  const prev = TARGET;
  TARGET = 'canonical';
  try {
    return serializeInline(nodes);
  } finally {
    TARGET = prev;
  }
}

/** Serialize an inline node sequence (paragraph children, pipe content). */
function serializeInline(nodes) {
  let out = '';
  for (const n of nodes ?? []) {
    if (n == null) continue;
    switch (n.type) {
      case 'text':       out += escapeText(n.value ?? '', true); break;
      case 'strong':     out += `<b>${serializeInline(n.children)}</b>`; break;
      case 'emphasis':   out += `<i>${serializeInline(n.children)}</i>`; break;
      case 'inlineCode': out += '`' + (n.value ?? '') + '`'; break;     // opaque verbatim
      case 'break':      out += '\n'; break;
      case 'enscribeTag': out += serializeTag(n, /* block */ false); break;
      default:
        if (Array.isArray(n.children)) out += serializeInline(n.children);
        else if (typeof n.value === 'string') out += escapeText(n.value, true);
    }
  }
  return out;
}

// ─── enscribeTag serialization ───────────────────────────────────────────────

function serializeTag(node, block) {
  const tag = node.tagname;

  // `lower --markdown`: the inline elements that have a markdown idiom. Only the
  // plain (attribute-free) cases reduce; an id/class/kwarg has no markdown home,
  // so those fall through to the canonical/shorthand named form.
  if (TARGET === 'markdown' && attrs(node) === '') {
    const inner = () => serializeInline(unwrapParagraph(node.content));
    if (tag === 'b' || tag === 'strong') return `**${inner()}**`;
    if (tag === 'i' || tag === 'em')     return `*${inner()}*`;
    if (tag === 's' || tag === 'del')    return `~~${inner()}~~`;
  }

  // Opaque math / code → canonical sigil forms (see deviation 1 above).
  if (tag in TAGNAME_TO_SIGIL && !SECTION_TAGS.has(tag)) {
    const c = typeof node.content === 'string' ? node.content : '';
    // Raw content is not scanned, so a `|` in it is a bare one: it needs the separator
    // written ahead of it, or it would be read as the separator itself.
    return sigilForm(node, c, c.includes('|'));
  }

  // Apparatus / structural containers → multi-line long form holding blocks.
  if (BLOCK_CONTAINER_TAGS.has(tag) && Array.isArray(node.content)) {
    return `${opener(node)}>\n${serializeBlocks(node.content)}\n</${tag}>`;
  }

  // Opaque named DSL/data tags (content is a verbatim string). Pipe-form content
  // is escape-processed by the grammar even for opaque tags, so content with
  // backslashes / angle brackets / pipes (LaTeX math envs, Mermaid `-->`, …) must
  // use the truly-opaque LONG form; simple content (CSV, BibTeX) stays pipe-form.
  if (OPAQUE_NAMED.has(tag) && typeof node.content === 'string') {
    if (/[\\<>|]/.test(node.content)) {
      let c = node.content;
      if (!c.startsWith('\n')) c = '\n' + c; // opener `>` must be followed by a line ending
      if (!c.endsWith('\n')) c = c + '\n';
      return `${opener(node)}>${c}</${tag}>`;
    }
    return `${opener(node)} |${node.content}>`;
  }

  // Section tags: the title is in `content` (a paragraph).
  if (SECTION_TAGS.has(tag)) {
    const title = serializeInline(unwrapParagraph(node.content));
    if (TARGET !== 'canonical') {
      // markdown heading only when there are no attributes to carry; otherwise the
      // section sigil (which can hold them) is the closest reduction. The markdown
      // heading marker is the section's sigil itself (`##` ↔ `<## … ##>`).
      if (TARGET === 'markdown' && attrs(node) === '') return `${TAGNAME_TO_SIGIL[tag]} ${title}`;
      return sigilForm(node, ` ${title} `);
    }
    return `${opener(node)} | ${title}>`;
  }

  // Self-closing / attribute-only tags (no content): cite/ref (via @refs), hr, etc.
  // #457: a self-closing FRAMEABLE whose caption=/title= kwarg the gate lifted into a
  // <caption>/<title> CHILD arrives here with selfClosing===true but a non-empty content.
  // The bare `… />` form would drop that lifted child — the caption/title vanishes from
  // lift/lower output. So a self-closing node that HAS gained content yields to the
  // content-bearing path below; a genuinely empty self-closing tag still self-closes.
  if (node.selfClosing && !hasNonEmptyContent(node)) return `${opener(node)} />`;
  if (node.content == null) return `${opener(node)}>`;

  // Content-bearing tag. Pipe form for inline-ish content, long form for blocks.
  const content = node.content;
  if (typeof content === 'string') {
    return `${opener(node)} |${content}>`;
  }
  if (isInlineContent(content)) {
    return `${opener(node)} | ${serializeInline(unwrapParagraph(content))}>`;
  }
  // Block content → long form.
  return `${opener(node)}>\n${serializeBlocks(content)}\n</${tag}>`;
}

/** Reconstruct the opening `<tagname …attrs` (no closing `>`). */
function opener(node) {
  return '<' + node.tagname + attrs(node);
}

/**
 * A tag's attributes as source: each one with its leading space, '' when there are none.
 *
 * This is THE statement of which node fields are attributes. The named opener and every
 * sigil form write through it, so no form can carry fewer attributes than another.
 * serialize-canonical.test.js binds it to the tag-node factory (defaultEnscribeTagAttrs):
 * a field added there must be written here, or be declared not an attribute there.
 */
function attrs(node) {
  const interior = ARGUMENT_INTERIORS.get(node.tagname);
  return interior ? interior(node, genericAttrs) : genericAttrs(node);
}

// A tag whose arguments region is its own language (shorthand-syntax.md §"Per-tag argument
// interiors") has that region written by the module that reads it; this file holds no
// knowledge of any such language. One tag has one today.
const ARGUMENT_INTERIORS = new Map([['cite', citeArgsSource]]);

/** The attributes every tag shares, each field written by its generic rule. */
function genericAttrs(node) {
  let s = '';
  if (node.id) s += ' #' + node.id;
  for (const c of node.classes ?? []) s += ' .' + c;
  for (const r of node.atRefs ?? []) s += ' @' + r;
  for (const p of node.positional ?? []) s += ' ' + p;
  for (const [k, v] of Object.entries(node.kwargs ?? {})) {
    // The gate's second home for a flag: it keeps some flags in `kwargs` as real booleans
    // (a structured child's `+corresponding`). Written as the flag it is — #477 finding F4.
    s += typeof v === 'boolean' ? flag(k, v) : ` ${k}=${quoteKwarg(v)}`;
  }
  for (const [k, v] of Object.entries(node.booleans ?? {})) s += flag(k, v);
  return s;
}

const flag = (name, on) => ` ${on === false ? '-' : '+'}${name}`;

/**
 * The sigil spelling of a tag the cipher map has a sigil for: `<SIGIL attrs | content SIGIL>`.
 * The first `|` separates attributes from content. It is written when there are attributes,
 * and when the content holds a bare `|` of its own — with no attributes that leaves an
 * empty attribute region (`<$ | |S| $>`), which the sigil grammar reads as none.
 */
function sigilForm(node, content, contentHoldsBarePipe = false) {
  const sigil = TAGNAME_TO_SIGIL[node.tagname];
  const a = attrs(node);
  return a || contentHoldsBarePipe ? `<${sigil}${a} |${content}${sigil}>` : `<${sigil}${content}${sigil}>`;
}

// ─── native mdast block helpers ──────────────────────────────────────────────

function serializeBlockquote(node) {
  // Serialize a native mdast blockquote exactly as a `<blockquote>` enscribeTag
  // would (so lift is idempotent: the re-parsed long/pipe form lifts the same):
  // single-paragraph content → pipe form; multi-block content → long form.
  const children = node.children ?? [];
  if (isInlineContent(children)) {
    return `<blockquote | ${serializeInline(unwrapParagraph(children))}>`;
  }
  return `<blockquote>\n${serializeBlocks(children)}\n</blockquote>`;
}

function serializeList(node) {
  // The `markdown` target keeps the bare `- item` / `1. item` idiom; canonical and
  // shorthand emit the canonical `<list>` / `<li>` open-marker construct (round-trip
  // faithful — re-parsing the output yields the same list). See notes/specs/lists.md.
  if (TARGET === 'markdown') return serializeMarkdownList(node);

  const args = serializeListArgs(node);
  const items = (node.children ?? []).map(serializeListItem).join('\n');
  return `<list${args}>\n${items}\n</list>`;
}

/** Bare markdown list (`- item` / `N. item`) — the `lower --markdown` register. */
function serializeMarkdownList(node) {
  const ordered = node.ordered === true;
  let start = ordered ? (node.start ?? 1) : 0;
  const items = (node.children ?? []).map((item) => {
    const marker = ordered ? `${start++}. ` : '- ';
    const body = serializeBlocks(item.children ?? []);
    const lines = body.split('\n');
    return marker + lines.map((l, i) => (i === 0 ? l : '  ' + l)).join('\n');
  });
  return items.join('\n');
}

/** The `<list …>` argument string: ordered, marker=, start, reversed. */
function serializeListArgs(node) {
  const parts = [];
  const ordered = node.ordered === true;
  if (ordered) parts.push('ordered');
  const style = node.data?.hProperties?.style;
  const m = typeof style === 'string' && /list-style-type:\s*([\w-]+)/.exec(style);
  if (m) parts.push(`marker=${m[1]}`);
  if (ordered && node.start != null && node.start !== 1) parts.push(`start=${node.start}`);
  if (ordered && node.data?.hProperties?.reversed) parts.push('reversed');
  return parts.length ? ' ' + parts.join(' ') : '';
}

/**
 * Serialize one `listItem` as an open-marker item: the first paragraph rides the
 * `<li>` marker line; any further blocks (more paragraphs, a nested `<list>`)
 * follow on their own lines (peer-closed by the next marker / `</list>`).
 */
function serializeListItem(item) {
  const children = item.children ?? [];
  if (children.length === 0) return '<li>';

  const out = [];
  let tail = children.slice(1);
  if (children[0].type === 'paragraph') {
    out.push(`<li> ${serializeInline(children[0].children ?? [])}`);
  } else {
    out.push('<li>'); // first block is not a paragraph (e.g. a nested list) → bare marker
    tail = children;
  }
  for (const block of tail) {
    if (block.type === 'list') {
      out.push(serializeList(block)); // a nested list on its own lines
    } else if (block.type === 'paragraph') {
      out.push(''); // blank line → a further paragraph of the same item
      out.push(serializeInline(block.children ?? []));
    } else {
      out.push('');
      out.push(serializeBlock(block));
    }
  }
  return out.join('\n');
}

function fence(lang, value) {
  return '```' + (lang ?? '') + '\n' + value + '\n```';
}

// ─── helpers ─────────────────────────────────────────────────────────────────

/** A section/fig/etc. title arrives wrapped in a paragraph; unwrap to inline. */
function unwrapParagraph(content) {
  if (Array.isArray(content) && content.length === 1 && content[0].type === 'paragraph') {
    return content[0].children ?? [];
  }
  return content ?? [];
}

/** True when a node carries real content to serialize — a non-empty child array or a
 *  non-empty opaque string. A self-closing node with this has gained lifted content
 *  (a caption/title child from a `caption=`/`title=` kwarg) and must not serialize as
 *  `… />`, which would drop it (#457). Empty array / empty string / null → no content. */
function hasNonEmptyContent(node) {
  const c = node.content;
  if (Array.isArray(c)) return c.length > 0;
  if (typeof c === 'string') return c.length > 0;
  return false;
}

/** True when every node is inline-shaped (text/inline-tag/emphasis/…) or a
 *  single wrapping paragraph — i.e. it can be the pipe content of one tag. */
function isInlineContent(content) {
  if (!Array.isArray(content)) return false;
  if (content.length === 1 && content[0].type === 'paragraph') return true;
  return content.every(isInlineNode);
}

const INLINE_TYPES = new Set(['text', 'strong', 'emphasis', 'inlineCode', 'break']);
const INLINE_TAGS = new Set([
  'b', 'i', 'u', 's', 'q', 'em', 'strong', 'a', 'span', 'code', 'inline-code',
  'inline-math', 'sup', 'sub', 'cite', 'ref', 'note',
]);
function isInlineNode(n) {
  if (n == null) return false;
  if (INLINE_TYPES.has(n.type)) return true;
  if (n.type === 'enscribeTag') return INLINE_TAGS.has(n.tagname);
  return false;
}

/**
 * A kwarg value as source. Bare is the house style of canonical output
 * (`<meta type=article>`, `<list ordered start=3>`); a value is quoted only when its bare
 * spelling would not read back as itself.
 */
function quoteKwarg(v) {
  const s = String(v ?? '');
  if (readsBackBare(s)) return s;
  return s.includes('"') ? `'${s}'` : `"${s}"`;
}

/**
 * Does the grammar read `name=value` back as this value? The grammar's own parser is asked —
 * no copy of its unquoted-value rule is kept here to drift from it. A value the parser
 * cannot read bare makes it throw (that is how a Peggy parser says "no"), or come back
 * cut short (`a,b` → `a`) or as some other attribute (`@fig:x` → an @ref); each is a "no".
 */
function readsBackBare(value) {
  let tag;
  try {
    tag = parseTag(`<x k=${value}>`);
  } catch {
    return false;
  }
  return tag.kwargs.k === value;
}

/**
 * Escape literal text so it re-parses verbatim. `\` and `<` always escape; in
 * named-tag content `|` and `>` also need handling (`>` is not backslash-
 * escapable inside a tag — the finder closes on it — so use the `&gt;` entity,
 * per notes/specs/escape-rules-spec.md). Markdown idiom characters
 * (`*`, `_`, `` ` ``, `$`, `[`, `#`) are left as-is: a text node that contains
 * them did NOT form a construct on the way in, so it usually re-parses
 * unchanged. (LIMITATION: a pathological case where re-emission re-forms a
 * construct may need manual cleanup — the documented best-effort boundary.)
 */
function escapeText(text, inNamedContent) {
  let s = String(text).replace(/\\/g, '\\\\').replace(/</g, '\\<');
  if (inNamedContent) s = s.replace(/\|/g, '\\|').replace(/>/g, '&gt;');
  return s;
}

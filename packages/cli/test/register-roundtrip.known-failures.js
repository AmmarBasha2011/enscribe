// Known failures of the register round-trip law (#477) — the guard's registry.
//
// The guard (register-roundtrip.test.js) fails when a (document, command) pair breaks the
// law and is NOT listed here, and when a listed pair starts to hold. So this file can only
// shrink: fixing a class means deleting its id from the entries below, and an entry goes
// when its last class goes.
//
// Each entry names the classes that block that pair. The lists were measured, not guessed:
// one fix switched off at a time against a prototype of all of them (the Phase 0
// investigation of #477), plus the classes whose root is outside the serializer, found by
// inspection. They are documentation: the guard itself checks only "breaks the law"
// against "is listed". Where one class hides another (U4 breaks `lower` on a page before
// its other classes are reached), the page's `lift` list shows what else it carries.
//
// CLASSES: where the root of each class lives, and who owns the fix.
export const CLASSES = {
  S3: { root: 'packages/cli/src/serialize-canonical.js — the <cite> interior is rebuilt from generic fields instead of written under its grammar', owner: '#477 (this slice)' },
  S4: { root: 'packages/cli/src/serialize-canonical.js — a | inside sigil content is read as the attribute separator', owner: '#477 (this slice)' },
  S5: { root: 'packages/cli/src/serialize-canonical.js — the written form is chosen from hand-kept name lists, not from the node', owner: '#477 (this slice)' },
  S6: { root: 'packages/cli/src/serialize-canonical.js — no case for inline HTML and error nodes', owner: '#477 (this slice)' },
  S7: { root: 'packages/cli/src/serialize-canonical.js — the markdown idiom is written for em / strong, which it does not read back as', owner: '#477 (this slice)' },
  S8: { root: 'packages/cli/src/serialize-canonical.js — the target ignores the document\'s strict mode', owner: '#477 (this slice)' },
  S10: { root: 'packages/cli/src/serialize-canonical.js — the markdown list idiom is used for lists it cannot express', owner: '#477 (this slice)' },
  S13: { root: 'packages/cli/src/serialize-canonical.js escapeText() — < inside tag content is written \\<, which the tag finder does not read', owner: '#477 (this slice)' },
  S9: { root: 'packages/cli/src/serialize-canonical.js fence() — a fixed three-backtick fence; it exists only because fenced code is not normalized at the gate', owner: 'gate-native-blocks' },
  S11: { root: 'gate — a pipe table and a tagged <table md> are two node shapes (cells in _parsedCells vs string content); idioms.md says one', owner: 'table-one-shape' },
  S12: { root: 'parser — a lone inline tag on its own line is not a paragraph, while the markdown form of the same thing is', owner: 'parser: lone inline tag (language ruling pending)' },
  S14: { root: 'language — a hard line break and an h4–h6 heading have no canonical form', owner: 'language ruling pending' },
  S15: { root: 'packages/cli/src/serialize-canonical.js escapeText() — text is not escaped for the markdown characters the parser reads', owner: 'text-escaping slice' },
  X1: { root: 'interpreter — the unknown-tag echo is rebuilt from parsed parts; the node does not carry its source', owner: 'unknown-tag-echo' },
  U1: { root: 'packages/enscribe/src/interpreter/index.js liftToCanonicalMdast() — a drifted hand copy of the render pipeline\'s opening steps', owner: 'interpreter: lift assembly' },
  U2: { root: 'gate (the markdown list path keeps remark\'s blank-line flag) and plugins/list-structuring.js (a nested list counts as a second block) — two looseness rules', owner: 'gate + list-structuring: one looseness rule' },
  U3: { root: '<li> marker parsing — a soft line break after the <li> line splits the item\'s first paragraph', owner: 'parser: list item content' },
  U4: { root: 'parser — a tag at the start of a line followed by trailing whitespace is a tag error (hit by a heading sigil whose title ends in a tag)', owner: 'parser: trailing whitespace after a tag' },
  U5: { root: 'gate — the kwarg form and the child-tag form of a value are autolinked differently', owner: 'gate: autolinks' },
  U6: { root: 'sigil syntax — inline code that contains its closer has no canonical or sigil spelling', owner: 'sigil syntax: inline-code closer' },
  U7: { root: 'parser tag finder — an opaque sigil nested in pipe content can break the outer tag', owner: 'parser: tag finder' },
};

// KNOWN_FAILURES: document → command → the classes that block it.
export const KNOWN_FAILURES = {
  'packages/enscribe/test/fixtures/context/ctx-article-complete.emd': { 'lift': ['U5'], 'lower': ['U5'], 'lower --markdown': ['U5'] },
  'packages/enscribe/test/fixtures/document-12-bare-table.emd': { 'lift': ['S11'], 'lower': ['S11'], 'lower --markdown': ['S11'] },
  'packages/enscribe/test/fixtures/document-15-bare-headings.emd': { 'lift': ['S14'], 'lower': ['S14'], 'lower --markdown': ['S14'] },
  'packages/enscribe/test/fixtures/document-17-parser-edge-cases.emd': { 'lift': ['S6'], 'lower': ['S6'], 'lower --markdown': ['S6'] },
  'packages/enscribe/test/fixtures/document-24-unclosed-tag-at-eof.emd': { 'lift': ['S6'], 'lower': ['S6'], 'lower --markdown': ['S6'] },
  'packages/enscribe/test/fixtures/document-27-author-structured-interface.emd': { 'lift': ['U3'], 'lower': ['U3'] },
  'packages/enscribe/test/fixtures/document-3-edge-cases.emd': { 'lower --markdown': ['S7'] },
  'packages/enscribe/test/fixtures/document-30-csv-tsv-code-handlers.emd': { 'lift': ['S13', 'S15', 'U6'], 'lower': ['S13', 'S15', 'U6'], 'lower --markdown': ['S13', 'S15', 'U6'] },
  'packages/enscribe/test/fixtures/document-56-lists.emd': { 'lower --markdown': ['S10'] },
  'packages/enscribe/test/fixtures/document-59-strict.emd': { 'lower': ['S8'], 'lower --markdown': ['S8'] },
  'packages/enscribe/test/fixtures/document-67-fig-svg-border.emd': { 'lift': ['S4'], 'lower': ['S4'], 'lower --markdown': ['S4'] },
  'packages/enscribe/test/fixtures/document-72-dataset-consumers.emd': { 'lift': ['S5', 'S13', 'S15'], 'lower': ['S5', 'S13', 'S15'], 'lower --markdown': ['S5', 'S13', 'S15'] },
  'packages/enscribe/test/fixtures/document-73-code-block-indentation.emd': { 'lift': ['S5', 'U6'], 'lower': ['S5', 'U6'], 'lower --markdown': ['S5', 'U6'] },
  'packages/enscribe/test/fixtures/document-8-citations.emd': { 'lift': ['S3'], 'lower': ['S3'], 'lower --markdown': ['S3'] },
  'packages/enscribe/test/fixtures/sweep/swp-inline.emd': { 'lower --markdown': ['S7'] },
  'packages/enscribe/test/fixtures/sweep/swp-meta.emd': { 'lift': ['U5'], 'lower': ['U5'], 'lower --markdown': ['U5'] },
  'packages/cli/test/fixtures/register-roundtrip/angle-bracket-in-tag.emd': { 'lift': ['S13'], 'lower': ['S13'], 'lower --markdown': ['S13'] },
  'packages/cli/test/fixtures/register-roundtrip/cite-interior.emd': { 'lift': ['S3'], 'lower': ['S3'], 'lower --markdown': ['S3'] },
  'packages/cli/test/fixtures/register-roundtrip/fence-in-fence.emd': { 'lift': ['S9'], 'lower': ['S9'], 'lower --markdown': ['S9'] },
  'packages/cli/test/fixtures/register-roundtrip/list-idiom-limits.emd': { 'lower --markdown': ['S10'] },
  'packages/cli/test/fixtures/register-roundtrip/loose-list.emd': { 'lift': ['U2'], 'lower': ['U2'], 'lower --markdown': ['U2'] },
  'packages/cli/test/fixtures/register-roundtrip/named-raw-text.emd': { 'lift': ['S5'], 'lower': ['S5'], 'lower --markdown': ['S5'] },
  'packages/cli/test/fixtures/register-roundtrip/pipe-in-sigil.emd': { 'lift': ['S4'], 'lower': ['S4'], 'lower --markdown': ['S4'] },
  'packages/cli/test/fixtures/register-roundtrip/section5.emd': { 'lift': ['S3', 'S6'], 'lower': ['S3', 'S6'], 'lower --markdown': ['S3', 'S6'] },
  'packages/cli/test/fixtures/register-roundtrip/semantic-emphasis.emd': { 'lower --markdown': ['S7'] },
  'packages/cli/test/fixtures/register-roundtrip/unknown-tag-echo.emd': { 'lift': ['X1'], 'lower': ['X1'], 'lower --markdown': ['X1'] },
  'packages/cli/test/fixtures/warns-quiet.emd': { 'lift': ['S6'], 'lower': ['S6'], 'lower --markdown': ['S6'] },
  'packages/cli/test/fixtures/warns.emd': { 'lift': ['S6'], 'lower': ['S6'], 'lower --markdown': ['S6'] },
  'docs-source/authoring_guide/aside.emd': { 'lift': ['S13', 'S12', 'S15'], 'lower': ['S13', 'S12', 'S15', 'U4'], 'lower --markdown': ['S13', 'S15', 'U4'] },
  'docs-source/authoring_guide/config-options.emd': { 'lift': ['S11', 'S12'], 'lower': ['S11', 'S12'], 'lower --markdown': ['S11'] },
  'docs-source/authoring_guide/declarations-and-metadata.emd': { 'lift': ['S13', 'S12', 'S15', 'U3'], 'lower': ['S13', 'S12', 'S15', 'U3', 'U4'], 'lower --markdown': ['S13', 'S15', 'U3', 'U4'] },
  'docs-source/authoring_guide/emphasis-and-marking.emd': { 'lift': ['S13', 'S12', 'S15'], 'lower': ['S13', 'S12', 'S15', 'U4'], 'lower --markdown': ['S13', 'S15', 'U4'] },
  'docs-source/authoring_guide/exhibit.emd': { 'lift': ['S5', 'S13', 'S12', 'S15'], 'lower': ['S5', 'S13', 'S12', 'S15', 'U4'], 'lower --markdown': ['S5', 'S13', 'S15', 'U4'] },
  'docs-source/authoring_guide/formal-statements.emd': { 'lift': ['S13', 'S12', 'S15'], 'lower': ['S13', 'S12', 'S15', 'U4'], 'lower --markdown': ['S13', 'S15', 'U4'] },
  'docs-source/authoring_guide/mathematical-typesetting.emd': { 'lift': ['S5', 'S13', 'S12', 'S15'], 'lower': ['S5', 'S13', 'S12', 'S15', 'U4'], 'lower --markdown': ['S5', 'S13', 'S15', 'U4'] },
  'docs-source/authoring_guide/multi-file-documents.emd': { 'lift': ['S12', 'U3'], 'lower': ['S12', 'U3'], 'lower --markdown': ['S12', 'U3'] },
  'docs-source/authoring_guide/primary-prose.emd': { 'lower': ['U4'], 'lower --markdown': ['U4'] },
  'docs-source/authoring_guide/quotation-and-sourcing.emd': { 'lift': ['S13', 'S12', 'S15'], 'lower': ['S13', 'S12', 'S15', 'U4'], 'lower --markdown': ['S13', 'S15', 'U4'] },
  'docs-source/authoring_guide/sigil-tag-shorthand.emd': { 'lift': ['S4', 'S5', 'S6', 'S13', 'S12', 'S15', 'U7'], 'lower': ['S4', 'S5', 'S6', 'S13', 'S12', 'S15', 'U4', 'U7'], 'lower --markdown': ['S4', 'S5', 'S6', 'S13', 'S12', 'S15', 'U4', 'U7'] },
  'docs-source/authoring_guide/stores.emd': { 'lift': ['S13', 'S12', 'S15'], 'lower': ['S13', 'S12', 'S15', 'U4'], 'lower --markdown': ['S13', 'S15', 'U4'] },
  'docs-source/authoring_guide/structural-scaffolding.emd': { 'lift': ['S13', 'S12', 'S15'], 'lower': ['S13', 'S12', 'S15', 'U4'], 'lower --markdown': ['S13', 'S15', 'U4'] },
  'docs-source/design/index.emd': { 'lift': ['S4', 'S11', 'U2'], 'lower': ['S4', 'S11', 'U2', 'U4'], 'lower --markdown': ['S4', 'S11', 'U2'] },
  'docs-source/ehtml/aside.emd': { 'lift': ['S5', 'S13', 'S11', 'S12', 'S15'], 'lower': ['S5', 'S13', 'S11', 'S12', 'S15', 'U4'], 'lower --markdown': ['S5', 'S13', 'S11', 'S15', 'U4'] },
  'docs-source/ehtml/declarations-and-metadata.emd': { 'lift': ['S13', 'S11', 'S12', 'S15', 'U3'], 'lower': ['S13', 'S11', 'S12', 'S15', 'U3', 'U4'], 'lower --markdown': ['S13', 'S11', 'S15', 'U3', 'U4'] },
  'docs-source/ehtml/emphasis-and-marking.emd': { 'lift': ['S13', 'S11', 'S12', 'S15'], 'lower': ['S13', 'S11', 'S12', 'S15', 'U4'], 'lower --markdown': ['S13', 'S11', 'S15', 'U4'] },
  'docs-source/ehtml/exhibit.emd': { 'lift': ['S4', 'S5', 'S13', 'S11', 'S12', 'S15'], 'lower': ['S4', 'S5', 'S13', 'S11', 'S12', 'S15', 'U4'], 'lower --markdown': ['S4', 'S5', 'S13', 'S11', 'S15', 'U4'] },
  'docs-source/ehtml/formal-statements.emd': { 'lift': ['S13', 'S11', 'S12', 'S15'], 'lower': ['S13', 'S11', 'S12', 'S15', 'U4'], 'lower --markdown': ['S13', 'S11', 'S15', 'U4'] },
  'docs-source/ehtml/notation.emd': { 'lift': ['S5', 'S13', 'S11', 'S12', 'S15'], 'lower': ['S5', 'S13', 'S11', 'S12', 'S15', 'U4'], 'lower --markdown': ['S5', 'S13', 'S11', 'S15', 'U4'] },
  'docs-source/ehtml/primary-prose.emd': { 'lift': ['S13', 'S11', 'S12', 'S15'], 'lower': ['S13', 'S11', 'S12', 'S15', 'U4'], 'lower --markdown': ['S13', 'S11', 'S15', 'U4'] },
  'docs-source/ehtml/quotation-and-sourcing.emd': { 'lift': ['S13', 'S11', 'S12', 'S15'], 'lower': ['S13', 'S11', 'S12', 'S15', 'U4'], 'lower --markdown': ['S13', 'S11', 'S15', 'U4'] },
  'docs-source/ehtml/stores.emd': { 'lift': ['S13', 'S11', 'S12', 'S15'], 'lower': ['S13', 'S11', 'S12', 'S15', 'U4'], 'lower --markdown': ['S13', 'S11', 'S15', 'U4'] },
  'docs-source/ehtml/structural-scaffolding.emd': { 'lift': ['S13', 'S11', 'S12', 'S15'], 'lower': ['S13', 'S11', 'S12', 'S15', 'U4'], 'lower --markdown': ['S13', 'S11', 'S15', 'U4'] },
  'docs-source/enscribe_vocabulary/aside.emd': { 'lift': ['S5', 'S13', 'S11', 'S12', 'S15'], 'lower': ['S5', 'S13', 'S11', 'S12', 'S15', 'U4'], 'lower --markdown': ['S5', 'S13', 'S11', 'S15', 'U4'] },
  'docs-source/enscribe_vocabulary/declarations-and-metadata.emd': { 'lift': ['S13', 'S11', 'S12', 'S15', 'U3'], 'lower': ['S13', 'S11', 'S12', 'S15', 'U3', 'U4'], 'lower --markdown': ['S13', 'S11', 'S15', 'U3', 'U4'] },
  'docs-source/enscribe_vocabulary/emphasis-and-marking.emd': { 'lift': ['S13', 'S11', 'S12', 'S15'], 'lower': ['S13', 'S11', 'S12', 'S15', 'U4'], 'lower --markdown': ['S13', 'S11', 'S15', 'U4'] },
  'docs-source/enscribe_vocabulary/exhibit.emd': { 'lift': ['S4', 'S5', 'S13', 'S11', 'S12', 'S15'], 'lower': ['S4', 'S5', 'S13', 'S11', 'S12', 'S15', 'U4'], 'lower --markdown': ['S4', 'S5', 'S13', 'S11', 'S15', 'U4'] },
  'docs-source/enscribe_vocabulary/formal-statements.emd': { 'lift': ['S13', 'S11', 'S12', 'S15'], 'lower': ['S13', 'S11', 'S12', 'S15', 'U4'], 'lower --markdown': ['S13', 'S11', 'S15', 'U4'] },
  'docs-source/enscribe_vocabulary/notation.emd': { 'lift': ['S5', 'S13', 'S11', 'S12', 'S15'], 'lower': ['S5', 'S13', 'S11', 'S12', 'S15', 'U4'], 'lower --markdown': ['S5', 'S13', 'S11', 'S15', 'U4'] },
  'docs-source/enscribe_vocabulary/primary-prose.emd': { 'lift': ['S13', 'S11', 'S12', 'S15'], 'lower': ['S13', 'S11', 'S12', 'S15', 'U4'], 'lower --markdown': ['S13', 'S11', 'S15', 'U4'] },
  'docs-source/enscribe_vocabulary/quotation-and-sourcing.emd': { 'lift': ['S13', 'S11', 'S12', 'S15'], 'lower': ['S13', 'S11', 'S12', 'S15', 'U4'], 'lower --markdown': ['S13', 'S11', 'S15', 'U4'] },
  'docs-source/enscribe_vocabulary/stores.emd': { 'lift': ['S13', 'S11', 'S12', 'S15'], 'lower': ['S13', 'S11', 'S12', 'S15', 'U4'], 'lower --markdown': ['S13', 'S11', 'S15', 'U4'] },
  'docs-source/enscribe_vocabulary/structural-scaffolding.emd': { 'lift': ['S13', 'S11', 'S12', 'S15'], 'lower': ['S13', 'S11', 'S12', 'S15', 'U4'], 'lower --markdown': ['S13', 'S11', 'S15', 'U4'] },
  'docs-source/home/index.emd': { 'lift': ['U2'], 'lower': ['U2'], 'lower --markdown': ['U2'] },
  'docs-source/index.emd': { 'lift': ['U1'], 'lower': ['U1'], 'lower --markdown': ['U1'] },
  'docs-source/theming/index.emd': { 'lift': ['S11', 'S12', 'S15'], 'lower': ['S11', 'S12', 'S15'], 'lower --markdown': ['S11'] },
};

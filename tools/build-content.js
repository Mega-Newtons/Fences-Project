// Reads content.md, writes js/content.js. Run after editing content.md:
//   node tools/build-content.js
// Text is copied as-is. Formatting marks (**, ==, [NEEDS TEXT]) are kept raw
// and turned into HTML by js/main.js.

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const lines = fs.readFileSync(path.join(root, 'content.md'), 'utf8').split(/\r?\n/);

const data = { stops: [], contents: [] };
let stop = null;
let card = null;
let chunk = null;
let paraLines = [];
let inContents = false;

// A paragraph that is only a play quote becomes a callout block.
// Matches: “...”   or   Speaker: “...”
const QUOTE_RE = /^(?:([A-Z][A-Za-z' ]*): )?(“[^”]*”)$/;

function flushParagraph() {
  if (!paraLines.length || !chunk) { paraLines = []; return; }
  const text = paraLines.join('\n');
  const match = text.match(QUOTE_RE);
  if (match) chunk.blocks.push({ type: 'quote', speaker: match[1] || null, text: match[2] });
  else chunk.blocks.push({ type: 'p', text });
  paraLines = [];
}

function flushChunk() {
  flushParagraph();
  if (card && chunk && chunk.blocks.length) card.chunks.push(chunk);
  chunk = null;
}

function startCard(id, title) {
  flushChunk();
  card = { id, title, tag: null, sceneLink: null, scoreboard: null, note: null, chunks: [] };
  stop.cards.push(card);
  chunk = { label: null, blocks: [] };
}

for (const line of lines) {
  let m;

  if ((m = line.match(/^## Stop (\d+) · (.+)$/))) {
    flushChunk(); card = null; inContents = false;
    stop = { number: Number(m[1]), title: m[2], scene: '', cards: [] };
    data.stops.push(stop);
  } else if (/^## Contents Scoreboard/.test(line)) {
    flushChunk(); card = null; stop = null; inContents = true;
  } else if (inContents) {
    if (line.startsWith('|') && !/^\|\s*-/.test(line) && !/^\|\s*Section/.test(line)) {
      const cells = line.split('|').slice(1, -1).map(c => c.trim());
      data.contents.push({ section: cells[0], where: cells[1] });
    }
  } else if ((m = line.match(/^### (\d\.\d) · (.+)$/))) {
    startCard(m[1], m[2]);
  } else if ((m = line.match(/^#### (.+)$/))) {
    flushChunk();
    chunk = { label: m[1], blocks: [] };
  } else if (stop && !card && (m = line.match(/^Scene: (.+)$/))) {
    stop.scene = m[1];
  } else if (card && (m = line.match(/^Tag: (.+)$/))) {
    card.tag = m[1];
  } else if (card && (m = line.match(/^Scene link: (.+)$/))) {
    card.sceneLink = m[1];
  } else if (card && (m = line.match(/^Scoreboard: (.+)$/))) {
    card.scoreboard = m[1];
  } else if (card && /^Has the /.test(line)) {
    card.note = line;
  } else if (card && /^Questions:$/.test(line)) {
    flushParagraph();
    chunk.blocks.push({ type: 'list', items: [] });
  } else if (card && (m = line.match(/^- (.+)$/))) {
    const last = chunk.blocks[chunk.blocks.length - 1];
    if (last && last.type === 'list') last.items.push(m[1]);
  } else if (line.trim() === '---') {
    flushChunk(); card = null;
  } else if (card) {
    if (line.trim() === '') flushParagraph();
    else paraLines.push(line);
  }
}
flushChunk();

const out = '// GENERATED from content.md by tools/build-content.js. Do not edit by hand.\n' +
  'window.FENCES_CONTENT = ' + JSON.stringify(data, null, 2) + ';\n';
fs.writeFileSync(path.join(root, 'js', 'content.js'), out);

const cardCount = data.stops.reduce((n, s) => n + s.cards.length, 0);
console.log(`stops: ${data.stops.length}, cards: ${cardCount}, contents rows: ${data.contents.length}`);

// Fences · boards.js
// The three LED scoreboards. All use Led.render() and the .led-* classes, like the timeline.
//
//   FRQ         (card 6.1)  cells A-E. C = our choice.
//   Reflections (card 6.2)  rows = members, columns = Q1 Q2 Q3.
//   Contents    (button)    overlay: which stops each part appears at.
//
// A card board is a "controller" that main.js drives:
//   html             the board markup (goes above the card's text)
//   steps            what Next/Back walk through: [{ chunks: [chunk indexes to show], cells: [cell keys] }]
//   attach(cardEl, api)        wire taps. api.select(step) / api.selectPerson(name)
//   apply(cardEl, step, person) show the right text and light the right cells
// All text shown comes from content.md (through the card's chunks); the only words added here
// are board labels (PROMPT, OUR CHOICE, column heads, CONTENTS).

window.Boards = (function () {
  'use strict';

  const esc = Led.escapeHtml;

  // What the user has opened already, per card (survives leaving and coming back)
  const openedCells = {};

  // Power-on flicker: lit characters flash on, cell by cell
  function powerOn(boardEl) {
    boardEl.classList.remove('power-on');
    void boardEl.offsetWidth;
    boardEl.classList.add('power-on');
    setTimeout(function () { boardEl.classList.remove('power-on'); }, 1600);
  }

  function showChunks(cardEl, indexes) {
    Array.prototype.forEach.call(cardEl.querySelectorAll('.chunk'), function (el, i) {
      el.classList.toggle('is-hidden', indexes.indexOf(i) === -1);
    });
  }

  // ---------- FRQ ----------
  const FRQ_LED = { A: 'A', B: 'b', C: 'C', D: 'd', E: 'E' };   // 7-segment letters (B and D are lowercase shapes)

  function frqBoard(card) {
    const chunkOf = {};
    let paragraph = -1;
    let pick = null;
    card.chunks.forEach(function (chunk, i) {
      const m = chunk.label && chunk.label.match(/^Prompt ([A-E])(.*)$/);
      if (m) {
        chunkOf[m[1]] = i;
        if (/our choice/i.test(m[2])) pick = m[1];
      } else if (chunk.label === 'Our Paragraph') {
        paragraph = i;
      }
    });
    const letters = ['A', 'B', 'C', 'D', 'E'].filter(function (l) { return chunkOf[l] !== undefined; });

    // Our choice shows its paragraph under the prompt
    const steps = letters.map(function (l) {
      const chunks = [chunkOf[l]];
      if (l === pick && paragraph >= 0) chunks.push(paragraph);
      return { chunks: chunks, cells: [l] };
    });

    const cells = letters.map(function (l, i) {
      const isPick = l === pick;
      return '<button type="button" class="led-col led-cell frq-cell' + (isPick ? ' is-pick' : '') + '" data-step="' + i +
        '" style="--i:' + i + '" aria-label="Prompt ' + l + (isPick ? ', our choice' : '') + '">' +
        '<span class="led-value">' + Led.render(FRQ_LED[l]) + '</span>' +
        '<span class="led-sub">' + (isPick ? 'OUR CHOICE' : '') + '</span></button>';
    }).join('');

    return {
      steps: steps,
      html: '<div class="led-board scoreboard frq-board" role="group" aria-label="Writing prompts. Choose one.">' +
        '<div class="led-title">PROMPT</div><div class="led-cells">' + cells + '</div></div>',

      attach: function (cardEl, api) {
        const board = cardEl.querySelector('.scoreboard');
        board.addEventListener('click', function (event) {
          const cell = event.target.closest('.frq-cell');
          if (cell) { api.select(Number(cell.dataset.step)); if (event.detail > 0) cell.blur(); }
        });
        powerOn(board);
      },

      apply: function (cardEl, step) {
        showChunks(cardEl, steps[step].chunks);
        Array.prototype.forEach.call(cardEl.querySelectorAll('.frq-cell'), function (cell, i) {
          cell.classList.toggle('is-active', i === step);
          cell.setAttribute('aria-pressed', i === step ? 'true' : 'false');
        });
      }
    };
  }

  // ---------- Reflections ----------
  const REFLECTION_COLUMNS = ["WILSON'S MESSAGE", 'CHARACTER', 'THE TITLE'];

  function reflectionsBoard(card) {
    // Questions: "Q1 · Wilson's Message: What is ..." from the card's list
    const questions = {};
    let listChunk = -1;
    card.chunks.forEach(function (chunk, i) {
      chunk.blocks.forEach(function (block) {
        if (block.type !== 'list') return;
        listChunk = i;
        block.items.forEach(function (item) {
          const m = item.match(/^Q(\d) · ([^:]+): (.*)$/);
          if (m) questions[m[1]] = { title: m[2], text: m[3] };
        });
      });
    });

    // Answers: chunks labelled "Gauri · Q1"
    const people = [];
    const answer = {};   // answer[name][q] = chunk index
    card.chunks.forEach(function (chunk, i) {
      const m = chunk.label && chunk.label.match(/^(.+) · Q(\d)$/);
      if (!m) return;
      if (!answer[m[1]]) { answer[m[1]] = {}; people.push(m[1]); }
      answer[m[1]][m[2]] = i;
    });
    const qNumbers = ['1', '2', '3'];

    const steps = [];
    if (listChunk >= 0) steps.push({ chunks: [listChunk], cells: [] });
    const stepOf = {};   // stepOf[name][q]
    people.forEach(function (name) {
      stepOf[name] = {};
      qNumbers.forEach(function (q) {
        if (answer[name][q] === undefined) return;
        stepOf[name][q] = steps.length;
        steps.push({ chunks: [answer[name][q]], cells: [name + '|' + q] });
      });
    });

    let html = '<div class="led-board scoreboard refl-board" role="group" aria-label="Individual reflections. Choose a member or a question.">';
    html += '<div class="led-head"></div>';
    REFLECTION_COLUMNS.forEach(function (title) { html += '<div class="led-head">' + esc(title) + '</div>'; });
    let n = 0;
    people.forEach(function (name) {
      html += '<button type="button" class="led-cell led-name" data-person="' + esc(name) + '" style="--i:' + (n++) +
        '" aria-label="All answers from ' + esc(name) + '"><span class="led-label">' + esc(name) + '</span></button>';
      qNumbers.forEach(function (q) {
        const qi = questions[q] ? questions[q].title : '';
        html += '<button type="button" class="led-cell refl-cell" data-cell="' + esc(name) + '|' + q + '" data-step="' + stepOf[name][q] +
          '" style="--i:' + (n++) + '" aria-label="' + esc(name) + ', question ' + q + (qi ? ': ' + esc(qi) : '') + '">' +
          '<span class="led-value">' + Led.render(q) + '</span></button>';
      });
    });
    html += '</div>';

    function readSet() { return openedCells[card.id] || (openedCells[card.id] = {}); }

    return {
      steps: steps,
      html: html,
      lastStepOfPerson: function (name) { return stepOf[name][qNumbers[qNumbers.length - 1]]; },

      attach: function (cardEl, api) {
        // Under each answer's label: the question it answers (from the card's own list)
        Array.prototype.forEach.call(cardEl.querySelectorAll('.chunk'), function (el, i) {
          const label = card.chunks[i].label && card.chunks[i].label.match(/^(.+) · Q(\d)$/);
          if (!label || !questions[label[2]]) return;
          const q = questions[label[2]];
          const line = document.createElement('p');
          line.className = 'answer-question';
          line.innerHTML = '<strong>' + esc(q.title) + ':</strong> ' + esc(q.text);
          el.querySelector('.chunk-label').after(line);
        });

        const board = cardEl.querySelector('.scoreboard');
        board.addEventListener('click', function (event) {
          const name = event.target.closest('.led-name');
          const cell = event.target.closest('.refl-cell');
          if (name) { api.selectPerson(name.dataset.person); if (event.detail > 0) name.blur(); }
          else if (cell) { api.select(Number(cell.dataset.step)); if (event.detail > 0) cell.blur(); }
        });
        powerOn(board);
      },

      apply: function (cardEl, step, person) {
        const opened = readSet();
        let chunks = steps[step].chunks;
        let active = steps[step].cells.slice();
        if (person) {
          chunks = qNumbers.map(function (q) { return answer[person][q]; }).filter(function (c) { return c !== undefined; });
          active = qNumbers.map(function (q) { return person + '|' + q; });
        }
        active.forEach(function (key) { opened[key] = true; });
        showChunks(cardEl, chunks);

        Array.prototype.forEach.call(cardEl.querySelectorAll('.refl-cell'), function (cell) {
          const key = cell.dataset.cell;
          const isActive = active.indexOf(key) !== -1;
          cell.classList.toggle('is-active', isActive);
          cell.classList.toggle('is-past', !isActive && !!opened[key]);
          cell.setAttribute('aria-pressed', isActive ? 'true' : 'false');
        });
        Array.prototype.forEach.call(cardEl.querySelectorAll('.led-name'), function (nameEl) {
          const name = nameEl.dataset.person;
          const isActive = (person === name) || active.some(function (k) { return k.indexOf(name + '|') === 0; });
          const wasOpened = qNumbers.some(function (q) { return opened[name + '|' + q]; });
          nameEl.classList.toggle('is-active', isActive);
          nameEl.classList.toggle('is-past', !isActive && wasOpened);
        });
      }
    };
  }

  function forCard(card) {
    if (card.id === '6.1') return frqBoard(card);
    if (card.id === '6.2') return reflectionsBoard(card);
    return null;
  }

  // ---------- Contents overlay ----------
  // Rows: Part 1-4, FRQ, Reflections. Each shows the stops where that part appears;
  // each stop number jumps to the first card of that part at that stop.
  const CONTENT_ROWS = [
    { label: 'PART 1',      test: function (tag) { return /^Part 1\b/.test(tag); } },
    { label: 'PART 2',      test: function (tag) { return /^Part 2\b/.test(tag); } },
    { label: 'PART 3',      test: function (tag) { return /^Part 3\b/.test(tag); } },
    { label: 'PART 4',      test: function (tag) { return /^Part 4\b/.test(tag); } },
    { label: 'FRQ',         test: function (tag) { return /\bFRQ\b/.test(tag); } },
    { label: 'REFLECTIONS', test: function (tag) { return /^Individual Reflection/.test(tag); } }
  ];
  const STOP_SLOTS = 3;

  function createContents(cards, contentsTable, onJump) {
    // The subtitle comes from the Contents table in content.md ("Part 3 · Dramatic Choices" -> "Dramatic Choices")
    function subtitle(i) {
      const row = contentsTable[i];
      const m = row && row.section.match(/ · (.+)$/);
      return m ? m[1] : '';
    }

    const overlay = document.createElement('div');
    overlay.className = 'overlay';
    overlay.hidden = true;

    let html = '<div class="led-board scoreboard contents-board" role="dialog" aria-modal="true" aria-label="Contents">' +
      '<div class="led-titlebar"><span class="led-title-text">CONTENTS</span>' +
      '<button type="button" class="led-close" aria-label="Close contents">CLOSE</button></div>' +
      '<div class="contents-row is-head"><div class="led-head"></div><div class="led-head stops-head">STOPS</div></div>';
    let n = 0;
    CONTENT_ROWS.forEach(function (row, rowIndex) {
      // first card of this part at each stop
      const firstAt = {};
      cards.forEach(function (entry, i) {
        if (entry.card.tag && row.test(entry.card.tag) && firstAt[entry.stop.number] === undefined) firstAt[entry.stop.number] = i;
      });
      const stops = Object.keys(firstAt).map(Number).sort(function (a, b) { return a - b; });

      html += '<div class="contents-row"><div class="contents-label"><span class="led-label">' + row.label + '</span>' +
        (subtitle(rowIndex) ? '<span class="contents-sub">' + esc(subtitle(rowIndex)) + '</span>' : '') + '</div>';
      for (let slot = 0; slot < STOP_SLOTS; slot++) {
        if (slot < stops.length) {
          const stop = stops[slot];
          html += '<button type="button" class="led-cell contents-stop" data-card="' + firstAt[stop] + '" style="--i:' + (n++) +
            '" aria-label="' + esc(row.label.toLowerCase()) + ' at stop ' + stop + '">' + Led.render(String(stop)) + '</button>';
        } else {
          html += '<span class="contents-empty">' + Led.ghost(1) + '</span>';
        }
      }
      html += '</div>';
    });
    html += '</div>';
    overlay.innerHTML = html;
    document.body.appendChild(overlay);

    const board = overlay.querySelector('.scoreboard');
    let returnFocus = null;

    function isOpen() { return !overlay.hidden; }

    function open() {
      if (isOpen()) return;
      returnFocus = document.activeElement;
      overlay.hidden = false;
      powerOn(board);
      const first = overlay.querySelector('.contents-stop');
      (first || overlay.querySelector('.led-close')).focus();
    }

    function close() {
      if (!isOpen()) return;
      overlay.hidden = true;
      if (returnFocus && returnFocus.focus) returnFocus.focus();
    }

    overlay.addEventListener('click', function (event) {
      if (event.target === overlay) { close(); return; }                 // tap outside
      if (event.target.closest('.led-close')) { close(); return; }
      const stop = event.target.closest('.contents-stop');
      if (stop) {
        close();
        if (event.detail > 0 && returnFocus && returnFocus.blur) returnFocus.blur();   // keep Space = Next after a tap
        onJump(Number(stop.dataset.card));
      }
    });

    document.addEventListener('keydown', function (event) {
      if (!isOpen()) return;
      if (event.key === 'Escape') { event.preventDefault(); close(); return; }
      if (event.key === 'Tab') {      // keep keyboard focus inside the board
        const items = overlay.querySelectorAll('button');
        const first = items[0], last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    });

    return { open: open, close: close, isOpen: isOpen };
  }

  return { forCard: forCard, createContents: createContents, powerOn: powerOn };
})();

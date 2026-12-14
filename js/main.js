// Fences · main.js
// Step 1: cards from content.js, chunk-by-chunk navigation, Next/Back.
// Step 2: baseball timeline (one ball per stop).
// Later steps add: scoreboards (here), scene hooks (scene.js).

(function () {
  'use strict';

  const content = window.FENCES_CONTENT;

  // ---------- Flat list of every card, in reading order ----------
  const cards = [];
  content.stops.forEach(function (stop) {
    stop.cards.forEach(function (card) {
      cards.push({ stop: stop, card: card });
    });
  });

  // ---------- Timeline data ----------
  // One entry per stop, same order as content.md. Name = white header, year = amber LED digits.
  const TIMELINE = [
    { name: 'FARM',          year: '1918'  },
    { name: 'PRISON',        year: '1930s' },
    { name: 'ACT I',         year: '1957'  },
    { name: 'ACT II',        year: '1957'  },
    { name: 'CORY LEAVES',   year: '1958'  },
    { name: "TROY'S DEATH",  year: '1965'  }
  ];

  // Index in `cards` of the first card of each stop (for timeline clicks)
  const firstCardOfStop = [];
  cards.forEach(function (entry, i) {
    const stopIndex = entry.stop.number - 1;
    if (firstCardOfStop[stopIndex] === undefined) firstCardOfStop[stopIndex] = i;
  });

  // ---------- State ----------
  let cardIndex = 0;   // which card
  let chunkIndex = 0;  // which chunk inside that card

  // ---------- DOM ----------
  const els = {
    card: document.getElementById('card'),
    scroll: document.getElementById('panelScroll'),
    stop: document.getElementById('panelStop'),
    stageStop: document.getElementById('stageStop'),
    stageScene: document.getElementById('stageScene'),
    hint: document.getElementById('hint'),
    timeline: document.getElementById('timeline'),
    back: document.getElementById('btnBack'),
    next: document.getElementById('btnNext')
  };

  // ---------- Text formatting ----------
  // Turns raw content.md text into safe HTML:
  // **bold**, ==key sentence==, [NEEDS TEXT ...] placeholders, line breaks.
  function escapeHtml(text) {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function formatText(raw) {
    return escapeHtml(raw)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/==(.+?)==/g, '<mark>$1</mark>')
      .replace(/\[NEEDS TEXT[^\]]*\]/g, '<span class="needs">$&</span>')
      .replace(/\n/g, '<br>');
  }

  // ---------- Build one card ----------
  function renderBlock(block, sceneLink) {
    if (block.type === 'quote') {
      const speaker = block.speaker
        ? '<span class="quote-speaker">' + escapeHtml(block.speaker) + '</span>'
        : '';
      if (!sceneLink) return '<blockquote class="quote">' + speaker + formatText(block.text) + '</blockquote>';
      // Linked to a hotspot: click / Enter flies the camera there (scene.js)
      return '<blockquote class="quote" data-scene="' + escapeHtml(sceneLink) + '" role="button" tabindex="0"' +
        ' aria-label="Show the ' + escapeHtml(sceneLink.toLowerCase()) + ' in the scene">' +
        speaker + formatText(block.text) +
        '<span class="quote-link" aria-hidden="true">Show in scene</span></blockquote>';
    }
    if (block.type === 'list') {
      const items = block.items.map(function (item) {
        // "Q1 · Wilson's Message: question text" -> bold the part before the first colon
        const split = item.indexOf(': ');
        if (split === -1) return '<li>' + formatText(item) + '</li>';
        return '<li><strong>' + formatText(item.slice(0, split)) + ':</strong> ' + formatText(item.slice(split + 2)) + '</li>';
      });
      return '<ul>' + items.join('') + '</ul>';
    }
    return '<p>' + formatText(block.text) + '</p>';
  }

  function renderCard(entry) {
    const card = entry.card;
    let html = '';

    if (card.tag) html += '<p class="card-tag">' + formatText(card.tag) + '</p>';

    card.chunks.forEach(function (chunk, i) {
      html += '<section class="chunk" data-chunk="' + i + '">';
      if (chunk.label) html += '<h3 class="chunk-label">' + formatText(chunk.label) + '</h3>';
      chunk.blocks.forEach(function (block) {
        html += renderBlock(block, card.sceneLink);
      });
      html += '</section>';
    });

    // Replace the element so the entrance animation replays
    const fresh = els.card.cloneNode(false);
    fresh.className = 'card' + (card.id === '1.1' ? ' is-title' : '');
    fresh.innerHTML = html;
    els.card.replaceWith(fresh);
    els.card = fresh;

    // Click any chunk = make it active
    Array.prototype.forEach.call(fresh.querySelectorAll('.chunk'), function (chunkEl) {
      chunkEl.addEventListener('click', function () {
        setActiveChunk(Number(chunkEl.dataset.chunk), true);
      });
    });

    // Quote callouts with a Scene link fly the camera to that hotspot
    Array.prototype.forEach.call(fresh.querySelectorAll('.quote[data-scene]'), function (quoteEl) {
      function focusHotspot() {
        document.dispatchEvent(new CustomEvent('fences:focus', { detail: { hotspot: quoteEl.dataset.scene } }));
      }
      quoteEl.addEventListener('click', focusHotspot);
      quoteEl.addEventListener('keydown', function (event) {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          event.stopPropagation();
          focusHotspot();
        }
      });
    });

    // Draw the marker highlights in after the card is on screen
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        Array.prototype.forEach.call(fresh.querySelectorAll('mark'), function (m) {
          m.classList.add('is-drawn');
        });
      });
    });
  }

  // ---------- Active chunk ----------
  function setActiveChunk(index, scrollIntoView) {
    chunkIndex = index;
    const chunkEls = els.card.querySelectorAll('.chunk');
    Array.prototype.forEach.call(chunkEls, function (el, i) {
      el.classList.toggle('is-active', i === index);
    });
    if (scrollIntoView && chunkEls[index]) {
      if (index === 0) els.scroll.scrollTop = 0;
      else chunkEls[index].scrollIntoView({ block: 'start' });
    }
    updateButtons();
  }

  // ---------- Go to a card ----------
  function goToCard(newCardIndex, startChunk) {
    cardIndex = newCardIndex;
    const entry = cards[cardIndex];

    renderCard(entry);
    els.scroll.scrollTop = 0;

    const lastChunk = entry.card.chunks.length - 1;
    const wanted = startChunk === 'last' ? lastChunk : (startChunk || 0);
    setActiveChunk(Math.min(wanted, lastChunk), wanted > 0);

    updateTimeline(entry.stop.number - 1, entry);

    // Header + 2D placeholder (shown when a stop has no 3D, or WebGL is off)
    els.stop.textContent = 'Stop ' + entry.stop.number + ' · ' + entry.stop.title;
    els.stageStop.textContent = 'Stop ' + entry.stop.number + ' · ' + entry.stop.title;
    els.stageScene.textContent = '[3D scene: ' + entry.stop.scene + ']';

    announceStop(entry.stop.number);
    announceCard(entry);
  }

  // Tell scene.js which hotspot (if any) the current card links to
  function announceCard(entry) {
    document.body.dataset.sceneLink = entry.card.sceneLink || '';
    document.dispatchEvent(new CustomEvent('fences:cardchange', {
      detail: { stop: entry.stop.number, card: entry.card.id, sceneLink: entry.card.sceneLink || null }
    }));
  }

  // Next / Back / timeline: scene.js returns the camera to the stop's wide shot
  function announceNavigate() {
    document.dispatchEvent(new CustomEvent('fences:navigate'));
  }

  // Tell scene.js (a module that may load later) which stop is on screen
  let announcedStop = null;
  function announceStop(stopNumber) {
    if (stopNumber === announcedStop) return;
    announcedStop = stopNumber;
    document.body.dataset.stop = String(stopNumber);
    document.dispatchEvent(new CustomEvent('fences:stopchange', { detail: { stop: stopNumber } }));
  }


  // ---------- Timeline (LED scoreboard) ----------
  // [TROY row label] [6 stop cells: name over year] || CARD | OF | PART
  let stopCells = [];
  const readouts = {};

  function readoutColumn(key, title, extraClass) {
    const col = document.createElement('div');
    col.className = 'led-col led-readout ' + (extraClass || '');
    col.innerHTML = '<span class="led-head">' + title + '</span><span class="led-value"></span>';
    readouts[key] = col.querySelector('.led-value');
    return col;
  }

  function buildTimeline() {
    const board = document.createElement('div');
    board.className = 'led-board';
    board.setAttribute('role', 'group');
    board.setAttribute('aria-label', 'Timeline. Choose a stop.');

    // Row label
    const rowLabel = document.createElement('div');
    rowLabel.className = 'led-col led-rowlabel';
    rowLabel.innerHTML = '<span class="led-head"></span><span class="led-value"><span class="led-label">TROY</span></span>';
    board.appendChild(rowLabel);

    // One tappable cell per stop
    TIMELINE.forEach(function (stop, i) {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'led-col stop-cell';
      cell.setAttribute('aria-label', 'Stop ' + (i + 1) + ': ' + content.stops[i].title + ', ' + stop.year);
      cell.innerHTML =
        '<span class="led-head">' + Led.escapeHtml(stop.name) + '</span>' +
        '<span class="led-value">' + Led.render(stop.year) + '</span>';
      cell.addEventListener('click', function (event) {
        hideHint();
        announceNavigate();
        goToCard(firstCardOfStop[i], 0);
        // After a mouse click, drop focus so Space still means "Next"
        if (event.detail > 0) cell.blur();
      });
      board.appendChild(cell);
      stopCells.push(cell);
    });

    // Readouts, split off by a divider
    board.appendChild(readoutColumn('card', 'CARD', 'led-divider'));
    board.appendChild(readoutColumn('of', 'OF', 'is-of'));
    board.appendChild(readoutColumn('part', 'PART', 'is-part'));

    els.timeline.appendChild(board);
  }

  // Part number from the card's rubric tag ("Part 3 · Dramatic Choice #2" -> 3). Dash if none.
  function partOf(card) {
    const match = card.tag && card.tag.match(/^Part (\d+)/);
    return match ? match[1] : '-';
  }

  function updateTimeline(stopIndex, entry) {
    stopCells.forEach(function (cell, i) {
      cell.classList.toggle('is-active', i === stopIndex);
      cell.classList.toggle('is-past', i < stopIndex);
      if (i === stopIndex) cell.setAttribute('aria-current', 'step');
      else cell.removeAttribute('aria-current');
    });
    readouts.card.innerHTML = Led.render(String(cardIndex + 1), { width: 2, end: true });
    readouts.of.innerHTML = Led.render(String(cards.length), { width: 2, end: true });
    readouts.part.innerHTML = Led.render(partOf(entry.card), { width: 1, end: true });
  }

  // ---------- Next / Back ----------
  function next() {
    hideHint();
    announceNavigate();
    const chunkCount = cards[cardIndex].card.chunks.length;
    if (chunkIndex < chunkCount - 1) setActiveChunk(chunkIndex + 1, true);
    else if (cardIndex < cards.length - 1) goToCard(cardIndex + 1, 0);
  }

  function back() {
    hideHint();
    announceNavigate();
    if (chunkIndex > 0) setActiveChunk(chunkIndex - 1, true);
    else if (cardIndex > 0) goToCard(cardIndex - 1, 'last');
  }

  function updateButtons() {
    const chunkCount = cards[cardIndex].card.chunks.length;
    els.back.disabled = cardIndex === 0 && chunkIndex === 0;
    els.next.disabled = cardIndex === cards.length - 1 && chunkIndex === chunkCount - 1;
  }

  function hideHint() {
    els.hint.classList.add('is-hidden');
  }

  // ---------- Input ----------
  els.next.addEventListener('click', next);
  els.back.addEventListener('click', back);

  document.addEventListener('keydown', function (event) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const onButton = !!(event.target.closest && event.target.closest('button, [role="button"]'));

    if (event.key === 'ArrowRight') {
      event.preventDefault();
      next();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      back();
    } else if (event.key === ' ' && !onButton) {
      // On a focused button, Space already clicks it. Skip to avoid a double step.
      event.preventDefault();
      next();
    }
  });

  // ---------- Start ----------
  buildTimeline();
  goToCard(0, 0);
})();

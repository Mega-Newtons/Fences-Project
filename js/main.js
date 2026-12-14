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
  // One entry per stop, same order as content.md. Label + year show under each ball.
  const TIMELINE = [
    { label: "Where Troy's From", year: '1918' },
    { label: 'Prison',            year: '1930s' },
    { label: 'Act I',             year: '1957' },
    { label: 'Act II',            year: '1957' },
    { label: 'Cory Leaves',       year: '1958' },
    { label: "Troy's Death",      year: '1965' }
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
    count: document.getElementById('panelCount'),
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
      const sceneAttr = sceneLink ? ' data-scene="' + escapeHtml(sceneLink) + '"' : '';
      return '<blockquote class="quote"' + sceneAttr + '>' + speaker + formatText(block.text) + '</blockquote>';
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

    updateTimeline(entry.stop.number - 1);

    // Header + stage placeholder
    els.stop.textContent = 'Stop ' + entry.stop.number + ' · ' + entry.stop.title;
    els.count.textContent = 'Card ' + (cardIndex + 1) + ' of ' + cards.length;
    els.stageStop.textContent = 'Stop ' + entry.stop.number + ' · ' + entry.stop.title;
    els.stageScene.textContent = '[3D scene: ' + entry.stop.scene + ']';
  }


  // ---------- Timeline ----------
  // Baseball with red stitching, drawn as inline SVG (no image files).
  const BALL_SVG =
    '<svg viewBox="0 0 48 48" aria-hidden="true">' +
    '<circle cx="24" cy="24" r="22.5" fill="#F4EEDD" stroke="#B9AE96" stroke-width="1.5"/>' +
    '<path d="M13 7 Q23 24 13 41" fill="none" stroke="#9C3B2E" stroke-width="1.4"/>' +
    '<path d="M13 7 Q23 24 13 41" fill="none" stroke="#9C3B2E" stroke-width="6" stroke-dasharray="1.5 3.6"/>' +
    '<path d="M35 7 Q25 24 35 41" fill="none" stroke="#9C3B2E" stroke-width="1.4"/>' +
    '<path d="M35 7 Q25 24 35 41" fill="none" stroke="#9C3B2E" stroke-width="6" stroke-dasharray="1.5 3.6"/>' +
    '</svg>';

  let stopButtons = [];
  let timelineFill = null;

  function buildTimeline() {
    const track = document.createElement('ol');
    track.className = 'timeline-track';

    const line = document.createElement('span');
    line.className = 'timeline-line';
    timelineFill = document.createElement('span');
    timelineFill.className = 'timeline-fill';
    track.appendChild(line);
    track.appendChild(timelineFill);

    TIMELINE.forEach(function (stop, i) {
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'stop-btn';
      button.setAttribute('aria-label', 'Stop ' + (i + 1) + ': ' + stop.label + ', ' + stop.year);
      button.innerHTML =
        '<span class="ball">' + BALL_SVG + '</span>' +
        '<span class="stop-label">' + escapeHtml(stop.label) + '</span>' +
        '<span class="stop-year">' + escapeHtml(stop.year) + '</span>';
      button.addEventListener('click', function (event) {
        hideHint();
        goToCard(firstCardOfStop[i], 0);
        // After a mouse click, drop focus so Space still means "Next"
        if (event.detail > 0) button.blur();
      });
      item.appendChild(button);
      track.appendChild(item);
      stopButtons.push(button);
    });

    els.timeline.appendChild(track);
  }

  function updateTimeline(stopIndex) {
    stopButtons.forEach(function (button, i) {
      button.classList.toggle('is-active', i === stopIndex);
      button.classList.toggle('is-past', i < stopIndex);
      if (i === stopIndex) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });
    // Line fills from the first ball to the active ball
    const share = stopIndex / (TIMELINE.length - 1);
    timelineFill.style.width = 'calc((100% - 100% / 6) * ' + share + ')';
  }

  // ---------- Next / Back ----------
  function next() {
    hideHint();
    const chunkCount = cards[cardIndex].card.chunks.length;
    if (chunkIndex < chunkCount - 1) setActiveChunk(chunkIndex + 1, true);
    else if (cardIndex < cards.length - 1) goToCard(cardIndex + 1, 0);
  }

  function back() {
    hideHint();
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
    const onButton = event.target.tagName === 'BUTTON';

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

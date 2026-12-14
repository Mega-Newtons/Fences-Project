// Fences · led.js
// LED text for every scoreboard: faint unlit segments behind amber lit characters.
// Font: DSEG7 Classic (self-hosted, SIL OFL). Its "s" glyph is the same shape as "5",
// so a lowercase "s" is drawn smaller to stay readable (1930s must not read 19305).
// Used by main.js now; the FRQ, Reflections and Contents boards reuse it in step 6.

window.Led = (function () {
  'use strict';

  function escapeHtml(text) {
    return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // Returns HTML for one LED readout.
  //   text   what to light, e.g. "1930s", "7", "-"
  //   width  optional number of digit slots to show unlit behind it (default: text length)
  //   end    true = right-align the lit text inside the slots (for counters)
  function render(text, options) {
    const opts = options || {};
    const str = String(text);
    let ghost = '';
    let lit = '';

    for (const ch of str) {
      if (ch === 's') {
        // the font's "s" glyph looks broken when small; its "5" shape is the right 7-segment s
        ghost += '<span class="led-small">8</span>';
        lit += '<span class="led-small">5</span>';
      } else if (ch === ' ') {
        ghost += ' ';
        lit += ' ';
      } else {
        ghost += '8';
        lit += escapeHtml(ch);
      }
    }
    if (opts.width && opts.width > str.length) ghost = '8'.repeat(opts.width - str.length) + ghost;

    return '<span class="led' + (opts.end ? ' is-end' : '') + '" aria-hidden="true">' +
      '<span class="led-ghost">' + ghost + '</span>' +
      '<span class="led-lit">' + lit + '</span></span>';
  }

  // Only the unlit segments: an empty slot on a board
  function ghost(width) {
    return '<span class="led" aria-hidden="true"><span class="led-ghost">' + '8'.repeat(width || 1) + '</span></span>';
  }

  return { render: render, ghost: ghost, escapeHtml: escapeHtml };
})();

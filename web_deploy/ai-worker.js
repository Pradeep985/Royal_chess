/**
 * Royal Chess AI Web Worker
 * Runs search, Top-3 analysis, and move evaluation off the main UI thread
 * so 3D animations, touch input, and chess clocks stay responsive.
 */
importScripts('./chess-core.js');

const Core = self.RoyalChessCore;

self.onmessage = function (e) {
  const msg = e.data || {};
  const { id, type, state, difficulty, n, depth } = msg;
  try {
    if (type === 'pickMove') {
      const move = Core.pickAIMove(state, difficulty || 2);
      self.postMessage({ id, ok: true, move });
    } else if (type === 'topN') {
      const moves = Core.getTopNMoves(state, n || 3, depth || 2);
      self.postMessage({ id, ok: true, moves });
    } else if (type === 'eval') {
      const score = Core.evaluatePositionSearch(state, depth || 2);
      self.postMessage({ id, ok: true, score });
    } else {
      self.postMessage({ id, ok: false, error: 'Unknown worker request type: ' + type });
    }
  } catch (err) {
    self.postMessage({ id, ok: false, error: err && err.message ? err.message : String(err) });
  }
};

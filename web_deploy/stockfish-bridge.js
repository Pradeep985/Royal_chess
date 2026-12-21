/**
 * Stockfish WASM Web Worker Bridge for Royal Chess (Expert / 3000+ Elo mode).
 *
 * Setup:
 * 1. Download stockfish.js & stockfish.wasm from https://github.com/nmrugg/stockfish.js/releases
 * 2. Place both files in this same folder next to index.html.
 * 3. Add <script src="./stockfish-bridge.js"></script> before </body> in index.html.
 */
window.RoyalChessStockfish = {
  worker: null,
  ready: false,
  pendingResolve: null,
  init(workerPath = './stockfish.js') {
    try {
      this.worker = new Worker(workerPath);
      this.worker.onmessage = (e) => {
        const line = typeof e.data === 'string' ? e.data : '';
        if (line === 'uciok') this.ready = true;
        if (line.startsWith('bestmove ') && this.pendingResolve) {
          const uci = line.split(' ')[1];
          const done = this.pendingResolve;
          this.pendingResolve = null;
          done(uci === '(none)' ? null : uci);
        }
      };
      this.worker.postMessage('uci');
      return true;
    } catch (err) {
      console.warn('Stockfish worker unavailable; falling back to built-in Expert AI.', err);
      return false;
    }
  },
  getBestMove(fen, depth = 14) {
    if (!this.worker || !this.ready) return Promise.resolve(null);
    return new Promise((resolve) => {
      this.pendingResolve = resolve;
      this.worker.postMessage(`position fen ${fen}`);
      this.worker.postMessage(`go depth ${depth}`);
    });
  }
};

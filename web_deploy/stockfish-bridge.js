/**
 * Stockfish WASM Web Worker Bridge for Royal Chess (Expert / 3000+ Elo mode).
 *
 * Setup (single-threaded build recommended for Android WebView compatibility):
 * 1. Download stockfish.js & stockfish.wasm from https://github.com/nmrugg/stockfish.js/releases
 * 2. Place both files in this same folder next to index.html.
 * 3. Add <script src="./stockfish-bridge.js"></script> before </body> in index.html.
 */
window.RoyalChessStockfish = {
  worker: null,
  ready: false,
  _pending: null,
  _timer: null,
  _initPromise: null,
  _lines: [],

  init(workerPath = './stockfish.js', opts = {}) {
    if (this._initPromise) return this._initPromise;
    this._initPromise = new Promise((resolve) => {
      try {
        this.worker = new Worker(workerPath);
        const timeout = setTimeout(() => {
          if (!this.ready) {
            this.dispose();
            resolve(false);
          }
        }, opts.initTimeoutMs || 8000);

        this.worker.onerror = (err) => {
          clearTimeout(timeout);
          console.warn('Stockfish worker error; falling back to built-in AI.', err);
          this.dispose();
          resolve(false);
        };

        this.worker.onmessage = (e) => {
          const line = typeof e.data === 'string' ? e.data.trim() : '';
          if (!line) return;

          if (line === 'uciok') {
            clearTimeout(timeout);
            this.ready = true;
            if (typeof opts.skillLevel === 'number') {
              this.setOption('Skill Level', Math.max(0, Math.min(20, opts.skillLevel)));
            }
            if (typeof opts.multiPV === 'number') {
              this.setOption('MultiPV', Math.max(1, Math.min(5, opts.multiPV)));
            }
            resolve(true);
            return;
          }

          if (line.startsWith('info ') && line.includes(' pv ')) {
            this._lines.push(line);
          }

          if (line.startsWith('bestmove ') && this._pending) {
            const uci = line.split(/\s+/)[1];
            const done = this._pending;
            const lines = this._lines.slice();
            this._clearPending();
            done({ bestMove: uci === '(none)' ? null : uci, info: lines });
          }
        };

        this.worker.postMessage('uci');
      } catch (err) {
        console.warn('Stockfish worker unavailable; falling back to built-in AI.', err);
        this.dispose();
        resolve(false);
      }
    });
    return this._initPromise;
  },

  setOption(name, value) {
    if (!this.worker) return;
    this.worker.postMessage(`setoption name ${name} value ${value}`);
  },

  stop() {
    if (this.worker && this._pending) {
      this.worker.postMessage('stop');
    }
    this._clearPending();
  },

  _clearPending() {
    if (this._timer) {
      clearTimeout(this._timer);
      this._timer = null;
    }
    this._pending = null;
    this._lines = [];
  },

  getBestMove(fen, { depth = 12, moveTimeMs = 4000, skillLevel = null } = {}) {
    if (!this.worker || !this.ready) return Promise.resolve(null);
    this.stop();
    if (typeof skillLevel === 'number') {
      this.setOption('Skill Level', Math.max(0, Math.min(20, skillLevel)));
    }
    return new Promise((resolve) => {
      this._lines = [];
      this._pending = (res) => resolve(res ? res.bestMove : null);
      this._timer = setTimeout(() => {
        if (this.worker) this.worker.postMessage('stop');
        const done = this._pending;
        this._clearPending();
        if (done) done(null);
      }, moveTimeMs + 1500);
      this.worker.postMessage(`position fen ${fen}`);
      this.worker.postMessage(`go depth ${depth} movetime ${moveTimeMs}`);
    });
  },

  analyze(fen, { depth = 12, multiPV = 3, moveTimeMs = 3500 } = {}) {
    if (!this.worker || !this.ready) return Promise.resolve([]);
    this.stop();
    this.setOption('MultiPV', multiPV);
    return new Promise((resolve) => {
      this._lines = [];
      this._pending = (res) => resolve(res ? res.info : []);
      this._timer = setTimeout(() => {
        const done = this._pending;
        const lines = this._lines.slice();
        this._clearPending();
        if (done) done({ info: lines });
      }, moveTimeMs + 1500);
      this.worker.postMessage(`position fen ${fen}`);
      this.worker.postMessage(`go depth ${depth} movetime ${moveTimeMs}`);
    });
  },

  dispose() {
    this._clearPending();
    if (this.worker) {
      try { this.worker.terminate(); } catch (e) {}
    }
    this.worker = null;
    this.ready = false;
    this._initPromise = null;
  }
};

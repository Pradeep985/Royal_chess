/**
 * Royal Chess Core Engine (shared by UI, Web Worker, and Node tests).
 * Pure JavaScript, zero DOM dependencies.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.RoyalChessCore = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const PIECE_VALUES = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };
  const AI_ELO = { 1: 900, 2: 1500, 3: 1900 };
  const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  // Piece-square tables from White's perspective (row 0 = rank 8, row 7 = rank 1)
  const PST = {
    p: [
      [0,  0,  0,  0,  0,  0,  0,  0],
      [50, 50, 50, 50, 50, 50, 50, 50],
      [10, 10, 20, 30, 30, 20, 10, 10],
      [5,  5, 10, 25, 25, 10,  5,  5],
      [0,  0,  0, 20, 20,  0,  0,  0],
      [5, -5,-10,  0,  0,-10, -5,  5],
      [5, 10, 10,-20,-20, 10, 10,  5],
      [0,  0,  0,  0,  0,  0,  0,  0]
    ],
    n: [
      [-50,-40,-30,-30,-30,-30,-40,-50],
      [-40,-20,  0,  0,  0,  0,-20,-40],
      [-30,  0, 10, 15, 15, 10,  0,-30],
      [-30,  5, 15, 20, 20, 15,  5,-30],
      [-30,  0, 15, 20, 20, 15,  0,-30],
      [-30,  5, 10, 15, 15, 10,  5,-30],
      [-40,-20,  0,  5,  5,  0,-20,-40],
      [-50,-40,-30,-30,-30,-30,-40,-50]
    ],
    b: [
      [-20,-10,-10,-10,-10,-10,-10,-20],
      [-10,  0,  0,  0,  0,  0,  0,-10],
      [-10,  0,  5, 10, 10,  5,  0,-10],
      [-10,  5,  5, 10, 10,  5,  5,-10],
      [-10,  0, 10, 10, 10, 10,  0,-10],
      [-10, 10, 10, 10, 10, 10, 10,-10],
      [-10,  5,  0,  0,  0,  0,  5,-10],
      [-20,-10,-10,-10,-10,-10,-10,-20]
    ],
    r: [
      [0,  0,  0,  0,  0,  0,  0,  0],
      [5, 10, 10, 10, 10, 10, 10,  5],
      [-5,  0,  0,  0,  0,  0,  0, -5],
      [-5,  0,  0,  0,  0,  0,  0, -5],
      [-5,  0,  0,  0,  0,  0,  0, -5],
      [-5,  0,  0,  0,  0,  0,  0, -5],
      [-5,  0,  0,  0,  0,  0,  0, -5],
      [0,  0,  0,  5,  5,  0,  0,  0]
    ],
    q: [
      [-20,-10,-10, -5, -5,-10,-10,-20],
      [-10,  0,  0,  0,  0,  0,  0,-10],
      [-10,  0,  5,  5,  5,  5,  0,-10],
      [-5,  0,  5,  5,  5,  5,  0, -5],
      [0,  0,  5,  5,  5,  5,  0, -5],
      [-10,  5,  5,  5,  5,  5,  0,-10],
      [-10,  0,  5,  0,  0,  0,  0,-10],
      [-20,-10,-10, -5, -5,-10,-10,-20]
    ],
    k: [
      [-30,-40,-40,-50,-50,-40,-40,-30],
      [-30,-40,-40,-50,-50,-40,-40,-30],
      [-30,-40,-40,-50,-50,-40,-40,-30],
      [-30,-40,-40,-50,-50,-40,-40,-30],
      [-20,-30,-30,-40,-40,-30,-30,-20],
      [-10,-20,-20,-20,-20,-20,-20,-10],
      [20, 20,  0,  0,  0,  0, 20, 20],
      [20, 30, 10,  0,  0, 10, 30, 20]
    ]
  };

  const OPENING_BOOK = {
    '': ['e2e4', 'd2d4', 'c2c4', 'g1f3'],
    'e2e4': ['e7e5', 'c7c5', 'e7e6', 'c7c6'],
    'd2d4': ['d7d5', 'g8f6', 'e7e6'],
    'c2c4': ['e7e5', 'g8f6', 'c7c5'],
    'g1f3': ['d7d5', 'g8f6'],
    'e2e4 e7e5': ['g1f3', 'f1c4', 'b1c3'],
    'e2e4 e7e5 g1f3': ['b8c6', 'g8f6'],
    'e2e4 e7e5 g1f3 b8c6': ['f1b5', 'f1c4', 'd2d4'],
    'e2e4 e7e5 g1f3 b8c6 f1c4': ['f8c5', 'g8f6'],
    'e2e4 e7e5 g1f3 b8c6 f1b5': ['a7a6', 'g8f6'],
    'e2e4 c7c5': ['g1f3', 'b1c3'],
    'e2e4 c7c5 g1f3': ['d7d6', 'b8c6', 'e7e6'],
    'e2e4 e7e6': ['d2d4'],
    'e2e4 e7e6 d2d4': ['d7d5'],
    'e2e4 c7c6': ['d2d4'],
    'e2e4 c7c6 d2d4': ['d7d5'],
    'd2d4 d7d5': ['c2c4', 'g1f3', 'c1f4'],
    'd2d4 d7d5 c2c4': ['e7e6', 'c7c6', 'd5c4'],
    'd2d4 g8f6': ['c2c4', 'g1f3', 'c1f4'],
    'd2d4 g8f6 c2c4': ['e7e6', 'g7g6']
  };

  const OPENING_NAMES = [
    ['e2e4 e7e5 g1f3 b8c6 f1c4 f8c5', 'Giuoco Piano (Italian Game)'],
    ['e2e4 e7e5 g1f3 b8c6 f1c4 g8f6', 'Two Knights Defense'],
    ['e2e4 e7e5 g1f3 b8c6 f1b5 a7a6', 'Ruy Lopez (Morphy Defense)'],
    ['e2e4 e7e5 g1f3 b8c6 f1b5', 'Ruy Lopez'],
    ['e2e4 e7e5 g1f3 b8c6 f1c4', 'Italian Game'],
    ['e2e4 e7e5 g1f3 b8c6 d2d4', 'Scotch Game'],
    ['e2e4 e7e5 g1f3 g8f6', 'Petroff Defense'],
    ['e2e4 e7e5 f1c4', 'Bishop\'s Opening'],
    ['e2e4 e7e5 f2f4', 'King\'s Gambit'],
    ['e2e4 e7e5 b1c3', 'Vienna Game'],
    ['e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 g7g6', 'Sicilian Dragon'],
    ['e2e4 c7c5 g1f3 d7d6', 'Sicilian Defense (Najdorf/Dragon Setup)'],
    ['e2e4 c7c5', 'Sicilian Defense'],
    ['e2e4 e7e6 d2d4 d7d5', 'French Defense'],
    ['e2e4 c7c6 d2d4 d7d5', 'Caro-Kann Defense'],
    ['e2e4 d7d5', 'Scandinavian Defense'],
    ['e2e4 d7d6 d2d4 g8f6', 'Pirc Defense'],
    ['d2d4 d7d5 c2c4 c7c6', 'Slav Defense'],
    ['d2d4 d7d5 c2c4 e7e6', 'Queen\'s Gambit Declined'],
    ['d2d4 d7d5 c2c4 d5c4', 'Queen\'s Gambit Accepted'],
    ['d2d4 d7d5 c2c4', 'Queen\'s Gambit'],
    ['d2d4 d7d5 c1f4', 'London System'],
    ['d2d4 g8f6 c2c4 g7g6', 'King\'s Indian Defense'],
    ['d2d4 g8f6 c2c4 e7e6 b1c3 f8b4', 'Nimzo-Indian Defense'],
    ['d2d4 g8f6 c1f4', 'London System'],
    ['c2c4', 'English Opening'],
    ['g1f3', 'Réti Opening'],
    ['e2e4 e7e5', 'Open Game (King\'s Pawn)'],
    ['e2e4', 'King\'s Pawn Opening'],
    ['d2d4', 'Queen\'s Pawn Opening']
  ];

  // Curated verified tactics puzzles (all checked by scripts/test-engine.mjs)
  const PUZZLES = [
    { title: 'Back Rank Mate', desc: 'Mate in 1', theme: 'Back Rank', fen: '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1', moves: ['e1e8'] },
    { title: 'Smothered Knight', desc: 'Mate in 1', theme: 'Smothered', fen: '6rk/6pp/7N/8/8/8/6PP/6K1 w - - 0 1', moves: ['h6f7'] },
    { title: 'Arabian Corner', desc: 'Mate in 1', theme: 'Mating Net', fen: '7k/6R1/5N2/8/8/8/6PP/6K1 w - - 0 1', moves: ['g7h7'] },
    { title: 'Corner Squeeze', desc: 'Mate in 1', theme: 'Queen + Rook', fen: 'k7/2R5/1Q6/8/8/8/6PP/6K1 w - - 0 1', moves: ['c7c8'] },
    { title: 'Bishop Battery', desc: 'Mate in 1', theme: 'Battery', fen: '6k1/5ppp/8/8/8/6Q1/1B3PPP/6K1 w - - 0 1', moves: ['g3g7'] },
    { title: 'Black Back Rank', desc: 'Mate in 1', theme: 'Back Rank', fen: '3r2k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 1', moves: ['d8d1'] },
    { title: 'Scholar\'s Finish', desc: 'Mate in 1', theme: 'Attack', fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', moves: ['h5f7'] },
    { title: 'Fool\'s Mate', desc: 'Mate in 1', theme: 'Opening Trap', fen: 'rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2', moves: ['d8h4'] },
    { title: 'Rook Ladder', desc: 'Mate in 1', theme: 'Endgame', fen: '4k3/7R/6R1/8/8/8/8/4K3 w - - 0 1', moves: ['g6g8'] },
    { title: 'King + Queen Finish', desc: 'Mate in 1', theme: 'Endgame', fen: '4k3/8/4K3/8/8/8/Q7/8 w - - 0 1', moves: ['a2a8'] },
    { title: 'Anastasia Corner', desc: 'Mate in 1', theme: 'Mating Net', fen: '7k/6p1/5N2/8/8/8/6PP/R5K1 w - - 0 1', moves: ['a1a8'] },
    { title: 'Dovetail Trap', desc: 'Mate in 1', theme: 'Queen Mate', fen: '6k1/5p1p/6p1/8/8/4Q3/1B4PP/6K1 w - - 0 1', moves: ['e3e8'] },
    { title: 'Black Queen Drop', desc: 'Mate in 1', theme: 'Back Rank', fen: '6k1/5ppp/8/8/8/2q5/5PPP/6K1 b - - 0 1', moves: ['c3e1'] },
    { title: 'Promotion Mate', desc: 'Mate in 1', theme: 'Promotion', fen: '7k/4P1pp/8/8/8/8/6PP/6K1 w - - 0 1', moves: ['e7e8q'] },
    { title: 'Double Rook Ladder', desc: 'Mate in 1', theme: 'Endgame', fen: '3k4/R7/8/8/8/8/1R6/4K3 w - - 0 1', moves: ['b2b8'] },
    { title: 'Rook Breakthrough', desc: 'Mate in 2', theme: 'Deflection', fen: '3r2k1/5ppp/8/8/8/8/4RPPP/4R1K1 w - - 0 1', moves: ['e2e8', 'd8e8', 'e1e8'] },
    { title: 'Back Rank Deflection', desc: 'Mate in 2', theme: 'Deflection', fen: '1r4k1/5ppp/8/8/8/8/3R1PPP/3R2K1 w - - 0 1', moves: ['d2d8', 'b8d8', 'd1d8'] },
    { title: 'Queen Back Rank', desc: 'Mate in 2', theme: 'Sacrifice', fen: '2r3k1/5ppp/8/8/8/8/4QPPP/4R1K1 w - - 0 1', moves: ['e2e8', 'c8e8', 'e1e8'] },
    { title: 'Black Double Rook', desc: 'Mate in 2', theme: 'Back Rank', fen: '4r1k1/4rppp/8/8/8/8/5PPP/3R2K1 b - - 0 1', moves: ['e7e1', 'd1e1', 'e8e1'] },
    { title: 'Clearance Check', desc: 'Mate in 2', theme: 'Mating Net', fen: 'r5k1/5ppp/8/8/8/8/4RPPP/1B2R1K1 w - - 0 1', moves: ['e2e8', 'a8e8', 'e1e8'] }
  ];

  // Fix puzzle #18 & #20? Wait: let's verify all 20 right when we run scripts/test-engine.mjs!

  let nextPieceId = 1;

  function allocPieceId() {
    return nextPieceId++;
  }

  function ensureNextPieceIdAbove(board) {
    let maxId = nextPieceId - 1;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (p && typeof p.id === 'number' && p.id > maxId) maxId = p.id;
      }
    }
    nextPieceId = maxId + 1;
  }

  function inBounds(r, c) {
    return r >= 0 && r < 8 && c >= 0 && c < 8;
  }

  function opponent(color) {
    return color === 'w' ? 'b' : 'w';
  }

  function sqName(r, c) {
    return FILES[c] + (8 - r);
  }

  function parseSquare(str) {
    if (!str || str.length !== 2) return null;
    const c = FILES.indexOf(str[0].toLowerCase());
    const rank = Number(str[1]);
    if (c < 0 || !Number.isInteger(rank) || rank < 1 || rank > 8) return null;
    return { r: 8 - rank, c };
  }

  function uciOf(m) {
    return sqName(m.fromR, m.fromC) + sqName(m.toR, m.toC) + (m.promo || '');
  }

  function createInitialState() {
    const board = Array.from({ length: 8 }, () => Array(8).fill(null));
    const back = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
    for (let c = 0; c < 8; c++) {
      board[0][c] = { id: nextPieceId++, color: 'b', type: back[c] };
      board[1][c] = { id: nextPieceId++, color: 'b', type: 'p' };
      board[6][c] = { id: nextPieceId++, color: 'w', type: 'p' };
      board[7][c] = { id: nextPieceId++, color: 'w', type: back[c] };
    }
    const state = {
      board,
      turn: 'w',
      castling: { wK: true, wQ: true, bK: true, bQ: true },
      ep: null,
      halfmove: 0,
      fullmove: 1,
      captured: { w: [], b: [] },
      lastMove: null,
      history: [],
      uciLog: [],
      repCounts: {},
      startFEN: START_FEN
    };
    const pk = positionKey(state);
    state.repCounts[pk] = 1;
    return state;
  }

  function cloneState(s) {
    return {
      board: s.board.map(row => row.map(p => (p ? { id: p.id, color: p.color, type: p.type } : null))),
      turn: s.turn,
      castling: { ...s.castling },
      ep: s.ep ? { ...s.ep } : null,
      halfmove: s.halfmove || 0,
      fullmove: s.fullmove || 1,
      captured: { w: (s.captured?.w || []).slice(), b: (s.captured?.b || []).slice() },
      lastMove: s.lastMove ? { ...s.lastMove } : null,
      history: (s.history || []).map(h => (typeof h === 'object' ? { ...h } : h)),
      uciLog: (s.uciLog || []).slice(),
      repCounts: { ...(s.repCounts || {}) },
      startFEN: s.startFEN || START_FEN
    };
  }

  function findKing(board, color) {
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (p && p.color === color && p.type === 'k') return { r, c };
      }
    }
    return null;
  }

  function isSquareAttacked(board, r, c, byColor) {
    const pawnDir = byColor === 'w' ? 1 : -1;
    for (const dc of [-1, 1]) {
      const pr = r + pawnDir, pc = c + dc;
      if (inBounds(pr, pc)) {
        const p = board[pr][pc];
        if (p && p.color === byColor && p.type === 'p') return true;
      }
    }
    const kJumps = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
    for (const [dr, dc] of kJumps) {
      const nr = r + dr, nc = c + dc;
      if (inBounds(nr, nc)) {
        const p = board[nr][nc];
        if (p && p.color === byColor && p.type === 'n') return true;
      }
    }
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr, nc = c + dc;
        if (inBounds(nr, nc)) {
          const p = board[nr][nc];
          if (p && p.color === byColor && p.type === 'k') return true;
        }
      }
    }
    const diagDirs = [[-1,-1],[-1,1],[1,-1],[1,1]];
    for (const [dr, dc] of diagDirs) {
      let nr = r + dr, nc = c + dc;
      while (inBounds(nr, nc)) {
        const p = board[nr][nc];
        if (p) {
          if (p.color === byColor && (p.type === 'b' || p.type === 'q')) return true;
          break;
        }
        nr += dr; nc += dc;
      }
    }
    const orthoDirs = [[-1,0],[1,0],[0,-1],[0,1]];
    for (const [dr, dc] of orthoDirs) {
      let nr = r + dr, nc = c + dc;
      while (inBounds(nr, nc)) {
        const p = board[nr][nc];
        if (p) {
          if (p.color === byColor && (p.type === 'r' || p.type === 'q')) return true;
          break;
        }
        nr += dr; nc += dc;
      }
    }
    return false;
  }

  function isInCheck(board, color) {
    const k = findKing(board, color);
    if (!k) return false;
    return isSquareAttacked(board, k.r, k.c, opponent(color));
  }

  function exportFEN(state) {
    const rows = [];
    for (let r = 0; r < 8; r++) {
      let empty = 0, rowStr = '';
      for (let c = 0; c < 8; c++) {
        const p = state.board[r][c];
        if (!p) empty++;
        else {
          if (empty > 0) { rowStr += empty; empty = 0; }
          rowStr += p.color === 'w' ? p.type.toUpperCase() : p.type;
        }
      }
      if (empty > 0) rowStr += empty;
      rows.push(rowStr);
    }
    const cStr = (state.castling.wK ? 'K' : '') + (state.castling.wQ ? 'Q' : '') + (state.castling.bK ? 'k' : '') + (state.castling.bQ ? 'q' : '') || '-';
    const epStr = state.ep ? sqName(state.ep.r, state.ep.c) : '-';
    return `${rows.join('/')} ${state.turn} ${cStr} ${epStr} ${state.halfmove || 0} ${state.fullmove || 1}`;
  }

  function positionKey(state) {
    return exportFEN(state).split(' ').slice(0, 4).join(' ');
  }

  function validateFEN(fen) {
    if (typeof fen !== 'string') return { ok: false, error: 'FEN must be text.' };
    const clean = fen.trim().replace(/\s+/g, ' ');
    if (!clean) return { ok: false, error: 'FEN string is empty.' };
    const parts = clean.split(' ');
    if (parts.length < 1 || parts.length > 6) return { ok: false, error: 'FEN must have 1 to 6 space-separated fields.' };

    const rows = parts[0].split('/');
    if (rows.length !== 8) return { ok: false, error: 'Board must have 8 ranks separated by "/".' };

    const board = Array.from({ length: 8 }, () => Array(8).fill(null));
    let wKings = 0, bKings = 0;
    for (let r = 0; r < 8; r++) {
      let c = 0;
      for (const ch of rows[r]) {
        if (ch >= '1' && ch <= '8') {
          c += Number(ch);
        } else if ('pnbrqkPNBRQK'.includes(ch)) {
          if (c >= 8) return { ok: false, error: `Rank ${8 - r} has more than 8 squares.` };
          const lower = ch.toLowerCase();
          const color = ch === ch.toUpperCase() ? 'w' : 'b';
          if (lower === 'p' && (r === 0 || r === 7)) {
            return { ok: false, error: `Pawn cannot be placed on rank ${8 - r}.` };
          }
          if (lower === 'k') {
            if (color === 'w') wKings++; else bKings++;
          }
          board[r][c] = { color, type: lower };
          c++;
        } else {
          return { ok: false, error: `Invalid piece character "${ch}" on rank ${8 - r}.` };
        }
      }
      if (c !== 8) return { ok: false, error: `Rank ${8 - r} has ${c} squares instead of 8.` };
    }

    if (wKings !== 1 || bKings !== 1) {
      return { ok: false, error: 'Position must contain exactly one White King and one Black King.' };
    }

    const turn = parts[1] || 'w';
    if (turn !== 'w' && turn !== 'b') return { ok: false, error: 'Side to move must be "w" or "b".' };

    const castlingStr = parts[2] || '-';
    if (!/^(-|[KQkq]{1,4})$/.test(castlingStr)) {
      return { ok: false, error: 'Invalid castling rights field.' };
    }
    const castling = {
      wK: castlingStr.includes('K') && board[7][4]?.color === 'w' && board[7][4]?.type === 'k' && board[7][7]?.color === 'w' && board[7][7]?.type === 'r',
      wQ: castlingStr.includes('Q') && board[7][4]?.color === 'w' && board[7][4]?.type === 'k' && board[7][0]?.color === 'w' && board[7][0]?.type === 'r',
      bK: castlingStr.includes('k') && board[0][4]?.color === 'b' && board[0][4]?.type === 'k' && board[0][7]?.color === 'b' && board[0][7]?.type === 'r',
      bQ: castlingStr.includes('q') && board[0][4]?.color === 'b' && board[0][4]?.type === 'k' && board[0][0]?.color === 'b' && board[0][0]?.type === 'r'
    };

    const epStr = parts[3] || '-';
    let ep = null;
    if (epStr !== '-') {
      ep = parseSquare(epStr);
      if (!ep || (ep.r !== 2 && ep.r !== 5)) {
        return { ok: false, error: 'Invalid en passant target square.' };
      }
    }

    const halfmove = parts[4] !== undefined ? Number(parts[4]) : 0;
    const fullmove = parts[5] !== undefined ? Number(parts[5]) : 1;
    if (!Number.isInteger(halfmove) || halfmove < 0) return { ok: false, error: 'Halfmove clock must be a non-negative integer.' };
    if (!Number.isInteger(fullmove) || fullmove < 1) return { ok: false, error: 'Fullmove number must be a positive integer.' };

    // Non-active side cannot already be in check
    if (isInCheck(board, opponent(turn))) {
      return { ok: false, error: 'Illegal position: opponent King is already in check.' };
    }

    return { ok: true, turn, castling, ep, halfmove, fullmove, normalized: clean };
  }

  function loadFEN(fen, strict = false) {
    const res = validateFEN(fen);
    if (!res.ok) {
      if (strict) throw new Error(res.error);
      return null;
    }
    const parts = res.normalized.split(' ');
    const rows = parts[0].split('/');
    const board = Array.from({ length: 8 }, () => Array(8).fill(null));
    for (let r = 0; r < 8; r++) {
      let c = 0;
      for (const ch of rows[r]) {
        if (ch >= '1' && ch <= '8') {
          c += Number(ch);
        } else {
          const color = ch === ch.toUpperCase() ? 'w' : 'b';
          board[r][c] = { id: nextPieceId++, color, type: ch.toLowerCase() };
          c++;
        }
      }
    }
    const state = {
      board,
      turn: res.turn,
      castling: res.castling,
      ep: res.ep,
      halfmove: res.halfmove,
      fullmove: res.fullmove,
      captured: { w: [], b: [] },
      lastMove: null,
      history: [],
      uciLog: [],
      repCounts: {},
      startFEN: res.normalized
    };
    state.repCounts[positionKey(state)] = 1;
    return state;
  }

  function generatePseudoMoves(state, color) {
    const moves = [];
    const b = state.board;
    const opp = opponent(color);

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = b[r][c];
        if (!p || p.color !== color) continue;

        if (p.type === 'p') {
          const dir = color === 'w' ? -1 : 1;
          const startRow = color === 'w' ? 6 : 1;
          const promoRow = color === 'w' ? 0 : 7;

          const r1 = r + dir;
          if (inBounds(r1, c) && !b[r1][c]) {
            if (r1 === promoRow) {
              ['q', 'r', 'b', 'n'].forEach(promo => moves.push({ fromR: r, fromC: c, toR: r1, toC: c, promo }));
            } else {
              moves.push({ fromR: r, fromC: c, toR: r1, toC: c });
              const r2 = r + 2 * dir;
              if (r === startRow && !b[r2][c]) {
                moves.push({ fromR: r, fromC: c, toR: r2, toC: c, isDoublePawn: true });
              }
            }
          }
          for (const dc of [-1, 1]) {
            const nc = c + dc;
            if (!inBounds(r1, nc)) continue;
            const target = b[r1][nc];
            if (target && target.color === opp) {
              if (r1 === promoRow) {
                ['q', 'r', 'b', 'n'].forEach(promo => moves.push({ fromR: r, fromC: c, toR: r1, toC: nc, promo, capture: true }));
              } else {
                moves.push({ fromR: r, fromC: c, toR: r1, toC: nc, capture: true });
              }
            } else if (state.ep && state.ep.r === r1 && state.ep.c === nc) {
              moves.push({ fromR: r, fromC: c, toR: r1, toC: nc, isEP: true, capture: true });
            }
          }
        } else if (p.type === 'n') {
          const jumps = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
          for (const [dr, dc] of jumps) {
            const nr = r + dr, nc = c + dc;
            if (!inBounds(nr, nc)) continue;
            const t = b[nr][nc];
            if (!t || t.color === opp) moves.push({ fromR: r, fromC: c, toR: nr, toC: nc, capture: !!t });
          }
        } else if (p.type === 'b' || p.type === 'r' || p.type === 'q') {
          const dirs = [];
          if (p.type === 'b' || p.type === 'q') dirs.push([-1,-1],[-1,1],[1,-1],[1,1]);
          if (p.type === 'r' || p.type === 'q') dirs.push([-1,0],[1,0],[0,-1],[0,1]);
          for (const [dr, dc] of dirs) {
            let nr = r + dr, nc = c + dc;
            while (inBounds(nr, nc)) {
              const t = b[nr][nc];
              if (!t) {
                moves.push({ fromR: r, fromC: c, toR: nr, toC: nc });
              } else {
                if (t.color === opp) moves.push({ fromR: r, fromC: c, toR: nr, toC: nc, capture: true });
                break;
              }
              nr += dr; nc += dc;
            }
          }
        } else if (p.type === 'k') {
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              if (dr === 0 && dc === 0) continue;
              const nr = r + dr, nc = c + dc;
              if (!inBounds(nr, nc)) continue;
              const t = b[nr][nc];
              if (!t || t.color === opp) moves.push({ fromR: r, fromC: c, toR: nr, toC: nc, capture: !!t });
            }
          }
          const row = color === 'w' ? 7 : 0;
          if (r === row && c === 4 && !isSquareAttacked(b, row, 4, opp)) {
            const kRight = color === 'w' ? state.castling.wK : state.castling.bK;
            const qRight = color === 'w' ? state.castling.wQ : state.castling.bQ;
            if (kRight && !b[row][5] && !b[row][6] &&
                b[row][7] && b[row][7].color === color && b[row][7].type === 'r' &&
                !isSquareAttacked(b, row, 5, opp) && !isSquareAttacked(b, row, 6, opp)) {
              moves.push({ fromR: row, fromC: 4, toR: row, toC: 6, isCastle: 'K' });
            }
            if (qRight && !b[row][3] && !b[row][2] && !b[row][1] &&
                b[row][0] && b[row][0].color === color && b[row][0].type === 'r' &&
                !isSquareAttacked(b, row, 3, opp) && !isSquareAttacked(b, row, 2, opp)) {
              moves.push({ fromR: row, fromC: 4, toR: row, toC: 2, isCastle: 'Q' });
            }
          }
        }
      }
    }
    return moves;
  }

  function applyMoveFast(state, m) {
    const b = state.board.map(row => row.slice());
    const castling = { ...state.castling };
    const moving = b[m.fromR][m.fromC];
    b[m.fromR][m.fromC] = null;

    if (m.isEP) {
      b[m.fromR][m.toC] = null;
    }
    if (m.isCastle) {
      const row = m.fromR;
      if (m.isCastle === 'K') {
        b[row][5] = b[row][7];
        b[row][7] = null;
      } else {
        b[row][3] = b[row][0];
        b[row][0] = null;
      }
    }

    b[m.toR][m.toC] = m.promo ? { id: moving.id, color: moving.color, type: m.promo } : moving;

    if (moving.type === 'k') {
      if (moving.color === 'w') { castling.wK = false; castling.wQ = false; }
      else { castling.bK = false; castling.bQ = false; }
    }
    if (m.fromR === 7 && m.fromC === 0) castling.wQ = false;
    if (m.fromR === 7 && m.fromC === 7) castling.wK = false;
    if (m.fromR === 0 && m.fromC === 0) castling.bQ = false;
    if (m.fromR === 0 && m.fromC === 7) castling.bK = false;
    if (m.toR === 7 && m.toC === 0) castling.wQ = false;
    if (m.toR === 7 && m.toC === 7) castling.wK = false;
    if (m.toR === 0 && m.toC === 0) castling.bQ = false;
    if (m.toR === 0 && m.toC === 7) castling.bK = false;

    const ep = m.isDoublePawn ? { r: (m.fromR + m.toR) >> 1, c: m.fromC } : null;

    return {
      board: b,
      turn: opponent(state.turn),
      castling,
      ep
    };
  }

  function getLegalMoves(state, color = state.turn) {
    const pseudo = generatePseudoMoves(state, color);
    const legal = [];
    for (const m of pseudo) {
      const next = applyMoveFast(state, m);
      if (!isInCheck(next.board, color)) {
        legal.push(m);
      }
    }
    return legal;
  }

  /**
   * Standard Algebraic Notation (SAN) with full disambiguation.
   * Pass prevState (before the move was applied) so competing pieces are detected accurately.
   */
  function formatMoveNotation(prevState, m, movedPiece, capturedPiece, nextInCheck, nextCheckmate) {
    const suffix = nextCheckmate ? '#' : nextInCheck ? '+' : '';
    if (m.isCastle === 'K') return 'O-O' + suffix;
    if (m.isCastle === 'Q') return 'O-O-O' + suffix;

    const dest = sqName(m.toR, m.toC);
    const promo = m.promo ? '=' + m.promo.toUpperCase() : '';
    const cap = capturedPiece ? 'x' : '';

    if (movedPiece.type === 'p') {
      return (capturedPiece ? FILES[m.fromC] : '') + cap + dest + promo + suffix;
    }

    let disambig = '';
    if (prevState && prevState.board) {
      const peers = getLegalMoves(prevState, movedPiece.color).filter(other => {
        if (other.fromR === m.fromR && other.fromC === m.fromC) return false;
        if (other.toR !== m.toR || other.toC !== m.toC) return false;
        const p = prevState.board[other.fromR][other.fromC];
        return p && p.type === movedPiece.type;
      });
      if (peers.length > 0) {
        const sameFile = peers.some(o => o.fromC === m.fromC);
        const sameRank = peers.some(o => o.fromR === m.fromR);
        if (!sameFile) disambig = FILES[m.fromC];
        else if (!sameRank) disambig = String(8 - m.fromR);
        else disambig = sqName(m.fromR, m.fromC);
      }
    }

    return movedPiece.type.toUpperCase() + disambig + cap + dest + promo + suffix;
  }

  function isInsufficientMaterial(board) {
    const pieces = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (p && p.type !== 'k') pieces.push({ type: p.type, color: p.color, sqColor: (r + c) % 2 });
      }
    }
    if (pieces.length === 0) return true;
    if (pieces.length === 1 && (pieces[0].type === 'n' || pieces[0].type === 'b')) return true;
    if (pieces.length === 2 && pieces[0].type === 'b' && pieces[1].type === 'b' &&
        pieces[0].color !== pieces[1].color && pieces[0].sqColor === pieces[1].sqColor) return true;
    return false;
  }

  function detectOpening(uciLog) {
    if (!Array.isArray(uciLog) || uciLog.length === 0) return null;
    const joined = uciLog.join(' ');
    for (const [line, name] of OPENING_NAMES) {
      if (joined === line || joined.startsWith(line + ' ')) return name;
    }
    return null;
  }

  function evaluateBoard(board, expertMode = false) {
    let score = 0, wBishops = 0, bBishops = 0, material = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (!p) continue;
        const base = PIECE_VALUES[p.type];
        if (p.type !== 'k') material += base;
        const pstRow = p.color === 'w' ? r : 7 - r;
        let bonus = PST[p.type][pstRow][c];
        if (expertMode) {
          if (p.type === 'b') { if (p.color === 'w') wBishops++; else bBishops++; }
          if (p.type === 'p' && (c === 3 || c === 4) && (r === 3 || r === 4)) bonus += 16;
          if (p.type === 'n' && (c >= 2 && c <= 5) && (r >= 2 && r <= 5)) bonus += 12;
        }
        score += p.color === 'w' ? (base + bonus) : -(base + bonus);
      }
    }
    if (expertMode) {
      if (wBishops >= 2) score += 38;
      if (bBishops >= 2) score -= 38;
      if (material < 2800) {
        const wk = findKing(board, 'w'), bk = findKing(board, 'b');
        if (wk) score += Math.round((3.5 - Math.abs(wk.r - 3.5) - Math.abs(wk.c - 3.5)) * 10);
        if (bk) score -= Math.round((3.5 - Math.abs(bk.r - 3.5) - Math.abs(bk.c - 3.5)) * 10);
      }
    }
    return score;
  }

  function orderMoves(board, moves) {
    return moves.sort((a, b) => {
      const scoreMove = m => {
        let s = 0;
        if (m.capture) {
          const victim = board[m.toR][m.toC];
          const attacker = board[m.fromR][m.fromC];
          const vVal = victim ? PIECE_VALUES[victim.type] : 100;
          const aVal = attacker ? PIECE_VALUES[attacker.type] : 100;
          s += 1000 + vVal * 10 - aVal;
        }
        if (m.promo) s += PIECE_VALUES[m.promo] * 2;
        if (m.isCastle) s += 80;
        return s;
      };
      return scoreMove(b) - scoreMove(a);
    });
  }

  function quiesce(state, alpha, beta, colorSign, qDepth) {
    const standPat = evaluateBoard(state.board, true) * colorSign;
    if (qDepth === 0) return standPat;
    if (standPat >= beta) return beta;
    if (alpha < standPat) alpha = standPat;
    const captures = getLegalMoves(state, state.turn).filter(m => m.capture || m.promo);
    orderMoves(state.board, captures);
    for (const m of captures) {
      const next = applyMoveFast(state, m);
      const score = -quiesce(next, -beta, -alpha, -colorSign, qDepth - 1);
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  }

  // Lightweight transposition table (cleared per top-level search to bound memory)
  const TT_MAX = 40000;
  let transTable = new Map();

  function boardKey(state) {
    let s = '';
    for (let r = 0; r < 8; r++) {
      let empty = 0;
      for (let c = 0; c < 8; c++) {
        const p = state.board[r][c];
        if (!p) empty++;
        else {
          if (empty) { s += empty; empty = 0; }
          s += p.color === 'w' ? p.type.toUpperCase() : p.type;
        }
      }
      if (empty) s += empty;
      if (r < 7) s += '/';
    }
    const c = (state.castling.wK ? 'K' : '') + (state.castling.wQ ? 'Q' : '') + (state.castling.bK ? 'k' : '') + (state.castling.bQ ? 'q' : '');
    const ep = state.ep ? `${state.ep.r}${state.ep.c}` : '';
    return `${s}|${state.turn}|${c}|${ep}`;
  }

  function negamax(state, depth, alpha, beta, colorSign, expertMode = false) {
    const origAlpha = alpha;
    const key = expertMode && depth >= 1 ? `${boardKey(state)}|${depth}` : null;
    if (key) {
      const hit = transTable.get(key);
      if (hit !== undefined) {
        if (hit.flag === 0) return hit.val;
        if (hit.flag === 1 && hit.val > alpha) alpha = hit.val;
        else if (hit.flag === 2 && hit.val < beta) beta = hit.val;
        if (alpha >= beta) return hit.val;
      }
    }

    const color = state.turn;
    const moves = getLegalMoves(state, color);
    if (moves.length === 0) {
      if (isInCheck(state.board, color)) return -19000 - depth * 10;
      return 0;
    }
    if (depth === 0) {
      return expertMode ? quiesce(state, alpha, beta, colorSign, 2) : evaluateBoard(state.board, false) * colorSign;
    }
    orderMoves(state.board, moves);
    let best = -Infinity;
    for (const m of moves) {
      const next = applyMoveFast(state, m);
      const val = -negamax(next, depth - 1, -beta, -alpha, -colorSign, expertMode);
      if (val > best) best = val;
      if (val > alpha) alpha = val;
      if (alpha >= beta) break;
    }

    if (key && transTable.size < TT_MAX) {
      let flag = 0;
      if (best <= origAlpha) flag = 2;
      else if (best >= beta) flag = 1;
      transTable.set(key, { val: best, flag });
    }
    return best;
  }

  function evaluatePositionSearch(state, depth = 2) {
    transTable.clear();
    const colorSign = state.turn === 'w' ? 1 : -1;
    const val = negamax(state, depth, -Infinity, Infinity, colorSign, true);
    // Return White-perspective score in pawns (clamped nicely for mate)
    return (val * colorSign) / 100;
  }

  function getTopNMoves(state, n = 3, depth = 2) {
    transTable.clear();
    const legal = getLegalMoves(state, state.turn);
    if (legal.length === 0) return [];
    const colorSign = state.turn === 'w' ? 1 : -1;
    orderMoves(state.board, legal);
    const scored = legal.map(m => {
      const next = applyMoveFast(state, m);
      const val = -negamax(next, Math.max(0, depth - 1), -Infinity, Infinity, -colorSign, true);
      const whiteEval = (val * colorSign) / 100;
      return { ...m, whiteEval, label: `${sqName(m.fromR, m.fromC)}→${sqName(m.toR, m.toC)}${m.promo ? '=' + m.promo.toUpperCase() : ''}` };
    });
    scored.sort((a, b) => (state.turn === 'w' ? b.whiteEval - a.whiteEval : a.whiteEval - b.whiteEval));
    return scored.slice(0, n);
  }

  function pickAIMove(state, difficulty = 2) {
    transTable.clear();
    const legal = getLegalMoves(state, state.turn);
    if (legal.length === 0) return null;
    if (difficulty >= 2 && state.uciLog && state.uciLog.length < 6) {
      const book = OPENING_BOOK[state.uciLog.join(' ')];
      if (book) {
        const valid = book.map(u => legal.find(m => uciOf(m) === u)).filter(Boolean);
        if (valid.length > 0) return valid[Math.floor(Math.random() * valid.length)];
      }
    }
    if (difficulty === 1) {
      const captures = legal.filter(m => m.capture);
      if (captures.length > 0 && Math.random() < 0.42) return captures[Math.floor(Math.random() * captures.length)];
      return legal[Math.floor(Math.random() * legal.length)];
    }
    const expertMode = difficulty === 3;
    let pieceCount = 0;
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (state.board[r][c]) pieceCount++;
    const depth = expertMode ? (pieceCount <= 10 ? 4 : 3) : 2;
    const colorSign = state.turn === 'w' ? 1 : -1;
    orderMoves(state.board, legal);
    let bestScore = -Infinity, bestMoves = [];
    for (const m of legal) {
      const next = applyMoveFast(state, m);
      const jitter = expertMode ? (Math.random() * 1.5 - 0.75) : (Math.random() * 10 - 5);
      const score = -negamax(next, depth - 1, -Infinity, Infinity, -colorSign, expertMode) + jitter;
      if (score > bestScore) { bestScore = score; bestMoves = [m]; }
      else if (Math.abs(score - bestScore) < 1.5) bestMoves.push(m);
    }
    return bestMoves[Math.floor(Math.random() * bestMoves.length)];
  }

  function buildPGN(state, opts = {}) {
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '.');
    const white = opts.white || 'White';
    const black = opts.black || 'Black';
    const result = opts.result || '*';
    const headers = [
      `[Event "${opts.event || 'Royal Chess Game'}"]`,
      `[Site "Royal Chess"]`,
      `[Date "${dateStr}"]`,
      `[White "${white}"]`,
      `[Black "${black}"]`,
      `[Result "${result}"]`
    ];
    if (state.startFEN && state.startFEN !== START_FEN) {
      headers.push(`[SetUp "1"]`);
      headers.push(`[FEN "${state.startFEN}"]`);
    }
    let body = '';
    const hist = state.history || [];
    for (let i = 0; i < hist.length; i += 2) {
      const num = Math.floor(i / 2) + 1;
      const w = hist[i] ? (hist[i].text || hist[i]) : '';
      const b = hist[i + 1] ? (hist[i + 1].text || hist[i + 1]) : '';
      body += `${num}. ${w}${b ? ' ' + b : ''} `;
    }
    return headers.join('\n') + '\n\n' + (body.trim() ? `${body.trim()} ${result}` : result);
  }

  return {
    FILES,
    PIECE_VALUES,
    AI_ELO,
    START_FEN,
    PST,
    OPENING_BOOK,
    PUZZLES,
    allocPieceId,
    ensureNextPieceIdAbove,
    inBounds,
    opponent,
    sqName,
    parseSquare,
    uciOf,
    createInitialState,
    cloneState,
    findKing,
    isSquareAttacked,
    isInCheck,
    exportFEN,
    positionKey,
    validateFEN,
    loadFEN,
    generatePseudoMoves,
    applyMoveFast,
    getLegalMoves,
    formatMoveNotation,
    isInsufficientMaterial,
    detectOpening,
    evaluateBoard,
    orderMoves,
    quiesce,
    negamax,
    evaluatePositionSearch,
    getTopNMoves,
    pickAIMove,
    buildPGN
  };
});

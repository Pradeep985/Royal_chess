import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Core = require('../web_deploy/chess-core.js');

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    console.error(`  FAIL  ${name}`);
    console.error(`        ${err.message}`);
    process.exitCode = 1;
  }
}

function findMoveByUci(state, uci) {
  return Core.getLegalMoves(state, state.turn).find(m => Core.uciOf(m) === uci);
}

function applyFull(state, move) {
  const next = Core.cloneState(state);
  const moved = next.board[move.fromR][move.fromC];
  let captured = next.board[move.toR][move.toC];
  next.board[move.fromR][move.fromC] = null;
  if (move.isEP) {
    captured = next.board[move.fromR][move.toC];
    next.board[move.fromR][move.toC] = null;
  }
  if (move.isCastle) {
    const row = move.fromR;
    if (move.isCastle === 'K') { next.board[row][5] = next.board[row][7]; next.board[row][7] = null; }
    else { next.board[row][3] = next.board[row][0]; next.board[row][0] = null; }
  }
  next.board[move.toR][move.toC] = move.promo ? { id: moved.id, color: moved.color, type: move.promo } : moved;
  if (moved.type === 'k') {
    if (moved.color === 'w') { next.castling.wK = false; next.castling.wQ = false; }
    else { next.castling.bK = false; next.castling.bQ = false; }
  }
  if (move.fromR === 7 && move.fromC === 0) next.castling.wQ = false;
  if (move.fromR === 7 && move.fromC === 7) next.castling.wK = false;
  if (move.fromR === 0 && move.fromC === 0) next.castling.bQ = false;
  if (move.fromR === 0 && move.fromC === 7) next.castling.bK = false;
  if (move.toR === 7 && move.toC === 0) next.castling.wQ = false;
  if (move.toR === 7 && move.toC === 7) next.castling.wK = false;
  if (move.toR === 0 && move.toC === 0) next.castling.bQ = false;
  if (move.toR === 0 && move.toC === 7) next.castling.bK = false;
  next.ep = move.isDoublePawn ? { r: (move.fromR + move.toR) >> 1, c: move.fromC } : null;
  next.halfmove = (moved.type === 'p' || captured) ? 0 : next.halfmove + 1;
  if (moved.color === 'b') next.fullmove++;
  next.turn = Core.opponent(moved.color);
  const oppLegal = Core.getLegalMoves(next, next.turn);
  const inChk = Core.isInCheck(next.board, next.turn);
  const isMate = oppLegal.length === 0 && inChk;
  const san = Core.formatMoveNotation(state, move, moved, captured, inChk, isMate);
  next.history.push({ color: moved.color, text: san });
  next.uciLog.push(Core.uciOf(move));
  const pk = Core.positionKey(next);
  next.repCounts[pk] = (next.repCounts[pk] || 0) + 1;
  return { state: next, inChk, isMate, oppLegal };
}

console.log('Running Royal Chess Core tests...');

test('Initial position generates 20 legal moves', () => {
  const s = Core.createInitialState();
  assert.equal(Core.getLegalMoves(s).length, 20);
  assert.equal(Core.exportFEN(s), Core.START_FEN);
});

test('loadFEN preserves castling, en passant, halfmove, and fullmove', () => {
  const fen = 'r1bq1rk1/pp2ppbp/2np1np1/8/3NP3/2N1BP2/PPPQ2PP/R3KB1R w KQ - 3 9';
  const s = Core.loadFEN(fen, true);
  assert.equal(s.turn, 'w');
  assert.deepEqual(s.castling, { wK: true, wQ: true, bK: false, bQ: false });
  assert.equal(s.halfmove, 3);
  assert.equal(s.fullmove, 9);
  assert.equal(Core.exportFEN(s), fen);

  const epFen = 'rnbqkbnr/pppp1ppp/8/4pP2/8/8/PPPPP1PP/RNBQKBNR w KQkq e6 0 2';
  const epState = Core.loadFEN(epFen, true);
  assert.deepEqual(epState.ep, { r: 2, c: 4 });
  const epMove = findMoveByUci(epState, 'f5e6');
  assert.ok(epMove && epMove.isEP, 'En passant move f5e6 must be legal');
});

test('Sicilian Dragon preset allows queenside castling', () => {
  const dragon = 'r1bq1rk1/pp2ppbp/2np1np1/8/3NP3/2N1BP2/PPPQ2PP/R3KB1R w KQ - 0 9';
  const s = Core.loadFEN(dragon, true);
  const castleQ = findMoveByUci(s, 'e1c1');
  assert.ok(castleQ && castleQ.isCastle === 'Q', 'O-O-O must be legal in Sicilian Dragon preset');
});

test('validateFEN rejects invalid FEN strings', () => {
  assert.equal(Core.validateFEN('').ok, false);
  assert.equal(Core.validateFEN('8/8/8/8/8/8/8 w - - 0 1').ok, false);
  assert.equal(Core.validateFEN('8/8/8/8/8/8/8/9 w - - 0 1').ok, false);
  assert.equal(Core.validateFEN('8/8/8/8/8/8/8/8 w - - 0 1').ok, false); // missing kings
  assert.equal(Core.validateFEN('4k3/8/8/8/8/8/P7/4K3 w - - 0 1').ok, true);
  assert.equal(Core.validateFEN('4k3/8/8/8/8/8/8/P3K3 w - - 0 1').ok, false); // white pawn on rank 1
  assert.equal(Core.validateFEN('4k3/8/8/8/8/8/8/p3K3 w - - 0 1').ok, false); // black pawn on rank 1
  assert.equal(Core.validateFEN('4k3/8/8/8/8/8/8/4R1K1 w - - 0 1').ok, false); // opponent in check
});

test('SAN disambiguation works for knights and rooks', () => {
  const kn = Core.loadFEN('4k3/8/8/8/8/2N1N3/8/4K3 w - - 0 1', true);
  const m1 = findMoveByUci(kn, 'c3d5');
  assert.equal(Core.formatMoveNotation(kn, m1, kn.board[m1.fromR][m1.fromC], null, false, false), 'Ncd5');
  const m2 = findMoveByUci(kn, 'e3d5');
  assert.equal(Core.formatMoveNotation(kn, m2, kn.board[m2.fromR][m2.fromC], null, false, false), 'Ned5');

  const rk = Core.loadFEN('4k3/8/8/8/R7/8/8/R3K3 w - - 0 1', true);
  const r1 = findMoveByUci(rk, 'a4a3');
  assert.equal(Core.formatMoveNotation(rk, r1, rk.board[r1.fromR][r1.fromC], null, false, false), 'R4a3');
  const r2 = findMoveByUci(rk, 'a1a3');
  assert.equal(Core.formatMoveNotation(rk, r2, rk.board[r2.fromR][r2.fromC], null, false, false), 'R1a3');
});

test('uciOf includes promotion piece letter', () => {
  const s = Core.loadFEN('7k/4P1pp/8/8/8/8/6PP/6K1 w - - 0 1', true);
  const promoQ = findMoveByUci(s, 'e7e8q');
  const promoR = findMoveByUci(s, 'e7e8r');
  assert.ok(promoQ && promoR);
  assert.equal(Core.uciOf(promoQ), 'e7e8q');
  assert.equal(Core.uciOf(promoR), 'e7e8r');
});

test('Insufficient material detection works', () => {
  assert.equal(Core.isInsufficientMaterial(Core.loadFEN('4k3/8/8/8/8/8/8/4K3 w - - 0 1', true).board), true);
  assert.equal(Core.isInsufficientMaterial(Core.loadFEN('4k3/8/8/8/8/8/8/4KB2 w - - 0 1', true).board), true);
  assert.equal(Core.isInsufficientMaterial(Core.loadFEN('4k3/8/8/8/8/8/8/4KN2 w - - 0 1', true).board), true);
  assert.equal(Core.isInsufficientMaterial(Core.loadFEN('4k3/8/8/8/8/8/8/4KR2 w - - 0 1', true).board), false);
});

test('Opening detector identifies common openings', () => {
  assert.equal(Core.detectOpening(['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4']), 'Italian Game');
  assert.equal(Core.detectOpening(['e2e4', 'c7c5']), 'Sicilian Defense');
  assert.equal(Core.detectOpening(['d2d4', 'd7d5', 'c2c4']), 'Queen\'s Gambit');
});

test('PGN builder includes Result header and trailing token', () => {
  let s = Core.createInitialState();
  s = applyFull(s, findMoveByUci(s, 'f2f3')).state;
  s = applyFull(s, findMoveByUci(s, 'e7e5')).state;
  s = applyFull(s, findMoveByUci(s, 'g2g4')).state;
  s = applyFull(s, findMoveByUci(s, 'd8h4')).state;
  const pgn = Core.buildPGN(s, { white: 'P1', black: 'P2', result: '0-1' });
  assert.match(pgn, /\[Result "0-1"\]/);
  assert.match(pgn, /1\. f3 e5 2\. g4 Qh4# 0-1$/);
});

test('All 20 puzzles are valid FENs and end in checkmate', () => {
  Core.PUZZLES.forEach((pz, idx) => {
    let s = Core.loadFEN(pz.fen, true);
    assert.ok(s, `Puzzle ${idx + 1} (${pz.title}) invalid FEN`);
    assert.ok(pz.moves.length >= 1 && pz.moves.length % 2 === 1, `Puzzle ${idx + 1} odd move count`);
    let lastRes = null;
    for (let step = 0; step < pz.moves.length; step++) {
      const uci = pz.moves[step];
      const mv = findMoveByUci(s, uci);
      assert.ok(mv, `Puzzle ${idx + 1} (${pz.title}) step ${step} move ${uci} is illegal!`);
      lastRes = applyFull(s, mv);
      s = lastRes.state;
    }
    assert.equal(lastRes.isMate, true, `Puzzle ${idx + 1} (${pz.title}) does not end in checkmate!`);
  });
});

test('AI picks legal moves across all 3 difficulties', () => {
  const s = Core.createInitialState();
  for (const diff of [1, 2, 3]) {
    const mv = Core.pickAIMove(s, diff);
    assert.ok(mv, `AI diff ${diff} returned null`);
    const legal = Core.getLegalMoves(s);
    assert.ok(legal.some(l => Core.uciOf(l) === Core.uciOf(mv)), `AI diff ${diff} returned illegal move`);
  }
});

test('getTopNMoves returns sorted candidate moves', () => {
  const s = Core.createInitialState();
  const top = Core.getTopNMoves(s, 3, 2);
  assert.equal(top.length, 3);
  assert.ok(top[0].whiteEval >= top[1].whiteEval);
  assert.ok(top[1].whiteEval >= top[2].whiteEval);
});

console.log(`\nCompleted: ${passed} tests passed.`);

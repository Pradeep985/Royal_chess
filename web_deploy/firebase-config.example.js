// Rename this file to firebase-config.js and paste your project keys
// from https://console.firebase.google.com/ (Build -> Realtime Database).
window.ROYAL_CHESS_FIREBASE = {
  apiKey: 'YOUR_API_KEY',
  authDomain: 'YOUR_PROJECT_ID.firebaseapp.com',
  databaseURL: 'https://YOUR_PROJECT_ID-default-rtdb.firebaseio.com',
  projectId: 'YOUR_PROJECT_ID',
  appId: 'YOUR_APP_ID'
};

/**
 * Recommended Firebase Realtime Database security rules (require anonymous auth):
 * {
 *   "rules": {
 *     "rooms": {
 *       "$roomCode": {
 *         ".read": "auth != null",
 *         ".write": "auth != null && (!data.exists() || data.child('players/w').val() === auth.uid || data.child('players/b').val() === auth.uid || !data.child('players/b').exists())",
 *         "moves": {
 *           "$idx": {
 *             ".validate": "newData.hasChildren(['fromR','fromC','toR','toC','by','ts'])"
 *           }
 *         }
 *       }
 *     }
 *   }
 * }
 *
 * Load Firebase compat SDKs in index.html before using:
 *   https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js
 *   https://www.gstatic.com/firebasejs/10.14.1/firebase-auth-compat.js
 *   https://www.gstatic.com/firebasejs/10.14.1/firebase-database-compat.js
 */
window.RoyalChessOnline = {
  db: null,
  auth: null,
  uid: null,
  roomRef: null,
  roomCode: null,
  myColor: null,
  moveCount: 0,
  _listeners: [],

  async init() {
    const cfg = window.ROYAL_CHESS_FIREBASE;
    if (!window.firebase || !cfg || !cfg.databaseURL || cfg.databaseURL.includes('YOUR_PROJECT_ID')) {
      return false;
    }
    if (!firebase.apps.length) firebase.initializeApp(cfg);
    this.auth = firebase.auth ? firebase.auth() : null;
    if (this.auth && !this.auth.currentUser) {
      const cred = await this.auth.signInAnonymously();
      this.uid = cred.user.uid;
    } else if (this.auth && this.auth.currentUser) {
      this.uid = this.auth.currentUser.uid;
    } else {
      this.uid = 'guest_' + Math.random().toString(36).slice(2, 10);
    }
    this.db = firebase.database();
    return true;
  },

  cleanCode(code) {
    return String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  },

  async createRoom(code, onRemoteMove, onStatus) {
    if (!this.db && !(await this.init())) return null;
    const clean = this.cleanCode(code);
    if (clean.length < 4) return null;
    this.leaveRoom();
    this.roomCode = clean;
    this.myColor = 'w';
    this.moveCount = 0;
    this.roomRef = this.db.ref(`rooms/${clean}`);
    await this.roomRef.set({
      createdAt: firebase.database.ServerValue.TIMESTAMP,
      turn: 'w',
      players: { w: this.uid, b: null },
      moves: {}
    });
    this.roomRef.onDisconnect().remove();
    this._subscribe(onRemoteMove, onStatus);
    return { code: clean, color: 'w' };
  },

  async joinRoom(code, onRemoteMove, onStatus) {
    if (!this.db && !(await this.init())) return null;
    const clean = this.cleanCode(code);
    if (clean.length < 4) return null;
    this.leaveRoom();
    this.roomCode = clean;
    this.roomRef = this.db.ref(`rooms/${clean}`);
    const snap = await this.roomRef.once('value');
    const data = snap.val();
    if (!data) throw new Error('Room not found.');

    if (data.players?.w === this.uid) this.myColor = 'w';
    else if (data.players?.b === this.uid) this.myColor = 'b';
    else if (!data.players?.b) {
      await this.roomRef.child('players/b').set(this.uid);
      this.myColor = 'b';
    } else {
      throw new Error('Room is full.');
    }

    const existingMoves = data.moves ? Object.values(data.moves) : [];
    this.moveCount = existingMoves.length;
    this._subscribe(onRemoteMove, onStatus);
    return { code: clean, color: this.myColor, history: existingMoves };
  },

  _subscribe(onRemoteMove, onStatus) {
    const movesRef = this.roomRef.child('moves');
    const onMove = (snap) => {
      const m = snap.val();
      if (!m) return;
      if (m.by === this.uid) return;
      if (typeof onRemoteMove === 'function') onRemoteMove(m);
    };
    movesRef.on('child_added', onMove);
    this._listeners.push([movesRef, 'child_added', onMove]);

    const playersRef = this.roomRef.child('players');
    const onPlayers = (snap) => {
      const p = snap.val() || {};
      if (typeof onStatus === 'function') {
        onStatus({ ready: !!(p.w && p.b), players: p, myColor: this.myColor });
      }
    };
    playersRef.on('value', onPlayers);
    this._listeners.push([playersRef, 'value', onPlayers]);
  },

  async sendMove(moveObj) {
    if (!this.roomRef || !this.myColor) return false;
    const turnSnap = await this.roomRef.child('turn').once('value');
    if (turnSnap.val() !== this.myColor) return false;
    const idx = this.moveCount++;
    const nextTurn = this.myColor === 'w' ? 'b' : 'w';
    await this.roomRef.update({
      [`moves/${idx}`]: {
        fromR: moveObj.fromR,
        fromC: moveObj.fromC,
        toR: moveObj.toR,
        toC: moveObj.toC,
        promo: moveObj.promo || null,
        by: this.uid,
        ts: Date.now()
      },
      turn: nextTurn
    });
    return true;
  },

  leaveRoom() {
    for (const [ref, evt, fn] of this._listeners) {
      try { ref.off(evt, fn); } catch (e) {}
    }
    this._listeners = [];
    this.roomRef = null;
    this.roomCode = null;
    this.myColor = null;
    this.moveCount = 0;
  }
};

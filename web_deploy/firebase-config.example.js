// Rename this file to firebase-config.js and paste your project keys
// from https://console.firebase.google.com/ (Build -> Realtime Database).
window.ROYAL_CHESS_FIREBASE = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  databaseURL: "https://YOUR_PROJECT_ID-default-rtdb.firebaseio.com",
  projectId: "YOUR_PROJECT_ID",
  appId: "YOUR_APP_ID"
};

/**
 * Drop-in Firebase Realtime Database room sync helper.
 * Load Firebase compat SDKs in index.html before using:
 *   https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js
 *   https://www.gstatic.com/firebasejs/10.14.1/firebase-database-compat.js
 */
window.RoyalChessOnline = {
  db: null,
  roomRef: null,
  init() {
    if (!window.firebase || !window.ROYAL_CHESS_FIREBASE?.databaseURL) return false;
    if (!firebase.apps.length) firebase.initializeApp(window.ROYAL_CHESS_FIREBASE);
    this.db = firebase.database();
    return true;
  },
  joinRoom(code, onRemoteMove) {
    if (!this.db && !this.init()) return null;
    const clean = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    this.roomRef = this.db.ref(`rooms/${clean}`);
    this.roomRef.child('lastMove').on('value', (snap) => {
      const data = snap.val();
      if (data && typeof onRemoteMove === 'function') onRemoteMove(data);
    });
    return clean;
  },
  sendMove(moveObj) {
    if (!this.roomRef) return;
    this.roomRef.child('lastMove').set({
      fromR: moveObj.fromR,
      fromC: moveObj.fromC,
      toR: moveObj.toR,
      toC: moveObj.toC,
      promo: moveObj.promo || null,
      ts: Date.now()
    });
  },
  leaveRoom() {
    if (this.roomRef) {
      this.roomRef.child('lastMove').off();
      this.roomRef = null;
    }
  }
};

(function () {
  const SNAPSHOT_COLLECTION = "postSondaApp";
  const SNAPSHOT_ID = "main";

  async function getDb() {
    const firebaseState = await window.PostSondaFirebaseReady;
    return firebaseState.db;
  }

  window.PostSondaCloud = {
    ready: window.PostSondaFirebaseReady,
    async loadSnapshot() {
      const db = await getDb();
      const doc = await db.collection(SNAPSHOT_COLLECTION).doc(SNAPSHOT_ID).get();
      return doc.exists ? doc.data() : null;
    },
    async saveSnapshot(snapshot) {
      const db = await getDb();
      await db.collection(SNAPSHOT_COLLECTION).doc(SNAPSHOT_ID).set({
        models: snapshot.models || [],
        reports: snapshot.reports || [],
        updatedAt: window.firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
    }
  };
})();

(function () {
  const firebaseConfig = {
    apiKey: "AIzaSyDdaoqrVCfSMb5V6CMERW2mQUjA0uc-YWw",
    authDomain: "post-sonda.firebaseapp.com",
    projectId: "post-sonda",
    storageBucket: "post-sonda.firebasestorage.app",
    messagingSenderId: "1026096852273",
    appId: "1:1026096852273:web:df71697eeee9fad936d410"
  };

  if (!window.firebase) {
    window.PostSondaFirebaseReady = Promise.reject(new Error("Firebase SDK não carregado."));
    return;
  }

  const app = window.firebase.apps?.length ? window.firebase.app() : window.firebase.initializeApp(firebaseConfig);
  const auth = window.firebase.auth();
  const db = window.firebase.firestore(app);

  window.PostSondaFirebase = { app, auth, db };
  window.PostSondaFirebaseReady = auth.signInAnonymously()
    .then(() => ({ app, auth, db }))
    .catch((error) => {
      console.warn("Firebase Auth indisponível. Operando localmente.", error);
      throw error;
    });
})();

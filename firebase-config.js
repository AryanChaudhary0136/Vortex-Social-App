import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

// Firebase web configuration. Secure user data with the Firestore rules supplied with this project.
const firebaseConfig = {
  apiKey: "AIzaSyAfw6VaaP73YChZxWlntAt6veYKlAQq8UU",
  authDomain: "vortex-social-app.firebaseapp.com",
  projectId: "vortex-social-app",
  messagingSenderId: "351418981630",
  appId: "1:351418981630:web:4d087b39b56561ea5419af"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

export { app, auth, db };

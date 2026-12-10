VORTEX — FIREBASE SPARK PLAN EDITION

This version does not use Firebase Storage. Photo upload controls and upload code have been removed so the app does not require a Storage bucket or Blaze billing.

FILES TO UPLOAD TO GITHUB
- index.html
- style.css
- app.js
- firebase-config.js
- firestore.rules

SETUP
1. Replace the matching files in your GitHub repository with these files.
2. Firebase Console > Authentication > Sign-in method: enable Email/Password.
3. Firebase Console > Firestore Database > Rules: paste the included firestore.rules and click Publish.
4. Do NOT enable Firebase Storage and do NOT upgrade to Blaze for this version.
5. Deploy the updated project on Vercel.

FEATURES
- Email/password signup and login, password reset, logout.
- Profile display name and bio editing (no profile photo upload).
- Text-only feed posts and likes.
- Text-only stories with a 24-hour expiry timestamp.
- Exact username lookup and incoming/outgoing friend requests.
- Dark/light theme.

KNOWN LIMITATIONS
- Chats are demonstration-only local previews; real-time messaging is not connected.
- Friend lookup is exact username only.
- Expired story documents are hidden by the app but are not automatically deleted from Firestore.
- Firestore may request a composite index for the Stories query; use the Firebase-provided link if prompted.
- Firestore permissions errors are separate from Storage. Make sure the included Firestore rules are published to the correct Firebase project.
- Review Firestore rules before a public production launch.

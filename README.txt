VORTEX UPDATED FILES

Files:
- index.html
- style.css
- app.js
- firebase-config.js
- firestore.rules
- storage.rules

INSTALL:
1. Replace the matching files in your GitHub project with these complete files.
2. firebase-config.js already contains the Firebase project config you supplied.
3. Firebase Console > Authentication > Sign-in method: enable Email/Password.
4. Firebase Console > Firestore Database > Rules: paste firestore.rules and Publish.
5. Firebase Console > Storage: enable Storage, open Rules, paste storage.rules and Publish.
6. Deploy the website again on Vercel.

FUNCTIONALITY:
- Firebase email/password signup, login, password reset and logout.
- Profile display name, bio and profile photo saving.
- Feed text posts and likes.
- Stories with optional image upload and a 24-hour expiry timestamp.
- Exact username lookup and incoming/outgoing friend requests.
- Theme preference stored in localStorage.
- All five navigation tabs open functional sections.

IMPORTANT LIMITATIONS:
- Chat page currently uses local demonstration conversations, not Firestore real-time messaging.
- Friend lookup is exact username only.
- Stories are filtered to the last 24 hours in the app. Firestore does not automatically delete expired story documents.
- Feed currently supports text posts and likes; comments and post image uploads are not included yet.
- Firestore may ask you to create a composite index for the Stories query. If Firebase shows a link, open it and create the suggested index.
- The rules are a starting point for this feature set. Review them before a public production launch.

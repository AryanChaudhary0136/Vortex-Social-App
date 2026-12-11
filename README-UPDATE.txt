VORTEX - FULL SCREEN CHAT UPDATE
Firebase plan: Spark (free). No Storage/photo upload required.

FILES INCLUDED
- app.js: full-screen conversations, live typing indicator, sent/delivered/seen receipts
- index.html: loads chat.css and retains existing app layout
- chat.css: full-screen conversation layout and theme-aware message styles
- firestore.rules: permissions for typing metadata and message delivery/read receipts

INSTALL
1. Replace app.js, index.html and chat.css in your GitHub repository with these complete files.
2. Firebase Console > Firestore Database > Rules: replace the complete rules with firestore.rules and press Publish.
3. Do not replace style.css or firebase-config.js; this update uses the existing files.
4. Wait for Vercel deployment, then refresh the app on both accounts.

TEST WITH TWO ACCOUNTS
1. Account A opens an accepted friend's conversation and sends a message.
2. Account B opens the same conversation: A should see double grey ticks for delivered and double blue ticks for seen.
3. While B types, A should see "[name] is typing...". It disappears after typing stops.
4. Open the conversation on both light and dark themes and check text contrast.

NOTES
- Message delivery/read state is updated when the recipient's app opens the conversation and receives the message snapshot. This implementation does not add push notifications.
- Live Firebase behavior depends on publishing the included Firestore rules and deploying the files. Syntax check was run on app.js; no live Firebase test was possible here.

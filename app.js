import { app, auth, db } from "./firebase-config.js";

import { getMessaging, getToken, isSupported, onMessage } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-messaging.js";

import {
  createUserWithEmailAndPassword, signInWithEmailAndPassword,
  onAuthStateChanged, sendPasswordResetEmail, setPersistence,
  browserLocalPersistence, browserSessionPersistence, signOut,
  updateProfile
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
  doc, getDoc, setDoc, updateDoc, runTransaction, serverTimestamp,
  collection, addDoc, getDocs, query, orderBy, limit, where,
  onSnapshot, deleteDoc, arrayUnion, arrayRemove
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const $ = (selector, parent = document) => parent.querySelector(selector);
const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];

const authScreen = $("#authScreen");
const appContainer = $("#appContainer");
const pageView = $("#pageView");
const pageSubtitle = $("#pageSubtitle");
const authMessage = $("#authMessage");

let currentUser = null;
let currentProfile = null;
let activePage = "chats";
let unsubscribeFeed = null;
let unsubscribeStories = null;
let unsubscribeRequests = null;
let unsubscribeChats = null;
let unsubscribeMessages = null;
let unsubscribeChatMeta = null;
let unsubscribeNotifications = null;
let messagingInstance = null;
let foregroundMessageListener = null;

// Replace this with the Web Push public key from Firebase Console.
const FIREBASE_VAPID_KEY = "BFwYaY-xavpvEk97uqrviGYqPk1LYz5bqPZx8W8lcLYz73czQRBgXo_tyFPN1huFXpBYh0sblsfHnZCHEpPkYy0";
let typingTimer = null;
let activeOtherUid = null;
let activeChatId = null;
let activeChatData = null;

const demoChats = [
  { name: "Alex Morgan", avatar: "A", color: "blue", preview: "Hey! How are you?", time: "10:42" },
  { name: "Sophia Wilson", avatar: "S", color: "purple", preview: "Let's meet tomorrow!", time: "09:30" },
  { name: "Design Team", avatar: "D", color: "orange", preview: "David: New design is ready.", time: "Yesterday" },
  { name: "James Cooper", avatar: "J", color: "green", preview: "Thanks for your help!", time: "Yesterday" }
];

function safeText(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));
}

function setNotice(message, isError = false) {
  authMessage.textContent = message;
  authMessage.classList.toggle("error", isError);
}

function friendlyError(error) {
  const messages = {
    "auth/email-already-in-use": "This email is already registered.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/weak-password": "Password must contain at least 6 characters.",
    "auth/invalid-credential": "Incorrect email or password.",
    "auth/user-not-found": "No account found with this email.",
    "auth/wrong-password": "Incorrect password.",
    "auth/too-many-requests": "Too many attempts. Try again later.",
    "auth/network-request-failed": "Network problem. Check your internet.",
    "auth/operation-not-allowed": "Enable Email/Password sign-in in Firebase Authentication."
  };
  return messages[error.code] || error.message || "Something went wrong.";
}

/* Theme */
function applyTheme(theme) {
  document.body.classList.toggle("light-theme", theme === "light");
  try { localStorage.setItem("vortex-theme", theme); } catch {}
  $$("[data-theme-toggle]").forEach(button => {
    const symbol = theme === "light" ? "☾" : "☀";
    const span = $(".theme-symbol", button);
    if (span) span.textContent = symbol;
    else button.textContent = symbol;
  });
  $$(".theme-label").forEach(label => {
    label.textContent = theme === "light" ? "Dark mode" : "Light mode";
  });
}
let savedTheme = "dark";
try { savedTheme = localStorage.getItem("vortex-theme") || "dark"; } catch {}
applyTheme(savedTheme);

document.addEventListener("click", event => {
  const toggle = event.target.closest("[data-theme-toggle]");
  if (!toggle) return;
  applyTheme(document.body.classList.contains("light-theme") ? "dark" : "light");
});

/* Auth form switching */
$("#showSignup").addEventListener("click", () => {
  $("#loginForm").hidden = true;
  $("#signupForm").hidden = false;
  setNotice("");
});
$("#showLogin").addEventListener("click", () => {
  $("#signupForm").hidden = true;
  $("#loginForm").hidden = false;
  setNotice("");
});

$("#signupForm").addEventListener("submit", async event => {
  event.preventDefault();
  const username = $("#signupUsername").value.trim();
  const email = $("#signupEmail").value.trim();
  const password = $("#signupPassword").value;
  const confirm = $("#confirmPassword").value;
  const button = $('button[type="submit"]', event.currentTarget);

  if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
    setNotice("Username must be 3–20 characters. Use letters, numbers or underscores.", true);
    return;
  }
  if (password.length < 6) { setNotice("Password must contain at least 6 characters.", true); return; }
  if (password !== confirm) { setNotice("Passwords do not match.", true); return; }

  button.disabled = true;
  button.textContent = "Creating account...";
  let createdUser = null;

  try {
    await setPersistence(auth, browserLocalPersistence);
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    createdUser = credential.user;
    await updateProfile(createdUser, { displayName: username });

    const usernameId = username.toLowerCase();
    await runTransaction(db, async transaction => {
      const usernameRef = doc(db, "usernames", usernameId);
      const userRef = doc(db, "users", createdUser.uid);
      const usernameSnapshot = await transaction.get(usernameRef);
      if (usernameSnapshot.exists()) throw new Error("USERNAME_TAKEN");
      transaction.set(usernameRef, { uid: createdUser.uid, username, usernameLower: usernameId });
      transaction.set(userRef, {
        uid: createdUser.uid, username, usernameLower: usernameId,
        displayName: username, email, bio: "",
        createdAt: serverTimestamp(), updatedAt: serverTimestamp()
      });
    });
    setNotice("Account created successfully!");
  } catch (error) {
    console.error("Signup error:", error);
    if (createdUser) {
      try { await createdUser.delete(); } catch (cleanupError) {
        console.error("Account cleanup failed:", cleanupError);
        await signOut(auth);
      }
    }
    setNotice(error.message === "USERNAME_TAKEN" ? "Username already taken. Choose another." : friendlyError(error), true);
  } finally {
    button.disabled = false;
    button.textContent = "Create Account";
  }
});

$("#loginForm").addEventListener("submit", async event => {
  event.preventDefault();
  const button = $('button[type="submit"]', event.currentTarget);
  button.disabled = true;
  button.textContent = "Logging in...";
  try {
    const remember = $("#rememberMe").checked;
    await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
    await signInWithEmailAndPassword(auth, $("#loginEmail").value.trim(), $("#loginPassword").value);
  } catch (error) {
    setNotice(friendlyError(error), true);
  } finally {
    button.disabled = false;
    button.textContent = "Login to Vortex";
  }
});

$("#forgotPassword").addEventListener("click", async () => {
  const email = $("#loginEmail").value.trim();
  if (!email) { setNotice("Enter your email address first.", true); return; }
  try {
    await sendPasswordResetEmail(auth, email);
    setNotice("Password reset email requested. Check your inbox.");
  } catch (error) { setNotice(friendlyError(error), true); }
});

$("#logoutButton").addEventListener("click", async () => {
  try { await signOut(auth); } catch (error) { alert(friendlyError(error)); }
});

/* Main navigation */
function setActiveNavigation(page) {
  $$("[data-page]").forEach(button => button.classList.toggle("active", button.dataset.page === page));
}

function cleanupListeners() {
  if (unsubscribeFeed) unsubscribeFeed();
  if (unsubscribeStories) unsubscribeStories();
  if (unsubscribeRequests) unsubscribeRequests();
  if (unsubscribeChats) unsubscribeChats();
  if (unsubscribeMessages) unsubscribeMessages();
  if (unsubscribeChatMeta) unsubscribeChatMeta();
  if (typingTimer) clearTimeout(typingTimer);
  document.body.classList.remove("vortex-chat-open");
  unsubscribeFeed = unsubscribeStories = unsubscribeRequests = unsubscribeChats = unsubscribeMessages = unsubscribeChatMeta = null;
  activeOtherUid = null;
  activeChatId = null;
  activeChatData = null;
}


function navigate(page) {
  if (!currentUser) return;

  activePage = page;
  setActiveNavigation(page);
  cleanupListeners();

  const titles = {
    chats: "Your conversations",
    feed: "Discover what's happening",
    stories: "Moments from your friends",
    friends: "Find your people",
    profile: "Your personal space",
    settings: "Manage your account",
    notifications: "Your notifications"
  };

  pageSubtitle.textContent = titles[page] || "Your Vortex";

  const renderers = {
    chats: renderChats,
    feed: renderFeed,
    stories: renderStories,
    friends: renderFriends,
    profile: renderProfile,
    settings: renderSettings,
    notifications: renderNotificationsPage
  };

  (renderers[page] || renderChats)();
}


document.addEventListener("click", event => {
  const nav = event.target.closest("[data-page]");
  if (nav) navigate(nav.dataset.page);
});

/* Chats - real-time Firestore messaging */
function chatDocumentId(otherUid) {
  return [currentUser.uid, otherUid].sort().join("__");
}

function renderChats() {
  pageView.innerHTML = `
    <div class="section-heading"><div><h1>Messages</h1><p class="muted">Your conversations</p></div><button class="round-button" id="newChatButton" title="Find a friend">＋</button></div>
    <div class="search-wrap"><span>⌕</span><input id="chatSearch" type="search" placeholder="Search conversations..."></div>
    <div class="chat-layout" id="chatLayout">
      <div class="conversation-list" id="conversationList"><p class="muted">Loading conversations...</p></div>
      <section class="conversation-box" id="conversationBox"><div class="empty-state"><div class="empty-icon">◈</div><h2>Your messages</h2><p class="muted">Choose a friend or start a new conversation.</p><button class="primary-button compact" id="startChatButton">Find friends</button></div></section>
    </div>`;
  const list = $("#conversationList");
  const search = $("#chatSearch");
  $("#newChatButton").addEventListener("click", () => navigate("friends"));
  $("#startChatButton").addEventListener("click", () => navigate("friends"));
  search.addEventListener("input", () => filterConversationRows());

  function filterConversationRows() {
    const term = search.value.trim().toLowerCase();
    $$("[data-chat-id]", list).forEach(row => {
      row.hidden = !row.dataset.chatName.toLowerCase().includes(term);
    });
  }

  unsubscribeChats = onSnapshot(query(collection(db, "chats"), where("members", "array-contains", currentUser.uid)), snapshot => {
    if (!$("#conversationList")) return;
    const chats = snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
    chats.sort((a, b) => (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0));
    list.innerHTML = chats.length ? chats.map(chat => {
      const otherUid = (chat.members || []).find(uid => uid !== currentUser.uid);
      const otherName = chat.memberNames?.[otherUid] || "Vortex friend";
      const preview = chat.lastMessage || "Start a conversation";
      return `<button class="conversation-row ${chat.id === activeChatId ? "selected" : ""}" data-chat-id="${safeText(chat.id)}" data-chat-name="${safeText(otherName)}"><span class="avatar blue">${safeText(otherName.charAt(0).toUpperCase())}</span><span class="conversation-copy"><strong>${safeText(otherName)}</strong><small>${safeText(preview)}</small></span></button>`;
    }).join("") : `<div class="empty-state"><p class="muted">No conversations yet. Add a friend and tap Message to start chatting.</p><button class="primary-button compact" id="findFriendsFromEmpty">Find friends</button></div>`;
    $("#findFriendsFromEmpty")?.addEventListener("click", () => navigate("friends"));
    filterConversationRows();
  }, error => {
    list.innerHTML = `<p class="error-text">Could not load chats: ${safeText(error.message)}</p>`;
  });

  list.addEventListener("click", event => {
    const row = event.target.closest("[data-chat-id]");
    if (!row) return;
    openConversation(row.dataset.chatId);
  });
}

function openConversation(chatId) {
  activeChatId = chatId;
  activeOtherUid = chatId.split("__").find(uid => uid !== currentUser.uid) || null;
  if (unsubscribeMessages) unsubscribeMessages();
  if (unsubscribeChatMeta) unsubscribeChatMeta();
  if (typingTimer) clearTimeout(typingTimer);

  const existingOverlay = $("#chatFullscreen");
  if (existingOverlay) existingOverlay.remove();
  document.body.classList.add("vortex-chat-open");
  pageView.insertAdjacentHTML("beforeend", `
    <section class="chat-fullscreen" id="chatFullscreen" aria-label="Conversation">
      <header class="chat-screen-header">
        <button class="chat-back-button" id="backToChats" type="button" aria-label="Back to conversations">←</button>
        <div class="chat-screen-person"><span class="avatar blue" id="chatPersonAvatar">V</span><div><strong id="chatPersonName">Conversation</strong><small id="chatTypingStatus">Vortex chat</small></div></div>
        <span class="chat-screen-spacer"></span>
      </header>
      <div class="message-list fullscreen-message-list" id="messageList"><p class="muted">Loading messages...</p></div>
      <form id="messageForm" class="message-composer fullscreen-composer">
        <input id="messageInput" maxlength="2000" placeholder="Write a message..." autocomplete="off" required aria-label="Write a message">
        <button class="primary-button compact" type="submit">Send</button>
      </form>
    </section>`);

  const chatRef = doc(db, "chats", chatId);
  const messagesRef = collection(db, "chats", chatId, "messages");
  const messageList = $("#messageList");
  const messageInput = $("#messageInput");

  $("#backToChats").addEventListener("click", () => {
    if (unsubscribeMessages) unsubscribeMessages();
    if (unsubscribeChatMeta) unsubscribeChatMeta();
    if (typingTimer) clearTimeout(typingTimer);
    unsubscribeMessages = unsubscribeChatMeta = null;
    activeChatId = null;
    activeOtherUid = null;
    document.body.classList.remove("vortex-chat-open");
    renderChats();
  });

  // Chat metadata listener: participant name + live typing state.
  unsubscribeChatMeta = onSnapshot(chatRef, snap => {
    if (!snap.exists()) return;
    const chat = snap.data();
    const otherUid = (chat.members || []).find(uid => uid !== currentUser.uid);
    activeOtherUid = otherUid || null;
    const otherName = chat.memberNames?.[otherUid] || "Vortex friend";
    const nameEl = $("#chatPersonName");
    const avatarEl = $("#chatPersonAvatar");
    const typingEl = $("#chatTypingStatus");
    if (nameEl) nameEl.textContent = otherName;
    if (avatarEl) avatarEl.textContent = otherName.charAt(0).toUpperCase();
    if (typingEl) {
      const isTyping = !!(otherUid && chat.typing?.[otherUid]);
      typingEl.textContent = isTyping ? `${otherName} is typing…` : "Vortex conversation";
      typingEl.classList.toggle("is-typing", isTyping);
    }
  }, error => {
    const status = $("#chatTypingStatus");
    if (status) status.textContent = "Conversation status unavailable";
    console.warn("Chat status listener:", error);
  });

  // Incoming messages are marked delivered and read while this conversation is open.
  unsubscribeMessages = onSnapshot(query(messagesRef, orderBy("createdAt", "asc"), limit(200)), snapshot => {
    if (!$("#messageList")) return;
    const incomingToMark = [];
    messageList.innerHTML = snapshot.empty ? `<p class="muted empty-note">Say hello and start the conversation.</p>` : snapshot.docs.map(item => {
      const message = item.data();
      const mine = message.senderUid === currentUser.uid;
      const time = message.createdAt?.toDate ? message.createdAt.toDate().toLocaleTimeString([], {hour:"2-digit", minute:"2-digit"}) : "";
      const deliveredTo = Array.isArray(message.deliveredTo) ? message.deliveredTo : [];
      const readBy = Array.isArray(message.readBy) ? message.readBy : [];
      let receipt = "";
      if (mine && activeOtherUid) {
        if (readBy.includes(activeOtherUid)) receipt = `<span class="message-ticks seen" aria-label="Seen">✓✓</span>`;
        else if (deliveredTo.includes(activeOtherUid)) receipt = `<span class="message-ticks delivered" aria-label="Delivered">✓✓</span>`;
        else receipt = `<span class="message-ticks sent" aria-label="Sent">✓</span>`;
      }
      if (!mine && !deliveredTo.includes(currentUser.uid)) incomingToMark.push({ id: item.id, delivered: true });
      if (!mine && !readBy.includes(currentUser.uid)) incomingToMark.push({ id: item.id, read: true });
      return `<article class="message-bubble ${mine ? "mine" : "theirs"}"><p>${safeText(message.text || "")}</p><small>${mine ? "You" : safeText(message.senderName || "Friend")} · ${safeText(time)} ${receipt}</small></article>`;
    }).join("");
    messageList.scrollTop = messageList.scrollHeight;

    // Status updates are idempotent; the next snapshot won't repeat them.
    const statusUpdates = new Map();
    incomingToMark.forEach(entry => {
      const prior = statusUpdates.get(entry.id) || {};
      statusUpdates.set(entry.id, { delivered: prior.delivered || entry.delivered, read: prior.read || entry.read });
    });
    statusUpdates.forEach(async (status, id) => {
      const changes = {};
      if (status.delivered) changes.deliveredTo = arrayUnion(currentUser.uid);
      if (status.read) changes.readBy = arrayUnion(currentUser.uid);
      try { await updateDoc(doc(db, "chats", chatId, "messages", id), changes); }
      catch (error) { console.warn("Could not update message receipt:", error); }
    });
  }, error => {
    if (messageList) messageList.innerHTML = `<p class="error-text">Could not load messages: ${safeText(error.message)}</p>`;
  });

  let typingStateSent = false;
  async function setTyping(isTyping) {
    if (!activeChatId || typingStateSent === isTyping) return;
    typingStateSent = isTyping;
    try { await updateDoc(chatRef, { [`typing.${currentUser.uid}`]: isTyping }); }
    catch (error) { typingStateSent = !isTyping; console.warn("Typing status update failed:", error); }
  }

  messageInput.addEventListener("input", () => {
    setTyping(messageInput.value.trim().length > 0);
    if (typingTimer) clearTimeout(typingTimer);
    typingTimer = setTimeout(() => setTyping(false), 1800);
  });
  messageInput.addEventListener("blur", () => setTyping(false));

  $("#messageForm").addEventListener("submit", async event => {
    event.preventDefault();
    const text = messageInput.value.trim();
    const button = $('button[type="submit"]', event.currentTarget);
    if (!text) return;
    button.disabled = true;
    try {
      const chatSnap = await getDoc(chatRef);
      if (!chatSnap.exists() || !(chatSnap.data().members || []).includes(currentUser.uid)) throw new Error("This conversation is not available to your account.");
      const chat = chatSnap.data();
      const otherUid = chat.members.find(uid => uid !== currentUser.uid);
      await addDoc(messagesRef, {
        text,
        senderUid: currentUser.uid,
        senderName: currentProfile.displayName || currentProfile.username || "Vortex user",
        deliveredTo: [],
        readBy: [],
        createdAt: serverTimestamp()
      });
      await updateDoc(chatRef, {
        lastMessage: text.slice(0, 120),
        lastSenderUid: currentUser.uid,
        updatedAt: serverTimestamp(),
        [`typing.${currentUser.uid}`]: false
      });
      if (otherUid) await addDoc(collection(db, "notifications"), {
        uid: otherUid, actorUid: currentUser.uid,
        actorName: currentProfile.displayName || currentProfile.username || "A friend",
        type: "message", chatId, text: "sent you a message", read: false,
        createdAt: serverTimestamp()
      });
      messageInput.value = "";
      typingStateSent = false;
      if (typingTimer) clearTimeout(typingTimer);
      messageInput.focus();
    } catch (error) { alert(`Message failed: ${error.message}`); }
    finally { button.disabled = false; }
  });
}

async function startChatWithFriend(friendUid, friendName) {
  if (!currentUser || friendUid === currentUser.uid) return;
  const members = [currentUser.uid, friendUid].sort();
  const names = {
    [currentUser.uid]: currentProfile.displayName || currentProfile.username || "Vortex user",
    [friendUid]: friendName || "Vortex friend"
  };
  try {
    // Confirm the relationship in both directions.
    const requestA = await getDocs(query(collection(db, "friendRequests"), where("fromUid", "==", currentUser.uid)));
    const requestB = await getDocs(query(collection(db, "friendRequests"), where("toUid", "==", currentUser.uid)));
    const isFriend =
      requestA.docs.some(item => item.data().toUid === friendUid && item.data().status === "accepted") ||
      requestB.docs.some(item => item.data().fromUid === friendUid && item.data().status === "accepted");
    if (!isFriend) throw new Error("You can message only an accepted friend.");

    // Query only chats that include the signed-in user. This avoids getDoc()
    // on a not-yet-created chat document, which can be rejected by Firestore rules.
    const myChats = await getDocs(query(
      collection(db, "chats"),
      where("members", "array-contains", currentUser.uid)
    ));
    const existingChat = myChats.docs.find(item =>
      Array.isArray(item.data().members) && item.data().members.includes(friendUid)
    );

    let chatId;
    if (existingChat) {
      chatId = existingChat.id;
    } else {
      chatId = chatDocumentId(friendUid);
      await setDoc(doc(db, "chats", chatId), {
        members,
        memberNames: names,
        lastMessage: "",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }

    activeChatId = chatId;
    navigate("chats");
    openConversation(chatId);
  } catch (error) {
    console.error("Could not open chat:", error);
    alert(`Could not open chat: ${error.message}`);
  }
}

/* Profile */
function renderProfile() {
  const p = currentProfile || {};
  const displayName = p.displayName || p.username || currentUser.displayName || "Vortex user";
  const permission = "Notification" in window ? Notification.permission : "unsupported";
  const notificationText = permission === "granted"
    ? "Browser notification permission is allowed. Finish setup if this device has not registered yet."
    : permission === "denied"
      ? "Notifications are blocked. Allow them from your browser's site settings."
      : permission === "unsupported"
        ? "This browser does not support web notifications."
        : "Allow Vortex to show browser notifications on this device.";

  pageView.innerHTML = `
    <div class="section-heading"><div><h1>My Profile</h1><p class="muted">Manage how people see you on Vortex.</p></div></div>
    <div class="profile-card">
      <div class="profile-cover"></div>
      <div class="profile-main">
        <div class="profile-avatar"><span>${safeText(displayName.charAt(0).toUpperCase())}</span></div>
        <h2>${safeText(displayName)}</h2><p class="muted">@${safeText(p.username || "")}</p>
        <p class="profile-bio">${safeText(p.bio || "Add a short bio to introduce yourself.")}</p>
      </div>
    </div>
    <form id="profileForm" class="panel form-panel">
      <h2>Edit profile</h2>
      <label for="displayNameInput">Display name</label><input id="displayNameInput" maxlength="40" value="${safeText(displayName)}" required>
      <label for="bioInput">Bio</label><textarea id="bioInput" maxlength="160" rows="3" placeholder="Tell people something about yourself...">${safeText(p.bio || "")}</textarea>
      <label>Email address</label><input value="${safeText(currentUser.email || "")}" disabled>
      <label>Username (unique)</label><input value="@${safeText(p.username || "")}" disabled>
      <button class="primary-button" type="submit">Save profile changes</button>
      <p id="profileStatus" class="inline-status" aria-live="polite"></p>
    </form>

 <section class="panel notification-settings-card">
  <div class="notification-settings-heading">
    <div>
      <h2>Browser notifications</h2>
      <p id="notificationPermissionStatus" class="muted" aria-live="polite">${safeText(notificationText)}</p>
    </div>
    <span class="notification-status-icon" id="notificationStatusIcon">
      ${permission === "granted" ? "✓" : permission === "denied" ? "!" : "○"}
    </span>
  </div>
  <button class="secondary-button notification-enable-button" id="enableNotificationsButton" type="button" ${permission === "unsupported" || permission === "denied" ? "disabled" : ""}>
    ${permission === "granted" ? "Finish Setup" : permission === "denied" ? "Blocked in Browser" : "Enable Notifications"}
  </button>
</section>

    <section class="panel form-panel">
      <h2>Account</h2>
      <p class="muted">${safeText(currentUser.email || "")}</p>
      <button class="danger-button" id="profileLogoutButton" type="button">Log out</button>
    </section>`;

  $("#profileForm").addEventListener("submit", saveProfile);
  $("#profileLogoutButton").addEventListener("click", logoutUser);
  $("#enableNotificationsButton").addEventListener("click", enableNotifications);
}

async function saveProfile(event) {
  event.preventDefault();
  const status = $("#profileStatus");
  const button = $('button[type="submit"]', event.currentTarget);
  const displayName = $("#displayNameInput").value.trim();
  const bio = $("#bioInput").value.trim();
  if (!displayName) { status.textContent = "Display name is required."; return; }
  button.disabled = true;
  status.textContent = "Saving...";
  try {
    await updateProfile(currentUser, { displayName });
    await updateDoc(doc(db, "users", currentUser.uid), {
      displayName, bio, updatedAt: serverTimestamp()
    });
    currentProfile = { ...currentProfile, displayName, bio };
    status.textContent = "Profile updated successfully!";
    renderProfile();
  } catch (error) {
    console.error(error);
    status.textContent = `Could not save profile: ${error.message}`;
  } finally { button.disabled = false; }
}

async function logoutUser() {
  if (!confirm("Are you sure you want to log out of Vortex?")) return;
  try {
    await signOut(auth);
  } catch (error) {
    alert(`Logout failed: ${friendlyError(error)}`);
  }
}


async function enableNotifications() {
  const status = $("#notificationPermissionStatus");
  const button = $("#enableNotificationsButton");
  const icon = $("#notificationStatusIcon");

  if (!("Notification" in window) || !("serviceWorker" in navigator)) {
    if (status) status.textContent = "This browser does not support web push notifications.";
    return;
  }

  if (Notification.permission === "denied") {
    if (status) status.textContent = "Notifications are blocked. Allow them from your browser site settings.";
    if (icon) icon.textContent = "!";
    return;
  }

  if (button) button.disabled = true;
  if (status) status.textContent = "Setting up notifications...";

  let setupComplete = false;

  try {
    const permission = await Notification.requestPermission();

    if (permission !== "granted") {
      throw new Error("Notification permission was not granted.");
    }

    if (!(await isSupported())) {
      throw new Error("Firebase Messaging is not supported in this browser.");
    }

    const registration = await navigator.serviceWorker.register("./firebase-messaging-sw.js");

    messagingInstance = getMessaging(app);

    const token = await getToken(messagingInstance, {
      vapidKey: FIREBASE_VAPID_KEY,
      serviceWorkerRegistration: registration
    });

    if (!token) {
      throw new Error("Firebase did not return a device token. Check HTTPS and Firebase Web Push settings.");
    }

    await updateDoc(doc(db, "users", currentUser.uid), {
      pushTokens: arrayUnion(token),
      pushNotificationsEnabled: true,
      pushTokenUpdatedAt: serverTimestamp()
    });

    await setupForegroundNotifications();

    setupComplete = true;

    if (status) {
      status.textContent = "Notifications are enabled and this device is registered with Vortex.";
      status.classList.add("notification-success");
    }

    if (icon) {
      icon.textContent = "✓";
      icon.classList.add("success");
    }

    if (button) {
      button.textContent = "Notifications Enabled";
    }

  } catch (error) {
    console.error("Notification setup failed:", error);

    if (status) {
      status.textContent = `Setup failed: ${error.message}`;
      status.classList.remove("notification-success");
    }

    if (icon) {
      icon.textContent = "!";
      icon.classList.remove("success");
    }

  } finally {
    if (button) button.disabled = setupComplete;
  }
}


async function setupForegroundNotifications() {
  try {
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    if (!(await isSupported()) || foregroundMessageListener) return;
    messagingInstance = messagingInstance || getMessaging(app);
    foregroundMessageListener = onMessage(messagingInstance, payload => {
      const title = payload.notification?.title || "Vortex";
      const body = payload.notification?.body || "You have a new update.";
      try {
        new Notification(title, { body, icon: "./favicon.ico" });
      } catch (error) {
        console.warn("Could not display foreground notification:", error);
      }
    });
  } catch (error) {
    console.warn("Foreground notification setup skipped:", error);
  }
}

/* Feed */
function renderFeed() {
  pageView.innerHTML = `
    <div class="section-heading"><div><h1>Feed</h1><p class="muted">Share something with your community.</p></div></div>
    <form id="postForm" class="panel composer">
      <textarea id="postText" rows="3" maxlength="1000" placeholder="What's on your mind?" required></textarea>
      <div class="composer-bottom"><small class="muted">Posts are visible to signed-in Vortex users.</small><button class="primary-button compact" type="submit">Publish post</button></div>
    </form>
    <div id="feedList" class="feed-list"><p class="muted">Loading posts...</p></div>`;
  $("#postForm").addEventListener("submit", async event => {
    event.preventDefault();
    const text = $("#postText").value.trim();
    if (!text) return;
    const button = $('button[type="submit"]', event.currentTarget);
    button.disabled = true;
    try {
      await addDoc(collection(db, "posts"), {
        uid: currentUser.uid,
        username: currentProfile.displayName || currentProfile.username || "Vortex user",
        text, likes: [], createdAt: serverTimestamp()
      });
      $("#postText").value = "";
    } catch (error) { alert(`Post failed: ${error.message}`); }
    finally { button.disabled = false; }
  });
  unsubscribeFeed = onSnapshot(query(collection(db, "posts"), orderBy("createdAt", "desc"), limit(50)), snapshot => {
    const feed = $("#feedList");
    if (!feed) return;
    if (snapshot.empty) { feed.innerHTML = `<div class="panel empty-state"><h2>No posts yet</h2><p class="muted">Be the first to share something.</p></div>`; return; }
    feed.innerHTML = snapshot.docs.map(item => {
      const post = item.data();
      const liked = (post.likes || []).includes(currentUser.uid);
      const date = post.createdAt?.toDate ? post.createdAt.toDate().toLocaleString() : "Just now";
      return `<article class="panel post-card"><div class="post-author"><span class="avatar blue">${safeText((post.username || "V").charAt(0).toUpperCase())}</span><div><strong>${safeText(post.username || "Vortex user")}</strong><small class="muted">${safeText(date)}</small></div></div><p class="post-text">${safeText(post.text)}</p><div class="post-actions"><button class="chip ${liked ? "active" : ""}" data-like-post="${item.id}">♥ ${post.likes?.length || 0} Likes</button><span class="muted">Post</span></div></article>`;
    }).join("");
    feed.querySelectorAll("[data-like-post]").forEach(button => button.addEventListener("click", async () => {
      const postRef = doc(db, "posts", button.dataset.likePost);
      try {
        const snap = await getDoc(postRef);
        if (!snap.exists()) return;
        const likes = snap.data().likes || [];
        await updateDoc(postRef, { likes: likes.includes(currentUser.uid) ? arrayRemove(currentUser.uid) : arrayUnion(currentUser.uid) });
      } catch (error) { alert(`Like failed: ${error.message}`); }
    }));
  }, error => {
    const feed = $("#feedList");
    if (feed) feed.innerHTML = `<p class="error-text">Could not load posts: ${safeText(error.message)}. Check Firestore rules.</p>`;
  });
}

/* Stories */
function renderStories() {
  pageView.innerHTML = `
    <div class="section-heading"><div><h1>Stories</h1><p class="muted">Share a moment. Stories expire after 24 hours.</p></div></div>
    <form id="storyForm" class="panel form-panel">
      <h2>Add a story</h2><label for="storyText">Your story</label><textarea id="storyText" rows="2" maxlength="180" placeholder="Write a short update..."></textarea>
      <button class="primary-button" type="submit">Share story</button>
      <p id="storyStatus" class="inline-status"></p>
    </form>
    <div class="section-heading small-heading"><h2>Recent stories</h2></div>
    <div id="storyList" class="story-grid"><p class="muted">Loading stories...</p></div>`;
  $("#storyForm").addEventListener("submit", async event => {
    event.preventDefault();
    const caption = $("#storyText").value.trim();
    const status = $("#storyStatus");
    const button = $('button[type="submit"]', event.currentTarget);
    if (!caption) { status.textContent = "Write something before sharing your story."; return; }
    button.disabled = true; status.textContent = "Sharing...";
    try {
      await addDoc(collection(db, "stories"), {
        uid: currentUser.uid,
        username: currentProfile.displayName || currentProfile.username || "Vortex user",
        caption, createdAt: serverTimestamp(),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000)
      });
      $("#storyText").value = "";
      status.textContent = "Story shared!";
    } catch (error) { status.textContent = `Could not share story: ${error.message}`; }
    finally { button.disabled = false; }
  });
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
  unsubscribeStories = onSnapshot(query(collection(db, "stories"), where("createdAt", ">", cutoff), orderBy("createdAt", "desc"), limit(50)), snapshot => {
    const list = $("#storyList");
    if (!list) return;
    const valid = snapshot.docs.filter(item => !item.data().expiresAt?.toDate || item.data().expiresAt.toDate() > new Date());
    list.innerHTML = valid.length ? valid.map(item => {
      const story = item.data();
      return `<article class="story-card"><div class="story-placeholder">✦</div><div class="story-copy"><strong>${safeText(story.username || "Vortex user")}</strong><p>${safeText(story.caption || "")}</p></div></article>`;
    }).join("") : `<div class="panel empty-state"><h2>No recent stories</h2><p class="muted">Stories shared by users will appear here.</p></div>`;
  }, error => { const list = $("#storyList"); if (list) list.innerHTML = `<p class="error-text">Could not load stories: ${safeText(error.message)}</p>`; });
}

/* Friends: exact username lookup + friend requests */
function renderFriends() {
  pageView.innerHTML = `
    <div class="section-heading"><div><h1>Friends</h1><p class="muted">Find people and connect with them.</p></div></div>
    <form id="friendSearchForm" class="search-wrap"><span>⌕</span><input id="friendUsername" placeholder="Search exact username (without @)" autocomplete="off" required><button class="primary-button compact" type="submit">Search</button></form>
    <div id="friendSearchResult" class="panel result-panel"><p class="muted">Search by someone's exact username.</p></div>
    <div class="section-heading small-heading"><h2>Your friends</h2></div>
    <div id="acceptedFriends" class="panel result-panel"><p class="muted">Loading friends...</p></div>
    <div class="section-heading small-heading"><h2>Incoming requests</h2></div>
    <div id="incomingRequests" class="panel result-panel"><p class="muted">Loading requests...</p></div>
    <div class="section-heading small-heading"><h2>Sent requests</h2></div>
    <div id="sentRequests" class="panel result-panel"><p class="muted">Loading requests...</p></div>`;
  $("#friendSearchForm").addEventListener("submit", async event => {
    event.preventDefault();
    const username = $("#friendUsername").value.trim().replace(/^@/, "").toLowerCase();
    const result = $("#friendSearchResult");
    result.innerHTML = `<p class="muted">Searching...</p>`;
    try {
      const usernameSnap = await getDoc(doc(db, "usernames", username));
      if (!usernameSnap.exists()) { result.innerHTML = `<p class="muted">No user found with that username.</p>`; return; }
      const uid = usernameSnap.data().uid;
      if (uid === currentUser.uid) { result.innerHTML = `<p class="muted">That's your own account.</p>`; return; }
      const userSnap = await getDoc(doc(db, "users", uid));
      if (!userSnap.exists()) { result.innerHTML = `<p class="muted">User profile unavailable.</p>`; return; }
      const person = userSnap.data();
      result.innerHTML = `<div class="person-row"><span class="avatar purple">${safeText((person.displayName || person.username || "U").charAt(0).toUpperCase())}</span><div class="person-copy"><strong>${safeText(person.displayName || person.username)}</strong><small class="muted">@${safeText(person.username)}</small></div><button class="primary-button compact" id="sendFriendRequest">Add friend</button></div>`;
      $("#sendFriendRequest").addEventListener("click", async buttonEvent => {
        const button = buttonEvent.currentTarget;
        button.disabled = true;
        try {
          const existing = await getDocs(query(collection(db, "friendRequests"), where("fromUid", "==", currentUser.uid)));
          if (existing.docs.some(item => item.data().toUid === uid && item.data().status === "pending")) { button.textContent = "Request sent"; return; }
          await addDoc(collection(db, "friendRequests"), {
            fromUid: currentUser.uid, fromUsername: currentProfile.username,
            toUid: uid, toUsername: person.username, status: "pending",
            createdAt: serverTimestamp()
          });
          await addDoc(collection(db, "notifications"), { uid, actorUid: currentUser.uid, actorName: currentProfile.displayName || currentProfile.username || "A Vortex user", type: "friend_request", text: "sent you a friend request", read: false, createdAt: serverTimestamp() });
          button.textContent = "Request sent";
        } catch (error) { button.disabled = false; alert(`Request failed: ${error.message}`); }
      });
    } catch (error) { result.innerHTML = `<p class="error-text">${safeText(error.message)}</p>`; }
  });
  loadFriendRequests();
}

function loadFriendRequests() {
  const incoming = $("#incomingRequests");
  const sent = $("#sentRequests");
  const accepted = $("#acceptedFriends");
  const acceptedFrom = getDocs(query(collection(db, "friendRequests"), where("fromUid", "==", currentUser.uid)));
  const acceptedTo = getDocs(query(collection(db, "friendRequests"), where("toUid", "==", currentUser.uid)));
  Promise.all([acceptedFrom, acceptedTo]).then(async ([a, b]) => {
    const friendUids = new Set();
    a.docs.filter(item => item.data().status === "accepted").forEach(item => friendUids.add(item.data().toUid));
    b.docs.filter(item => item.data().status === "accepted").forEach(item => friendUids.add(item.data().fromUid));
    const friends = await Promise.all([...friendUids].map(async uid => {
      const snap = await getDoc(doc(db, "users", uid));
      return snap.exists() ? { uid, ...snap.data() } : null;
    }));
    const valid = friends.filter(Boolean);
    if (accepted) accepted.innerHTML = valid.length ? valid.map(person => `<div class="person-row"><span class="avatar purple">${safeText((person.displayName || person.username || "U").charAt(0).toUpperCase())}</span><div class="person-copy"><strong>${safeText(person.displayName || person.username)}</strong><small class="muted">@${safeText(person.username || "")}</small></div><button class="primary-button compact" data-message-friend="${safeText(person.uid)}" data-friend-name="${safeText(person.displayName || person.username || "Friend")}">Message</button></div>`).join("") : `<p class="muted">No accepted friends yet. Search for someone above.</p>`;
    $$('[data-message-friend]', accepted || document).forEach(button => button.addEventListener("click", () => startChatWithFriend(button.dataset.messageFriend, button.dataset.friendName)));
  }).catch(error => { if (accepted) accepted.innerHTML = `<p class="error-text">${safeText(error.message)}</p>`; });
  unsubscribeRequests = onSnapshot(query(collection(db, "friendRequests"), where("toUid", "==", currentUser.uid)), snapshot => {
    if (!incoming) return;
    const pendingRequests = snapshot.docs.filter(item => item.data().status === "pending");
    incoming.innerHTML = pendingRequests.length === 0 ? `<p class="muted">No incoming requests.</p>` : pendingRequests.map(item => {
      const request = item.data();
      return `<div class="person-row"><div class="person-copy"><strong>@${safeText(request.fromUsername)}</strong><small class="muted">Wants to connect</small></div><div class="inline-actions"><button class="primary-button compact" data-accept="${item.id}">Accept</button><button class="secondary-button compact" data-reject="${item.id}">Decline</button></div></div>`;
    }).join("");
    $$("[data-accept]", incoming).forEach(button => button.addEventListener("click", () => respondToRequest(button.dataset.accept, "accepted")));
    $$("[data-reject]", incoming).forEach(button => button.addEventListener("click", () => respondToRequest(button.dataset.reject, "rejected")));
  }, error => { if (incoming) incoming.innerHTML = `<p class="error-text">${safeText(error.message)}</p>`; });
  getDocs(query(collection(db, "friendRequests"), where("fromUid", "==", currentUser.uid))).then(snapshot => {
    const pending = snapshot.docs.filter(item => item.data().status === "pending");
    if (sent) sent.innerHTML = pending.length === 0 ? `<p class="muted">No sent requests.</p>` : pending.map(item => `<p class="request-line">Request sent to <strong>@${safeText(item.data().toUsername)}</strong></p>`).join("");
  }).catch(error => { if (sent) sent.innerHTML = `<p class="error-text">${safeText(error.message)}</p>`; });
}

async function respondToRequest(id, status) {
  try {
    const requestRef = doc(db, "friendRequests", id);
    const snap = await getDoc(requestRef);
    if (!snap.exists()) throw new Error("Friend request no longer exists.");
    const request = snap.data();
    await updateDoc(requestRef, { status, respondedAt: serverTimestamp() });
    if (status === "accepted") await addDoc(collection(db, "notifications"), { uid: request.fromUid, actorUid: currentUser.uid, actorName: currentProfile.displayName || currentProfile.username || "A Vortex user", type: "friend_accepted", text: "accepted your friend request", read: false, createdAt: serverTimestamp() });
  } catch (error) { alert(`Could not update request: ${error.message}`); }
}

/* Settings */
function renderSettings() {
  pageView.innerHTML = `
    <div class="section-heading"><div><h1>Settings</h1><p class="muted">Application preferences and account controls.</p></div></div>
    <div class="panel settings-list">
      <div class="setting-row"><div><strong>Appearance</strong><p class="muted">Switch between dark and light mode.</p></div><button class="secondary-button" id="settingsTheme">Toggle theme</button></div>
      <div class="setting-row"><div><strong>Account</strong><p class="muted">${safeText(currentUser.email || "")}</p></div><button class="secondary-button" id="settingsProfile">Edit profile</button></div>
      <div class="setting-row"><div><strong>Sign out</strong><p class="muted">Sign out of this Vortex account on this device.</p></div><button class="danger-button" id="settingsLogout">Log out</button></div>
    </div>`;
  $("#settingsTheme").addEventListener("click", () => applyTheme(document.body.classList.contains("light-theme") ? "dark" : "light"));
  $("#settingsProfile").addEventListener("click", () => navigate("profile"));
  $("#settingsLogout").addEventListener("click", () => signOut(auth));
}

/* In-app notifications */

let notificationCache = [];

function renderNotificationButton(count) {
  const button = $("#notificationButton");
  const badge = $("#notificationCount");

  if (!button || !badge) return;

  badge.textContent = count > 99 ? "99+" : String(count);
  badge.hidden = count === 0;

  button.setAttribute(
    "aria-label",
    count ? `${count} unread notifications` : "Notifications"
  );
}

function renderNotificationsPage() {
  pageView.innerHTML = `
    <div class="section-heading">
      <div>
        <h1>Notifications</h1>
        <p class="muted">Your recent activity and updates.</p>
      </div>
      <button class="secondary-button" id="markAllRead">
        Mark all as read
      </button>
    </div>

    <div class="notification-page-list" id="notificationPageList">
      ${
        notificationCache.length
          ? notificationCache.map(item => `
            <button
              class="notification-page-item ${item.read ? "read" : "unread"}"
              data-notification-id="${safeText(item.id)}"
              type="button"
            >
              <span class="notification-avatar">
                ${safeText((item.actorName || "V").charAt(0).toUpperCase())}
              </span>
              <span class="notification-page-copy">
                <strong>${safeText(item.actorName || "Vortex")}</strong>
                <span>${safeText(item.text || "New activity")}</span>
                <small>
                  ${item.createdAt?.toDate
                    ? safeText(item.createdAt.toDate().toLocaleString())
                    : "Just now"}
                </small>
              </span>
              ${item.read ? "" : '<span class="notification-dot"></span>'}
            </button>
          `).join("")
          : '<p class="muted notification-empty">You are all caught up.</p>'
      }
    </div>
  `;

  $("#markAllRead")?.addEventListener("click", async () => {
    const unread = notificationCache.filter(item => !item.read);

    for (const item of unread) {
      try {
        await updateDoc(doc(db, "notifications", item.id), {
          read: true,
          readAt: serverTimestamp()
        });
      } catch (error) {
        console.warn("Could not mark notification read:", error);
      }
    }
  });

  $("#notificationPageList")?.addEventListener("click", async event => {
    const item = event.target.closest("[data-notification-id]");
    if (!item) return;

    const notification = notificationCache.find(
      n => n.id === item.dataset.notificationId
    );

    if (!notification) return;

    if (!notification.read) {
      try {
        await updateDoc(doc(db, "notifications", notification.id), {
          read: true,
          readAt: serverTimestamp()
        });
      } catch (error) {
        console.warn("Could not mark notification read:", error);
      }
    }

    if (notification.chatId) {
      navigate("chats");
      setTimeout(() => openConversation(notification.chatId), 100);
    } else if (
      (notification.type || "").toLowerCase().includes("friend")
    ) {
      navigate("friends");
    }
  });
}

function startNotifications() {
  if (unsubscribeNotifications) unsubscribeNotifications();

  const button = $("#notificationButton");

  if (button) {
    button.onclick = () => navigate("notifications");
  }

  unsubscribeNotifications = onSnapshot(
    query(
      collection(db, "notifications"),
      where("uid", "==", currentUser.uid)
    ),
    snapshot => {
      notificationCache = snapshot.docs.map(item => ({
        id: item.id,
        ...item.data()
      }));

      notificationCache.sort(
        (a, b) =>
          (b.createdAt?.toMillis?.() || 0) -
          (a.createdAt?.toMillis?.() || 0)
      );

      const unreadCount = notificationCache.filter(
        item => !item.read
      ).length;

      renderNotificationButton(unreadCount);

      if (activePage === "notifications") {
        renderNotificationsPage();
      }
    },
    error => console.error("Notification listener failed:", error)
  );
}


/* Authenticated startup */
async function showApp(user) {
  currentUser = user;
  const userRef = doc(db, "users", user.uid);
  let snap = await getDoc(userRef);
  if (!snap.exists()) {
    const username = user.displayName || (user.email || "user").split("@")[0];
    const usernameLower = username.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 20) || `user${user.uid.slice(0, 6)}`;
    await setDoc(userRef, {
      uid: user.uid, username: usernameLower, usernameLower,
      displayName: username, email: user.email || "", bio: "",
      createdAt: serverTimestamp(), updatedAt: serverTimestamp()
    });
    snap = await getDoc(userRef);
  }
  currentProfile = snap.data();
  authScreen.hidden = true;
  appContainer.hidden = false;
  startNotifications();
  setupForegroundNotifications();
  navigate(activePage);
}

onAuthStateChanged(auth, async user => {
  if (!user) {
    cleanupListeners();
    if (unsubscribeNotifications) unsubscribeNotifications();
    unsubscribeNotifications = null;
    currentUser = null;
    currentProfile = null;
    appContainer.hidden = true;
    authScreen.hidden = false;
    return;
  }
  try { await showApp(user); }
  catch (error) {
    console.error("Could not load Vortex profile:", error);
    setNotice(`Could not load your profile: ${error.message}`, true);
    authScreen.hidden = false;
    appContainer.hidden = true;
  }
});

console.log("Vortex initialized.");
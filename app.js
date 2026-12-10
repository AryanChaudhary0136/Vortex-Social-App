import { auth, db, storage } from "./firebase-config.js";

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

import {
  ref as storageRef, uploadBytes, getDownloadURL
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-storage.js";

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
let selectedChat = "Alex Morgan";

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
        displayName: username, email, bio: "", photoURL: "",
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
  unsubscribeFeed = unsubscribeStories = unsubscribeRequests = null;
}

function navigate(page) {
  if (!currentUser) return;
  activePage = page;
  setActiveNavigation(page);
  cleanupListeners();
  const titles = {
    chats: "Your conversations", feed: "Discover what's happening",
    stories: "Moments from your friends", friends: "Find your people",
    profile: "Your personal space", settings: "Manage your account"
  };
  pageSubtitle.textContent = titles[page] || "Your Vortex";
  const renderers = { chats: renderChats, feed: renderFeed, stories: renderStories,
    friends: renderFriends, profile: renderProfile, settings: renderSettings };
  (renderers[page] || renderChats)();
}

document.addEventListener("click", event => {
  const nav = event.target.closest("[data-page]");
  if (nav) navigate(nav.dataset.page);
});

/* Chats - local demonstration for now */
function renderChats() {
  pageView.innerHTML = `
    <div class="section-heading"><div><h1>Messages</h1><p class="muted">Your conversations</p></div><button class="round-button" id="newChatButton" title="New chat">＋</button></div>
    <div class="search-wrap"><span>⌕</span><input id="chatSearch" type="search" placeholder="Search conversations..."></div>
    <div class="filter-row"><button class="chip active" data-chat-filter="All">All</button><button class="chip" data-chat-filter="Unread">Unread</button><button class="chip" data-chat-filter="Groups">Groups</button></div>
    <div class="chat-layout"><div class="conversation-list" id="conversationList"></div><section class="conversation-box" id="conversationBox"><div class="empty-state"><div class="empty-icon">◈</div><h2>${safeText(selectedChat)}</h2><p class="muted">This is a local chat preview. Real-time messaging is not connected yet.</p></div></section></div>`;
  const list = $("#conversationList");
  function fillChats(filter = "All", search = "") {
    list.innerHTML = demoChats.filter(chat => {
      const matches = chat.name.toLowerCase().includes(search.toLowerCase());
      return matches && (filter !== "Groups" || chat.name.includes("Team")) && (filter !== "Unread" || chat.name === "Alex Morgan");
    }).map(chat => `<button class="conversation-row ${chat.name === selectedChat ? "selected" : ""}" data-chat-name="${safeText(chat.name)}"><span class="avatar ${chat.color}">${chat.avatar}</span><span class="conversation-copy"><strong>${safeText(chat.name)}</strong><small>${safeText(chat.preview)}</small></span><time>${chat.time}</time></button>`).join("") || `<p class="muted empty-note">No conversations found.</p>`;
  }
  fillChats();
  $("#chatSearch").addEventListener("input", e => fillChats($(".chip.active")?.dataset.chatFilter || "All", e.target.value));
  $$(".chip").forEach(chip => chip.addEventListener("click", () => {
    $$(".chip").forEach(item => item.classList.remove("active"));
    chip.classList.add("active");
    fillChats(chip.dataset.chatFilter, $("#chatSearch").value);
  }));
  list.addEventListener("click", event => {
    const row = event.target.closest("[data-chat-name]");
    if (!row) return;
    selectedChat = row.dataset.chatName;
    fillChats($(".chip.active")?.dataset.chatFilter || "All", $("#chatSearch").value);
    $("#conversationBox").innerHTML = `<div class="empty-state"><div class="empty-icon">◈</div><h2>${safeText(selectedChat)}</h2><p class="muted">Local preview only. Connect a Firestore conversations collection to enable real messages.</p></div>`;
  });
  $("#newChatButton").addEventListener("click", () => navigate("friends"));
}

/* Profile */
function renderProfile() {
  const p = currentProfile || {};
  const displayName = p.displayName || p.username || currentUser.displayName || "Vortex user";
  const photo = p.photoURL || currentUser.photoURL || "";
  pageView.innerHTML = `
    <div class="section-heading"><div><h1>My Profile</h1><p class="muted">Manage how people see you on Vortex.</p></div></div>
    <div class="profile-card">
      <div class="profile-cover"></div>
      <div class="profile-main">
        <div class="profile-avatar">${photo ? `<img src="${safeText(photo)}" alt="Profile photo">` : `<span>${safeText(displayName.charAt(0).toUpperCase())}</span>`}</div>
        <h2>${safeText(displayName)}</h2><p class="muted">@${safeText(p.username || "")}</p>
        <p class="profile-bio">${safeText(p.bio || "Add a short bio to introduce yourself.")}</p>
      </div>
    </div>
    <form id="profileForm" class="panel form-panel">
      <h2>Edit profile</h2>
      <label for="profilePhoto">Profile picture</label><input id="profilePhoto" type="file" accept="image/*">
      <label for="displayNameInput">Display name</label><input id="displayNameInput" maxlength="40" value="${safeText(displayName)}" required>
      <label for="bioInput">Bio</label><textarea id="bioInput" maxlength="160" rows="3" placeholder="Tell people something about yourself...">${safeText(p.bio || "")}</textarea>
      <label>Email address</label><input value="${safeText(currentUser.email || "")}" disabled>
      <label>Username (unique)</label><input value="@${safeText(p.username || "")}" disabled>
      <button class="primary-button" type="submit">Save profile changes</button>
      <p id="profileStatus" class="inline-status" aria-live="polite"></p>
    </form>`;
  $("#profileForm").addEventListener("submit", saveProfile);
}

async function saveProfile(event) {
  event.preventDefault();
  const status = $("#profileStatus");
  const button = $('button[type="submit"]', event.currentTarget);
  const displayName = $("#displayNameInput").value.trim();
  const bio = $("#bioInput").value.trim();
  const file = $("#profilePhoto").files[0];
  if (!displayName) { status.textContent = "Display name is required."; return; }
  if (file && file.size > 5 * 1024 * 1024) { status.textContent = "Image must be smaller than 5 MB."; return; }
  button.disabled = true;
  status.textContent = "Saving...";
  try {
    let photoURL = currentProfile.photoURL || "";
    if (file) {
      const imageRef = storageRef(storage, `profilePhotos/${currentUser.uid}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`);
      await uploadBytes(imageRef, file);
      photoURL = await getDownloadURL(imageRef);
    }
    await updateProfile(currentUser, { displayName, photoURL });
    await updateDoc(doc(db, "users", currentUser.uid), {
      displayName, bio, photoURL, updatedAt: serverTimestamp()
    });
    currentProfile = { ...currentProfile, displayName, bio, photoURL };
    status.textContent = "Profile updated successfully!";
    renderProfile();
  } catch (error) {
    console.error(error);
    status.textContent = `Could not save profile: ${error.message}`;
  } finally { button.disabled = false; }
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
      <h2>Add a story</h2><label for="storyText">Caption (optional)</label><textarea id="storyText" rows="2" maxlength="180" placeholder="Write a short update..."></textarea>
      <label for="storyImage">Photo (optional)</label><input id="storyImage" type="file" accept="image/*">
      <button class="primary-button" type="submit">Share story</button>
      <p id="storyStatus" class="inline-status"></p>
    </form>
    <div class="section-heading small-heading"><h2>Recent stories</h2></div>
    <div id="storyList" class="story-grid"><p class="muted">Loading stories...</p></div>`;
  $("#storyForm").addEventListener("submit", async event => {
    event.preventDefault();
    const caption = $("#storyText").value.trim();
    const file = $("#storyImage").files[0];
    const status = $("#storyStatus");
    const button = $('button[type="submit"]', event.currentTarget);
    if (!caption && !file) { status.textContent = "Add a caption or choose a photo."; return; }
    if (file && file.size > 8 * 1024 * 1024) { status.textContent = "Photo must be smaller than 8 MB."; return; }
    button.disabled = true; status.textContent = "Uploading...";
    try {
      let imageURL = "";
      if (file) {
        const imageRef = storageRef(storage, `stories/${currentUser.uid}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`);
        await uploadBytes(imageRef, file);
        imageURL = await getDownloadURL(imageRef);
      }
      await addDoc(collection(db, "stories"), {
        uid: currentUser.uid,
        username: currentProfile.displayName || currentProfile.username || "Vortex user",
        caption, imageURL, createdAt: serverTimestamp(),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000)
      });
      $("#storyText").value = ""; $("#storyImage").value = "";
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
      return `<article class="story-card">${story.imageURL ? `<img src="${safeText(story.imageURL)}" alt="Story image">` : `<div class="story-placeholder">✦</div>`}<div class="story-copy"><strong>${safeText(story.username || "Vortex user")}</strong><p>${safeText(story.caption || "")}</p></div></article>`;
    }).join("") : `<div class="panel empty-state"><h2>No recent stories</h2><p class="muted">Stories shared by users will appear here.</p></div>`;
  }, error => { const list = $("#storyList"); if (list) list.innerHTML = `<p class="error-text">Could not load stories: ${safeText(error.message)}</p>`; });
}

/* Friends: exact username lookup + friend requests */
function renderFriends() {
  pageView.innerHTML = `
    <div class="section-heading"><div><h1>Friends</h1><p class="muted">Find people and connect with them.</p></div></div>
    <form id="friendSearchForm" class="search-wrap"><span>⌕</span><input id="friendUsername" placeholder="Search exact username (without @)" autocomplete="off" required><button class="primary-button compact" type="submit">Search</button></form>
    <div id="friendSearchResult" class="panel result-panel"><p class="muted">Search by someone's exact username.</p></div>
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
          const existing = await getDocs(query(collection(db, "friendRequests"), where("fromUid", "==", currentUser.uid), where("toUid", "==", uid), where("status", "==", "pending")));
          if (!existing.empty) { button.textContent = "Request sent"; return; }
          await addDoc(collection(db, "friendRequests"), {
            fromUid: currentUser.uid, fromUsername: currentProfile.username,
            toUid: uid, toUsername: person.username, status: "pending",
            createdAt: serverTimestamp()
          });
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
  unsubscribeRequests = onSnapshot(query(collection(db, "friendRequests"), where("toUid", "==", currentUser.uid), where("status", "==", "pending")), snapshot => {
    if (!incoming) return;
    incoming.innerHTML = snapshot.empty ? `<p class="muted">No incoming requests.</p>` : snapshot.docs.map(item => {
      const request = item.data();
      return `<div class="person-row"><div class="person-copy"><strong>@${safeText(request.fromUsername)}</strong><small class="muted">Wants to connect</small></div><div class="inline-actions"><button class="primary-button compact" data-accept="${item.id}">Accept</button><button class="secondary-button compact" data-reject="${item.id}">Decline</button></div></div>`;
    }).join("");
    $$("[data-accept]", incoming).forEach(button => button.addEventListener("click", () => respondToRequest(button.dataset.accept, "accepted")));
    $$("[data-reject]", incoming).forEach(button => button.addEventListener("click", () => respondToRequest(button.dataset.reject, "rejected")));
  }, error => { if (incoming) incoming.innerHTML = `<p class="error-text">${safeText(error.message)}</p>`; });
  getDocs(query(collection(db, "friendRequests"), where("fromUid", "==", currentUser.uid), where("status", "==", "pending"))).then(snapshot => {
    if (sent) sent.innerHTML = snapshot.empty ? `<p class="muted">No sent requests.</p>` : snapshot.docs.map(item => `<p class="request-line">Request sent to <strong>@${safeText(item.data().toUsername)}</strong></p>`).join("");
  }).catch(error => { if (sent) sent.innerHTML = `<p class="error-text">${safeText(error.message)}</p>`; });
}

async function respondToRequest(id, status) {
  try { await updateDoc(doc(db, "friendRequests", id), { status, respondedAt: serverTimestamp() }); }
  catch (error) { alert(`Could not update request: ${error.message}`); }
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
      photoURL: user.photoURL || "", createdAt: serverTimestamp(), updatedAt: serverTimestamp()
    });
    snap = await getDoc(userRef);
  }
  currentProfile = snap.data();
  authScreen.hidden = true;
  appContainer.hidden = false;
  navigate(activePage);
}

onAuthStateChanged(auth, async user => {
  if (!user) {
    cleanupListeners();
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

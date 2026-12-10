
/* =========================================
   VORTEX - FIREBASE IMPORTS
   ========================================= */

import { auth, db } from "./firebase-config.js";

import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    onAuthStateChanged,
    sendPasswordResetEmail,
    setPersistence,
    browserLocalPersistence,
    browserSessionPersistence,
    signOut,
    updateProfile
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
    doc,
    getDoc,
    runTransaction,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";


/* =========================================
   VORTEX - MAIN APPLICATION JAVASCRIPT
   ========================================= */


/* 1. SELECT HTML ELEMENTS */

const themeToggle = document.getElementById("themeToggle");
const themeIcon = document.getElementById("themeIcon");

const messageForm = document.getElementById("messageForm");
const messageInput = document.getElementById("messageInput");
const messageArea = document.getElementById("messageArea");

const chatSearch = document.getElementById("chatSearch");
const chatList = document.getElementById("chatList");

const activeChatName = document.getElementById("activeChatName");

const chatPanel = document.querySelector(".chat-panel");
const workspace = document.querySelector(".workspace");

const chatItems = document.querySelectorAll(".chat-item");
const filterButtons = document.querySelectorAll(".filter-btn");

const navigationItems = document.querySelectorAll(
    ".nav-item, .mobile-nav-item"
);


/* 2. CHAT DATA */

const chats = {

    alex: {
        name: "Alex Morgan",
        avatar: "A",
        color: "avatar-blue",
        online: true,
        messages: [
            {
                text: "Hey! How are you doing?",
                time: "10:40 AM",
                type: "received"
            },
            {
                text: "I'm doing great! What about you?",
                time: "10:41 AM",
                type: "sent"
            },
            {
                text: "I'm good too! Have you checked out the new project?",
                time: "10:42 AM",
                type: "received"
            },
            {
                text: "Not yet. I'll check it out today!",
                time: "10:43 AM",
                type: "sent"
            }
        ]
    },

    sophia: {
        name: "Sophia Wilson",
        avatar: "S",
        color: "avatar-purple",
        online: true,
        messages: [
            {
                text: "Hello! How are you?",
                time: "09:25 AM",
                type: "received"
            },
            {
                text: "I'm good. What about you?",
                time: "09:27 AM",
                type: "sent"
            },
            {
                text: "Let's meet tomorrow!",
                time: "09:30 AM",
                type: "received"
            }
        ]
    },

    design: {
        name: "Design Team",
        avatar: "D",
        color: "avatar-orange",
        online: false,
        messages: [
            {
                text: "Welcome to the design group!",
                time: "Yesterday",
                type: "received"
            },
            {
                text: "New design is ready.",
                time: "Yesterday",
                type: "received"
            }
        ]
    },

    james: {
        name: "James Cooper",
        avatar: "J",
        color: "avatar-green",
        online: false,
        messages: [
            {
                text: "Can you help me with the project?",
                time: "Yesterday",
                type: "received"
            },
            {
                text: "Sure! Tell me what you need.",
                time: "Yesterday",
                type: "sent"
            },
            {
                text: "Thanks for your help!",
                time: "Yesterday",
                type: "received"
            }
        ]
    }

};


/* 3. CURRENT CHAT */

let currentChat = "alex";


/* =========================================
   4. DARK / LIGHT THEME
   ========================================= */


/* =========================================
   FIXED THEME SYSTEM
   ========================================= */

function applyTheme(theme) {

    const isLight = theme === "light";

    document.body.classList.toggle(
        "light-theme",
        isLight
    );

    // Update every theme button
    document.querySelectorAll("[data-theme-toggle]").forEach(button => {
        button.textContent = isLight ? "☾" : "☀";
    });

    // Update dashboard theme label
    const themeLabel = document.querySelector(
        "#themeToggle span:last-child"
    );

    if (themeLabel) {
        themeLabel.textContent = isLight
            ? "Dark Mode"
            : "Light Mode";
    }

    try {
        localStorage.setItem("vortex-theme", theme);
    } catch (error) {
        console.warn("Theme preference could not be saved.");
    }
}


// Load saved theme safely

let savedTheme = "dark";

try {
    savedTheme = localStorage.getItem("vortex-theme") || "dark";
} catch (error) {
    console.warn("Using default dark theme.");
}

applyTheme(savedTheme);


// Theme toggle events

document.querySelectorAll("[data-theme-toggle]").forEach(button => {

    button.addEventListener("click", () => {

        const isLight = document.body.classList.contains(
            "light-theme"
        );

        applyTheme(isLight ? "dark" : "light");

    });

});


/* =========================================
   5. DISPLAY CHAT MESSAGES
   ========================================= */

function displayMessages(chatId) {

    const chat = chats[chatId];

    if (!chat) return;

    messageArea.innerHTML = `
        <div class="date-divider">
            <span>Today</span>
        </div>
    `;

    chat.messages.forEach(message => {

        const messageElement = document.createElement("div");

        messageElement.className =
            `message ${message.type}`;

        const messageText = document.createElement("p");
        messageText.textContent = message.text;

        const messageTime = document.createElement("span");
        messageTime.textContent = message.time;

        messageElement.append(
            messageText,
            messageTime
        );

        messageArea.appendChild(messageElement);

    });

    messageArea.scrollTop = messageArea.scrollHeight;

}


/* =========================================
   6. SWITCH BETWEEN CHATS
   ========================================= */

function openChat(chatId) {

    const chat = chats[chatId];

    if (!chat) return;

    currentChat = chatId;

    // Update chat name

    activeChatName.textContent = chat.name;

    // Update avatar

    const activeAvatar = document.querySelector(
        ".active-user .avatar"
    );

    activeAvatar.textContent = chat.avatar;

    activeAvatar.className =
        `avatar ${chat.color}`;

    // Update online status

    const onlineStatus = document.querySelector(
        ".online-status"
    );

    onlineStatus.textContent =
        chat.online ? "● Online" : "● Offline";

    onlineStatus.style.color =
        chat.online
            ? "var(--status-online)"
            : "var(--status-offline)";

    // Update selected chat

    chatItems.forEach(item => {

        item.classList.toggle(
            "active",
            item.dataset.chat === chatId
        );

    });

    // Display messages

    displayMessages(chatId);

    // Mobile navigation

    if (window.innerWidth <= 767) {

        chatPanel.classList.add("mobile-hidden");

        workspace.classList.add("mobile-active");

    }

}


// Add click events to chats

chatItems.forEach(item => {

    item.addEventListener("click", () => {

        openChat(item.dataset.chat);

    });

});


/* =========================================
   7. SEND MESSAGE
   ========================================= */

messageForm.addEventListener("submit", (event) => {

    event.preventDefault();

    const text = messageInput.value.trim();

    if (text === "") return;

    const chat = chats[currentChat];

    if (!chat) return;

    // Get current time

    const now = new Date();

    const time = now.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit"
    });

    // Save message in temporary chat data

    const newMessage = {
        text: text,
        time: time,
        type: "sent"
    };

    chat.messages.push(newMessage);

    // Update message preview

    const selectedChatItem = document.querySelector(
        `.chat-item[data-chat="${currentChat}"]`
    );

    if (selectedChatItem) {

        const preview = selectedChatItem.querySelector(
            ".chat-preview p"
        );

        preview.textContent = text;

        const chatTime = selectedChatItem.querySelector(
            ".chat-name span"
        );

        chatTime.textContent = time;

    }

    // Display message

    displayMessages(currentChat);

    // Clear input

    messageInput.value = "";

    messageInput.focus();

});


/* =========================================
   8. SEARCH CONVERSATIONS
   ========================================= */

chatSearch.addEventListener("input", () => {

    const searchValue = chatSearch.value
        .toLowerCase()
        .trim();

    chatItems.forEach(item => {

        const chatName = item.querySelector(
            ".chat-name h3"
        ).textContent.toLowerCase();

        item.style.display =
            chatName.includes(searchValue)
                ? "flex"
                : "none";

    });

});


/* =========================================
   9. CHAT FILTERS
   ========================================= */

filterButtons.forEach(button => {

    button.addEventListener("click", () => {

        filterButtons.forEach(btn => {
            btn.classList.remove("active");
        });

        button.classList.add("active");

        const filter = button.textContent.trim();

        chatItems.forEach(item => {

            if (filter === "All") {

                item.style.display = "flex";

            } else if (filter === "Unread") {

                const unread = item.querySelector(
                    ".unread-count"
                );

                item.style.display =
                    unread ? "flex" : "none";

            } else if (filter === "Groups") {

                item.style.display =
                    item.dataset.chat === "design"
                        ? "flex"
                        : "none";

            }

        });

    });

});


/* =========================================
   10. NAVIGATION ACTIVE STATES
   ========================================= */

navigationItems.forEach(item => {

    item.addEventListener("click", () => {

        const page = item.dataset.page;

        if (!page) return;

        // Update active state on matching navigation buttons

        navigationItems.forEach(nav => {

            nav.classList.toggle(
                "active",
                nav.dataset.page === page
            );

        });

        // Return to chat view when Chats is selected

        if (page === "chats") {

            chatPanel.classList.remove("mobile-hidden");

            workspace.classList.remove("mobile-active");

        }

        // Other sections are UI placeholders for now

        if (page !== "chats") {

            console.log(`Selected page: ${page}`);

        }

    });

});


/* =========================================
   11. INITIALIZE APPLICATION
   ========================================= */

displayMessages(currentChat);

console.log("Vortex application initialized successfully!");



/* =========================================
   VORTEX - REAL FIREBASE AUTHENTICATION
   ========================================= */

const authScreen = document.getElementById("authScreen");
const appContainer = document.getElementById("appContainer");

const loginForm = document.getElementById("loginForm");
const signupForm = document.getElementById("signupForm");

const showSignup = document.getElementById("showSignup");
const showLogin = document.getElementById("showLogin");

const authMessage = document.getElementById("authMessage");

let registrationInProgress = false;


// Display messages

function showAuthMessage(message, type = "success") {

    authMessage.textContent = message;

    authMessage.style.color =
        type === "error" ? "#FF6B6B" : "#00D2FF";

}


// Firebase error handling

function getAuthError(error) {

    const errors = {

        "auth/email-already-in-use":
            "This email is already registered.",

        "auth/invalid-email":
            "Please enter a valid email.",

        "auth/weak-password":
            "Password must be at least 6 characters.",

        "auth/invalid-credential":
            "Incorrect email or password.",

        "auth/user-not-found":
            "No account found with this email.",

        "auth/wrong-password":
            "Incorrect password.",

        "auth/too-many-requests":
            "Too many attempts. Try again later.",

        "auth/network-request-failed":
            "Internet connection problem.",

        "auth/operation-not-allowed":
            "Email/Password authentication is disabled."

    };

    return errors[error.code] ||
        error.message ||
        "Something went wrong.";

}


// =========================================
// SWITCH LOGIN / SIGNUP
// =========================================

showSignup.addEventListener("click", () => {

    loginForm.hidden = true;
    signupForm.hidden = false;

    showAuthMessage("");

});


showLogin.addEventListener("click", () => {

    signupForm.hidden = true;
    loginForm.hidden = false;

    showAuthMessage("");

});


// =========================================
// CREATE ACCOUNT
// =========================================

signupForm.addEventListener("submit", async (event) => {

    event.preventDefault();

    const username = document
        .getElementById("signupUsername")
        .value.trim();

    const email = document
        .getElementById("signupEmail")
        .value.trim();

    const password = document
        .getElementById("signupPassword")
        .value;

    const confirmPassword = document
        .getElementById("confirmPassword")
        .value;

    const submitButton = signupForm.querySelector(
        'button[type="submit"]'
    );


    // Validate username

    if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {

        showAuthMessage(
            "Username must be 3-20 characters. Use letters, numbers or underscores.",
            "error"
        );

        return;

    }


    // Validate password

    if (password.length < 6) {

        showAuthMessage(
            "Password must contain at least 6 characters.",
            "error"
        );

        return;

    }


    if (password !== confirmPassword) {

        showAuthMessage(
            "Passwords do not match.",
            "error"
        );

        return;

    }


    submitButton.disabled = true;
    submitButton.textContent = "Creating account...";

    registrationInProgress = true;

    let newUser = null;

    try {

        // Keep signup session persistent

        await setPersistence(
            auth,
            browserLocalPersistence
        );


        // 1. Create Firebase account

        const credential =
            await createUserWithEmailAndPassword(
                auth,
                email,
                password
            );

        newUser = credential.user;


        // 2. Save username in Firebase Auth profile

        await updateProfile(newUser, {
            displayName: username
        });


        // 3. Create unique username and user profile

        const usernameKey = username.toLowerCase();

        await runTransaction(db, async (transaction) => {

            const usernameRef = doc(
                db,
                "usernames",
                usernameKey
            );

            const userRef = doc(
                db,
                "users",
                newUser.uid
            );


            // Check username availability

            const usernameSnapshot =
                await transaction.get(usernameRef);

            if (usernameSnapshot.exists()) {

                throw new Error("USERNAME_TAKEN");

            }


            // Save username

            transaction.set(usernameRef, {

                uid: newUser.uid,

                username: username

            });


            // Save user profile

            transaction.set(userRef, {

                uid: newUser.uid,

                username: username,

                usernameLower: usernameKey,

                email: newUser.email,

                photoURL: "",

                createdAt: serverTimestamp()

            });

        });


        // 4. Show success

        showAuthMessage(
            "Account created successfully!"
        );


        // Show dashboard after profile is saved

        await showAuthenticatedApp(newUser);


    } catch (error) {

        console.error("Signup error:", error);


        // Remove newly created account if profile creation failed

        if (newUser) {

            try {

                await newUser.delete();

            } catch (cleanupError) {

                console.error(
                    "Account cleanup failed:",
                    cleanupError
                );

                await signOut(auth);

            }

        }


        const message =
            error.message === "USERNAME_TAKEN"
                ? "Username already taken. Choose another."
                : getAuthError(error);

        showAuthMessage(message, "error");


    } finally {

        registrationInProgress = false;

        submitButton.disabled = false;
        submitButton.textContent = "Create Account";

    }

});


// =========================================
// LOGIN
// =========================================

loginForm.addEventListener("submit", async (event) => {

    event.preventDefault();

    const email = document
        .getElementById("loginEmail")
        .value.trim();

    const password = document
        .getElementById("loginPassword")
        .value;

    const submitButton = loginForm.querySelector(
        'button[type="submit"]'
    );

    const rememberMe =
        document.getElementById("rememberMe")?.checked ?? false;


    submitButton.disabled = true;
    submitButton.textContent = "Logging in...";


    try {

        await setPersistence(
            auth,
            rememberMe
                ? browserLocalPersistence
                : browserSessionPersistence
        );


        // Firebase login

        const credential =
            await signInWithEmailAndPassword(
                auth,
                email,
                password
            );


        // Load user profile

        await showAuthenticatedApp(credential.user);


        showAuthMessage("Login successful!");


    } catch (error) {

        console.error("Login error:", error);

        showAuthMessage(
            getAuthError(error),
            "error"
        );

    } finally {

        submitButton.disabled = false;
        submitButton.textContent = "Login to Vortex";

    }

});


// =========================================
// FORGOT PASSWORD
// =========================================

document.getElementById("forgotPassword")
    .addEventListener("click", async () => {

        const email = document
            .getElementById("loginEmail")
            .value.trim();

        if (!email) {

            showAuthMessage(
                "Please enter your email address first.",
                "error"
            );

            return;

        }

        try {

            await sendPasswordResetEmail(auth, email);

            showAuthMessage(
                "If an account exists for this email, a password reset link will be sent."
            );

        } catch (error) {

            console.error(error);

            showAuthMessage(
                getAuthError(error),
                "error"
            );

        }

    });


// =========================================
// SHOW AUTHENTICATED DASHBOARD
// =========================================

async function showAuthenticatedApp(user) {

    const userRef = doc(
        db,
        "users",
        user.uid
    );

    const userSnapshot = await getDoc(userRef);


    if (!userSnapshot.exists()) {

        throw new Error(
            "User profile not found in Firestore."
        );

    }


    const userData = userSnapshot.data();


    // Show dashboard

    authScreen.hidden = true;
    appContainer.hidden = false;


    // Display actual username if profile element exists

    const profileUsername = document.getElementById(
        "profileUsername"
    );

    if (profileUsername) {

        profileUsername.textContent = userData.username;

    }


    // Load chat interface

    displayMessages(currentChat);

    console.log(
        "Vortex user authenticated:",
        user.uid
    );

}


// =========================================
// CHECK LOGIN SESSION
// =========================================

onAuthStateChanged(auth, async (user) => {

    // Avoid checking profile during account creation

    if (registrationInProgress) return;


    if (!user) {

        authScreen.hidden = false;
        appContainer.hidden = true;

        return;

    }


    try {

        await showAuthenticatedApp(user);

    } catch (error) {

        console.error(
            "Authentication session error:",
            error
        );

        await signOut(auth);

        authScreen.hidden = false;
        appContainer.hidden = true;

        showAuthMessage(
            "Unable to load your profile. Please login again.",
            "error"
        );

    }

});


// =========================================
// LOGOUT
// =========================================

async function logoutVortex() {

    try {

        await signOut(auth);

        showAuthMessage("Logged out successfully.");

    } catch (error) {

        console.error("Logout error:", error);

        showAuthMessage(
            "Unable to logout. Try again.",
            "error"
        );

    }

}


const logoutButton = document.getElementById(
    "logoutButton"
);

if (logoutButton) {

    logoutButton.addEventListener(
        "click",
        logoutVortex
    );

}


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
   VORTEX AUTHENTICATION SCREEN CONTROLS
   ========================================= */

const authScreen = document.getElementById("authScreen");
const appContainer = document.getElementById("appContainer");

const loginForm = document.getElementById("loginForm");
const signupForm = document.getElementById("signupForm");

const showSignup = document.getElementById("showSignup");
const showLogin = document.getElementById("showLogin");

const authMessage = document.getElementById("authMessage");


// Switch to signup screen

showSignup.addEventListener("click", () => {

    loginForm.hidden = true;
    signupForm.hidden = false;

    authMessage.textContent = "";

});


// Switch to login screen

showLogin.addEventListener("click", () => {

    signupForm.hidden = true;
    loginForm.hidden = false;

    authMessage.textContent = "";

});


// Login form

loginForm.addEventListener("submit", (event) => {

    event.preventDefault();

    authMessage.textContent =
        "Firebase Authentication is not connected yet. We'll enable login in Phase 2.";

});


// Signup form

signupForm.addEventListener("submit", (event) => {

    event.preventDefault();

    const username = document.getElementById(
        "signupUsername"
    ).value.trim();

    const email = document.getElementById(
        "signupEmail"
    ).value.trim();

    const password = document.getElementById(
        "signupPassword"
    ).value;

    const confirmPassword = document.getElementById(
        "confirmPassword"
    ).value;


    if (username.length < 3) {

        authMessage.textContent =
            "Username must contain at least 3 characters.";

        return;

    }


    if (password.length < 6) {

        authMessage.textContent =
            "Password must contain at least 6 characters.";

        return;

    }


    if (password !== confirmPassword) {

        authMessage.textContent =
            "Passwords do not match.";

        return;

    }


    authMessage.textContent =
        "Your details are valid. Firebase account creation will be enabled in Phase 2.";

});


// Forgot password

document.getElementById("forgotPassword").addEventListener(
    "click",
    () => {

        authMessage.textContent =
            "Password reset will be available after Firebase setup.";

    }
);

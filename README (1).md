# ⚡ VORTEX

### Connect Beyond. Your world, your connections.

```{=html}
<p align="center">
```
`<strong>`{=html}A clean, modern social space built for conversations
and community.`</strong>`{=html}`<br>`{=html} Firebase-powered
authentication • Text posts • Stories • Friends • Responsive UI
```{=html}
</p>
```

------------------------------------------------------------------------

## 🌌 Welcome to Vortex

Vortex is a lightweight social web app designed around a simple idea:
make it easy to sign in, share what is on your mind, and connect with
people.

The interface pairs a midnight-inspired design with a bright
cyan-to-violet accent, plus a light mode for a different look. It is
built to work on desktop and mobile screens.

## ✨ What you can do

  -----------------------------------------------------------------------
  Feature                             What it does
  ----------------------------------- -----------------------------------
  🔐 Account access                   Create an account, log in, reset a
                                      password, and log out using
                                      Firebase Authentication.

  👤 Profile                          Edit your display name and bio.
                                      Your email and unique username are
                                      shown in your profile.

  📰 Feed                             Publish text posts and like posts
                                      shared by signed-in users.

  ⏳ Stories                          Share text-only stories. Stories
                                      are shown for up to 24 hours in the
                                      app.

  🤝 Friends                          Search for an exact username and
                                      send, accept, or decline friend
                                      requests.

  🎨 Themes                           Switch between dark and light mode.
                                      Your theme choice is saved in your
                                      browser.

  📱 Responsive layout                Use the app on mobile or desktop
                                      with dedicated navigation layouts.
  -----------------------------------------------------------------------

## 🧰 Built with

-   HTML5
-   CSS3
-   JavaScript (ES modules)
-   Firebase Authentication
-   Cloud Firestore
-   Vercel (deployment)

## 🗂️ Project structure

``` text
vortex/
├── index.html          # App structure and authentication screens
├── style.css           # Responsive layout, components and themes
├── app.js              # App logic and Firebase integration
├── firebase-config.js  # Firebase project configuration
├── firestore.rules     # Firestore access rules
└── README.md           # Project guide
```

## 🚀 Run the project

### 1. Get the code

Clone your repository or download the project files.

``` bash
git clone YOUR_REPOSITORY_URL
cd vortex
```

### 2. Configure Firebase

In the Firebase Console:

1.  Open your Firebase project.
2.  Enable **Authentication → Sign-in method → Email/Password**.
3.  Create a **Cloud Firestore** database.
4.  Open **Firestore Database → Rules**.
5.  Paste the project's `firestore.rules` and publish the rules.
6.  Check that the Firebase web configuration in `firebase-config.js`
    matches your project.

> The Firebase web config identifies your project; it is not a
> substitute for secure Firestore rules. Never put service-account
> credentials or private server keys in frontend code.

### 3. Run locally

Because the app uses JavaScript modules, serve the folder through a
local web server rather than opening `index.html` directly.

For example, with VS Code, use the Live Server extension. Or use any
static local development server.

### 4. Deploy to Vercel

1.  Push the project files to GitHub.
2.  Import the repository into Vercel.
3.  Keep the project as a static site; no build command is required for
    this plain HTML/CSS/JS setup.
4.  Deploy and open the generated URL.

## 💚 Firebase Spark plan

Vortex is intended to run on the **Firebase Spark (no-cost) plan** using
Authentication and Cloud Firestore within their applicable free-plan
limits.

To keep the project compatible with this setup:

-   Profile photo uploads are not included.
-   Story photo uploads are not included.
-   Firebase Storage is not initialized or required.
-   Stories are text-only.

Do not upgrade to a paid plan just to use the current feature set.
Always check Firebase's current plan limits and your project's usage in
the Firebase Console.

## ⚠️ Current scope and limitations

-   **Chat:** The Chats screen currently contains demonstration
    conversations. Real-time one-to-one or group messaging is not
    connected yet.
-   **Stories:** The app filters stories by their 24-hour lifetime when
    displaying them. Expired documents are not automatically deleted
    from Firestore.
-   **Friends:** User discovery currently requires an exact username.
-   **Feed:** Posts are text-only and support likes. Comments and image
    posts are not included.
-   **Images:** Photo uploads are intentionally disabled in this
    Spark-friendly version.
-   **Firestore indexes:** Some queries may require a composite index.
    If Firestore displays an index-creation link, open it and create the
    suggested index.

## 🔒 Security notes

-   Firestore Security Rules control who can read and write database
    documents. Review the rules carefully before making the app public.
-   Do not use permissive rules such as `allow read, write: if true` for
    a public application.
-   Validate important data on the server side for a production-grade
    app; frontend validation alone is not a security boundary.
-   Keep user data minimal and avoid exposing private account
    information in public collections.

## 🧭 Suggested next steps

1.  Test sign-up, login, password reset, and logout.
2.  Test profile updates, text posts, likes, stories, and friend
    requests with two separate accounts.
3.  Confirm Firestore rules are published and check the browser console
    if a request fails.
4.  Add real-time chat only after the core features and database rules
    are stable.
5.  Consider photo uploads later, after reviewing Firebase Storage
    availability and billing requirements.

------------------------------------------------------------------------

```{=html}
<p align="center">
```
Made with ⚡ for people who love building and connecting.`<br>`{=html}
`<strong>`{=html}VORTEX --- Connect Beyond.`</strong>`{=html}
```{=html}
</p>
```

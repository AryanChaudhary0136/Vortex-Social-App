importScripts("https://www.gstatic.com/firebasejs/13.4.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/13.4.0/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey: "AIzaSyAfw6VaaP73YChZxWlntAt6veYKlAQq8UU",
  authDomain: "vortex-social-app.firebaseapp.com",
  projectId: "vortex-social-app",
  messagingSenderId: "351418981630",
  appId: "1:351418981630:web:4d087b39b56561ea5419af"
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage(payload => {
  const title = payload.notification?.title || "Vortex";
  const options = {
    body: payload.notification?.body || "You have a new notification.",
    icon: "./favicon.ico",
    data: { url: "./" }
  };
  self.registration.showNotification(title, options);
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil(clients.openWindow(event.notification.data?.url || "./"));
});

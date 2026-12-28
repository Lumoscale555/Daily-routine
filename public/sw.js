self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("push", (e) => {
  const d = e.data ? e.data.json() : {};
  e.waitUntil(
    self.registration.showNotification(d.title || "Daily Routine", {
      body: d.body, icon: "/icon-192.png", tag: "daily-routine", renotify: true, requireInteraction: true,
    }),
  );
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "/daily";
  e.waitUntil(
    self.clients.matchAll({ type: "window" }).then((w) => (w[0] ? w[0].navigate(url).then((c) => c && c.focus()) : self.clients.openWindow(url))),
  );
});

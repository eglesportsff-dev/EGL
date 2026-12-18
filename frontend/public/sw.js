self.addEventListener('push', function (event) {
  if (!event.data) return;

  let payload = {};
  try {
    payload = event.data.json() || {};
  } catch (e) {
    payload = {
      title: 'Nexus eSports Update',
      body: event.data.text(),
    };
  }

  const title = payload.title || 'Nexus eSports Update';
  const body = payload.body || 'Tap to view the latest arena update in Nexus eSports.';
  const options = {
    body,
    icon: '/nexus-logo.jpg',
    badge: '/nexus-logo.jpg',
    vibrate: [120, 60, 120],
    tag: payload.tag || 'nexus-alert',
    renotify: true,
    data: {
      url: payload.url || '/notifications',
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();

  const rawPath = event.notification.data?.url || '/notifications';
  const targetUrl = new URL(rawPath, self.location.origin).href;

  event.waitUntil(
    clients.matchAll({
      type: 'window',
      includeUncontrolled: true,
    }).then(function (windowClients) {
      for (let i = 0; i < windowClients.length; i++) {
        const client = windowClients[i];
        try {
          if (new URL(client.url).origin === self.location.origin) {
            if ('navigate' in client) {
              return client.navigate(targetUrl).then(() => client.focus && client.focus());
            }
            if ('focus' in client) {
              return client.focus();
            }
          }
        } catch (err) {
          // Ignore malformed client URLs
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});

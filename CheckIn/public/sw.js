// תוספת של Claude: Service Worker — מציג את התראות הדחיפה גם כשהאתר סגור, ופותח את העמוד הנכון בלחיצה.
self.addEventListener('push', (event) => {
    let message = { title: 'CheckIn', body: '', url: '/', tag: 'checkin' };
    try {
        message = { ...message, ...event.data.json() };
    } catch {
        // a push without a JSON body still shows the default notification
    }
    event.waitUntil(
        self.registration.showNotification(message.title, {
            body: message.body,
            tag: message.tag,
            icon: '/favicon.svg',
            dir: 'rtl',
            lang: 'he',
            requireInteraction: message.tag.startsWith('pulse-'),
            data: { url: message.url },
        }),
    );
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const url = new URL(event.notification.data?.url ?? '/', self.location.origin).href;
    event.waitUntil(
        self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
            const open = windows.find((w) => w.url.startsWith(self.location.origin));
            if (open) return open.focus().then(() => open.navigate(url));
            return self.clients.openWindow(url);
        }),
    );
});

/* =====================================================
   Parth's Coding Tracker — Service Worker
   Handles: offline caching + background notifications
   ===================================================== */

const CACHE_NAME = 'parth-tracker-v1';
const ASSETS = [
  './',
  './index.html',
  './manifest.json'
];

/* ── INSTALL: cache all assets ── */
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

/* ── ACTIVATE: clean old caches ── */
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
  // Tell page SW is ready
  self.clients.matchAll().then(clients =>
    clients.forEach(c => c.postMessage({ type: 'SW_READY' }))
  );
});

/* ── FETCH: serve from cache, fallback to network ── */
self.addEventListener('fetch', e => {
  e.respondWith(
    caches.match(e.request).then(cached => cached || fetch(e.request))
  );
});

/* ── NOTIFICATION CLICK ── */
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      if (list.length > 0) return list[0].focus();
      return clients.openWindow('./');
    })
  );
});

/* ── MESSAGE: receive schedule from page ── */
self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SCHEDULE_NOTIFICATIONS') {
    scheduleNotifications(e.data.tasks, e.data.mode);
  }
});

/* =====================================================
   NOTIFICATION SCHEDULER
   Calculates ms until each task time today and sets
   setTimeout-style alarms via self.registration.
   ===================================================== */
let scheduledTimers = [];

function scheduleNotifications(tasks, mode) {
  // Clear old timers
  scheduledTimers.forEach(t => clearTimeout(t));
  scheduledTimers = [];

  const now = new Date();
  const modeLabel = mode === 'school' ? '🏫 School Day' : mode === 'summer' ? '🌞 Holiday' : '🌴 Free Day';

  tasks.forEach(task => {
    const target = new Date();
    target.setHours(task.hour, task.min, 0, 0);

    // If time already passed today, skip
    const msUntil = target - now;
    if (msUntil <= 0) return;

    const timer = setTimeout(() => {
      self.registration.showNotification(`⏰ ${task.label}`, {
        body: `${task.time} — Time for: ${task.label.replace(/^\S+\s/, '')} (${modeLabel})`,
        icon: './icon-192.png',
        badge: './icon-192.png',
        tag: `task-${task.hour}-${task.min}`,
        requireInteraction: false,
        vibrate: [200, 100, 200],
        data: { url: './' }
      });
    }, msUntil);

    scheduledTimers.push(timer);
    console.log(`[SW] Scheduled: "${task.label}" in ${Math.round(msUntil/60000)} min`);
  });

  // Also schedule a daily "Good morning" notification
  const morning = new Date();
  morning.setHours(6, 25, 0, 0);
  const msUntilMorning = morning - now;
  if (msUntilMorning > 0) {
    const t = setTimeout(() => {
      self.registration.showNotification('🚀 Good Morning, Parth!', {
        body: `Today's mode: ${modeLabel}. Time to crush it! 💪`,
        icon: './icon-192.png',
        badge: './icon-192.png',
        tag: 'good-morning',
        vibrate: [300, 100, 300],
        data: { url: './' }
      });
    }, msUntilMorning);
    scheduledTimers.push(t);
  }

  // "Coding time!" reminder if not doing coding task by 8pm
  const codingNudge = new Date();
  codingNudge.setHours(20, 0, 0, 0);
  const msUntilNudge = codingNudge - now;
  if (msUntilNudge > 0) {
    const t = setTimeout(() => {
      self.registration.showNotification('💻 Did you code today?', {
        body: 'Open Parth\'s Tracker to log your coding practice! 🔥',
        icon: './icon-192.png',
        badge: './icon-192.png',
        tag: 'coding-nudge',
        vibrate: [200, 100, 200],
        data: { url: './' }
      });
    }, msUntilNudge);
    scheduledTimers.push(t);
  }
}

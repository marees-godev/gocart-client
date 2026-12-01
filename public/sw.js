self.addEventListener('push', function (event) {
  let data = { title: 'GoCart Notification', body: 'You have a new update.' }
  try {
    if (event.data) {
      data = event.data.json()
    }
  } catch {
    if (event.data) {
      data.body = event.data.text()
    }
  }

  event.waitUntil(
    self.registration.showNotification(data.title || 'GoCart Notification', {
      body: data.body || data.content || '',
      icon: '/favicon.ico',
      badge: '/favicon.ico',
      data: data.url || '/notifications',
    })
  )
})

self.addEventListener('notificationclick', function (event) {
  event.notification.close()
  const targetUrl = event.notification.data || '/notifications'
  event.waitUntil(clients.openWindow(targetUrl))
})

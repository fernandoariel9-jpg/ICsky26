// public/sw.js
self.addEventListener("push", (event) => {
  const data = event.data ? event.data.json() : {};
  const title = data.title || "Nueva tarea asignada";
  const options = {
    body: data.body || "Tienes una nueva tarea pendiente",
    icon: data.icon || "/icon-192x192.png",
    badge: data.badge || "/icon-192x192.png",
    data: { url: data.url || "/", id: data.id || null },
    actions: Array.isArray(data.actions) ? data.actions : [],
    requireInteraction: true,
  };
  event.waitUntil((async () => {
    try {
      await self.registration.showNotification(title, options);
    } catch (error) {
      // Algunos navegadores no implementan acciones en notificaciones.
      const fallback = { ...options };
      delete fallback.actions;
      await self.registration.showNotification(title, fallback);
    }
  })());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const payload = event.notification.data || {};
  const base = new URL(payload.url || "/", self.location.origin);
  if (payload.id) base.searchParams.set("confirmarTarea", String(payload.id));
  if (event.action === "si" || event.action === "no") {
    base.searchParams.set("respuesta", event.action);
  } else if (!event.action) {
    base.searchParams.set("respuesta", "ver");
  }
  event.waitUntil(clients.openWindow(base.toString()));
});

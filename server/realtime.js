const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SERVICE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  '';

const NAMESPACE_TOPIC_MAP = {
  '/': 'fpti-realtime-root',
  '/boulder': 'fpti-realtime-boulder',
  '/speed': 'fpti-realtime-speed'
};

function isSupabaseRealtimeEnabled() {
  return Boolean(supabaseUrl && supabaseKey);
}

const pendingPublishes = new Set();

function publishRealtimeEvent(namespace, event, payload) {
  if (!isSupabaseRealtimeEnabled()) return Promise.resolve(false);
  const topic = NAMESPACE_TOPIC_MAP[namespace || '/'] || 'realtime-root';
  const task = (async () => {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(`${supabaseUrl}/realtime/v1/api/broadcast`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`
        },
        body: JSON.stringify({
          messages: [
            {
              topic,
              event,
              payload: payload ?? {}
            }
          ]
        }),
        signal: controller.signal
      });
      clearTimeout(timer);
      if (!res.ok) {
        console.warn(`[REALTIME] Broadcast HTTP ${res.status} (${topic}/${event})`);
        return false;
      }
      return true;
    } catch (err) {
      console.warn(`[REALTIME] Broadcast failed (${topic}/${event}):`, err.message);
      return false;
    }
  })();

  pendingPublishes.add(task);
  task.finally(() => pendingPublishes.delete(task));
  return task;
}

async function flushRealtimeEvents() {
  if (pendingPublishes.size === 0) return;
  await Promise.allSettled([...pendingPublishes]);
}

function attachRealtimeBridge(io) {
  const origEmit = io.emit.bind(io);
  io.emit = (event, payload) => {
    publishRealtimeEvent('/', event, payload);
    return origEmit(event, payload);
  };

  const origOf = io.of.bind(io);
  io.of = (ns) => {
    const nsp = origOf(ns);
    if (!nsp.__realtimeWrapped) {
      nsp.__realtimeWrapped = true;
      const nspOrigEmit = nsp.emit.bind(nsp);
      nsp.emit = (event, payload) => {
        publishRealtimeEvent(ns, event, payload);
        return nspOrigEmit(event, payload);
      };
    }
    return nsp;
  };
}

module.exports = {
  supabaseUrl,
  isSupabaseRealtimeEnabled,
  publishRealtimeEvent,
  flushRealtimeEvents,
  attachRealtimeBridge,
  NAMESPACE_TOPIC_MAP
};

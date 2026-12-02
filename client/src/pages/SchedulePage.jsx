import { useEffect, useState } from 'react'
import { CalendarDays, Clock, MapPin } from 'lucide-react'
import PublicLayout from '../components/PublicLayout'
import { PublicFooter, PublicHero, PublicStatus } from '../components/PublicContent'

function EventList({ title, events, upcoming = false }) {
  return (
    <section className="min-w-0">
      <h2 className="public-section-title mb-5">{title}</h2>
      {events.length === 0 ? (
        <PublicStatus>{upcoming ? 'Belum ada agenda mendatang.' : 'Belum ada agenda terdahulu.'}</PublicStatus>
      ) : (
        <ul className="space-y-4">
          {events.map(event => (
            <li key={event.id}>
              <article className={`public-panel grid gap-4 p-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-5 sm:p-5 ${upcoming ? 'public-panel--upcoming' : ''}`}>
                <div className={`flex w-fit items-center gap-2 self-start rounded-xl px-3 py-2 text-sm font-bold tabular-nums sm:w-28 sm:flex-col sm:items-start ${upcoming ? 'bg-amber-400 text-[#14141a]' : 'bg-white/5 text-amber-300'}`}>
                  <CalendarDays aria-hidden="true" className="shrink-0" size={18} />
                  <span>{event.date || 'Tanggal menyusul'}</span>
                </div>
                <div className="min-w-0 break-words">
                  {event.category && <span className="public-tag">{event.category}</span>}
                  <h3 className="mt-2 font-heading text-lg font-extrabold sm:text-xl">{event.title}</h3>
                  {event.description && <p className="mt-2 text-sm leading-relaxed text-zinc-300">{event.description}</p>}
                  {(event.location || event.time) && (
                    <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-t border-white/10 pt-3 text-sm text-zinc-300">
                      {event.location && <span className="inline-flex items-start gap-2"><MapPin aria-hidden="true" size={16} className="mt-0.5 shrink-0 text-red-400" />{event.location}</span>}
                      {event.time && <span className="inline-flex items-start gap-2"><Clock aria-hidden="true" size={16} className="mt-0.5 shrink-0 text-amber-400" />{event.time}</span>}
                    </div>
                  )}
                </div>
              </article>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function SchedulePage() {
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    const fetchSchedules = async () => {
      try {
        const response = await fetch('/api/schedules')
        if (!response.ok) throw new Error('Gagal memuat jadwal')
        const data = await response.json()
        if (!Array.isArray(data)) throw new Error('Data jadwal tidak valid')
        setEvents(data)
      } catch {
        setError(true)
      } finally {
        setLoading(false)
      }
    }
    fetchSchedules()
  }, [])

  return (
    <PublicLayout>
      <div className="public-content font-body">
        <PublicHero
          title="Jadwal"
          accent="Lomba"
          description="Lihat tanggal, lokasi, dan waktu kompetisi serta kegiatan FPTI Karanganyar."
          image="/hero-carabiner.jpg"
        />
        <div className="public-container public-section">
          {loading ? (
            <PublicStatus>Memuat jadwal…</PublicStatus>
          ) : error ? (
            <PublicStatus error>Jadwal gagal dimuat. Muat ulang halaman untuk mencoba lagi.</PublicStatus>
          ) : (
            <div className="grid gap-10 lg:grid-cols-[1.2fr_1fr]">
              <EventList title="Agenda Mendatang" events={events.filter(event => event.status === 'upcoming')} upcoming />
              <EventList title="Agenda Terdahulu" events={events.filter(event => event.status === 'past')} />
            </div>
          )}
        </div>
        <PublicFooter />
      </div>
    </PublicLayout>
  )
}

export default SchedulePage

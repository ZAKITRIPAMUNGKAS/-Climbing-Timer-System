import { Mail, MapPin, Phone, Send } from 'lucide-react'
import PublicLayout from '../components/PublicLayout'
import { PublicFooter, PublicHero } from '../components/PublicContent'

const contactEmail = 'info@fptikaranganyar.my.id'
const fields = [
  { name: 'name', label: 'Nama', autoComplete: 'name', placeholder: 'Nama lengkap' },
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email', placeholder: 'email@example.com' },
  { name: 'subject', label: 'Subjek', placeholder: 'Subjek pesan' }
]

function ContactPage() {
  const openEmailDraft = (event) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const body = `${data.get('message')}\n\n${data.get('name')}\n${data.get('email')}`
    window.location.href = `mailto:${contactEmail}?subject=${encodeURIComponent(data.get('subject'))}&body=${encodeURIComponent(body)}`
  }

  return (
    <PublicLayout>
      <div className="public-content font-body">
        <PublicHero
          title="Kontak"
          accent="FPTI"
          description="Hubungi FPTI Karanganyar untuk informasi latihan, pendaftaran, dan kompetisi panjat tebing."
          image="/about-mountain.jpg"
        />
        <div className="public-container public-section grid gap-8 lg:grid-cols-[.8fr_1.2fr] lg:gap-12">
          <section aria-labelledby="contact-details">
            <h2 id="contact-details" className="public-section-title mb-5">Informasi Kontak</h2>
            <address className="public-panel divide-y divide-white/10 px-4 not-italic sm:px-6">
              <div className="flex items-start gap-3 py-5">
                <MapPin aria-hidden="true" size={20} className="mt-0.5 shrink-0 text-red-400" />
                <div>
                  <h3 className="font-bold">Alamat</h3>
                  <p className="mt-1 text-sm text-zinc-300">Karanganyar, Jawa Tengah, Indonesia</p>
                </div>
              </div>
              <div className="flex items-start gap-3 py-5">
                <Mail aria-hidden="true" size={20} className="mt-0.5 shrink-0 text-amber-400" />
                <div className="min-w-0">
                  <h3 className="font-bold">Email</h3>
                  <a href={`mailto:${contactEmail}`} className="mt-1 block break-words text-sm text-amber-300 hover:underline">{contactEmail}</a>
                </div>
              </div>
              <div className="flex items-start gap-3 py-5">
                <Phone aria-hidden="true" size={20} className="mt-0.5 shrink-0 text-amber-400" />
                <div>
                  <h3 className="font-bold">Telepon</h3>
                  <a href="tel:+6281234567890" className="mt-1 block text-sm text-amber-300 hover:underline">+62 812 3456 7890</a>
                </div>
              </div>
            </address>
          </section>
          <section aria-labelledby="contact-message">
            <h2 id="contact-message" className="public-section-title mb-5">Tulis Pesan</h2>
            <form onSubmit={openEmailDraft} className="public-panel space-y-4 p-4 sm:p-6">
              {fields.map(({ name, label, type = 'text', autoComplete, placeholder }) => (
                <label key={name} className="block text-sm font-semibold">
                  {label}
                  <input name={name} type={type} autoComplete={autoComplete} required placeholder={placeholder} className="public-field mt-2 px-3.5 py-2.5 font-normal" />
                </label>
              ))}
              <label className="block text-sm font-semibold">
                Pesan
                <textarea name="message" required rows={5} placeholder="Tulis pesan Anda…" className="public-field mt-2 px-3.5 py-2.5 font-normal" />
              </label>
              <button type="submit" className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#dc2626] px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-red-700">
                <Send size={17} aria-hidden="true" />
                Buka draf email
              </button>
              <p className="text-sm text-zinc-300">Draf akan terbuka di aplikasi email Anda.</p>
            </form>
          </section>
        </div>
        <PublicFooter />
      </div>
    </PublicLayout>
  )
}

export default ContactPage

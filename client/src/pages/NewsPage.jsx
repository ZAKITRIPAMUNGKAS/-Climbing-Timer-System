import { useEffect, useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import DOMPurify from 'dompurify'
import PublicLayout from '../components/PublicLayout'
import { NewsCard, PublicFooter, PublicHero, PublicStatus } from '../components/PublicContent'

function NewsPage() {
  const [searchTerm, setSearchTerm] = useState('')
  const [filterCategory, setFilterCategory] = useState('')
  const [news, setNews] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    const fetchNews = async () => {
      try {
        const response = await fetch('/api/news')
        if (!response.ok) throw new Error('Gagal memuat berita')
        const data = await response.json()
        if (!Array.isArray(data)) throw new Error('Data berita tidak valid')
        setNews(data)
      } catch {
        setError(true)
      } finally {
        setLoading(false)
      }
    }
    fetchNews()
  }, [])

  const articles = useMemo(() => news.map(article => ({
    ...article,
    plainText: DOMPurify.sanitize(article.description || '', { ALLOWED_TAGS: [], RETURN_DOM: true }).textContent.trim()
  })), [news])

  const categories = ['', ...new Set(articles.map(article => article.category).filter(Boolean))]
  const query = searchTerm.trim().toLowerCase()
  const filteredNews = articles.filter(article =>
    (!filterCategory || article.category === filterCategory) &&
    (article.title.toLowerCase().includes(query) || article.plainText.toLowerCase().includes(query))
  )
  const featured = !query && !filterCategory ? filteredNews[0] : null
  const remainingNews = featured ? filteredNews.slice(1) : filteredNews
  const preview = (article) => article.plainText.length > 150
    ? `${article.plainText.slice(0, 150).trimEnd()}…`
    : article.plainText

  return (
    <PublicLayout>
      <div className="public-content font-body">
        <PublicHero
          title="Berita"
          accent="& Artikel"
          description="Kabar terbaru seputar kompetisi, latihan, dan kegiatan FPTI Karanganyar."
        />
        <section className="public-container public-section" aria-labelledby="news-results">
          <div className="public-panel mb-8 flex flex-wrap items-center justify-between gap-4 p-3 sm:p-4">
            <label className="relative block w-full sm:max-w-xs">
              <span className="sr-only">Cari berita</span>
              <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" size={18} />
              <input
                type="search"
                placeholder="Cari berita…"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                className="public-field py-2.5 pl-10 pr-4 text-sm"
              />
            </label>
            <div role="group" aria-label="Kategori berita" className="flex flex-wrap gap-2">
              {categories.map(category => (
                <button
                  key={category}
                  type="button"
                  aria-pressed={filterCategory === category}
                  className="public-filter"
                  onClick={() => setFilterCategory(category)}
                >
                  {category || 'Semua'}
                </button>
              ))}
            </div>
          </div>
          <h2 id="news-results" className="public-section-title mb-5">{featured ? 'Berita Terbaru' : 'Daftar Berita'}</h2>
          {loading && <PublicStatus>Memuat berita…</PublicStatus>}
          {error && <PublicStatus error>Berita gagal dimuat. Muat ulang halaman untuk mencoba lagi.</PublicStatus>}
          {!loading && !error && filteredNews.length === 0 && <PublicStatus>Tidak ada berita yang ditemukan.</PublicStatus>}
          {featured && <NewsCard article={featured} preview={preview(featured)} featured />}
          {remainingNews.length > 0 && (
            <div className={`grid gap-5 sm:grid-cols-2 xl:grid-cols-3 ${featured ? 'mt-5' : ''}`}>
              {remainingNews.map(article => <NewsCard key={article.id} article={article} preview={preview(article)} />)}
            </div>
          )}
        </section>
        <PublicFooter />
      </div>
    </PublicLayout>
  )
}

export default NewsPage

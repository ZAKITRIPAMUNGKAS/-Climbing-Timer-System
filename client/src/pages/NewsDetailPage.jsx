import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { ArrowLeft, Calendar, Facebook, Twitter, MessageCircle, Copy, Check } from 'lucide-react'
import DOMPurify from 'dompurify'
import PublicLayout from '../components/PublicLayout'
import ErrorBoundary from '../components/ErrorBoundary'
import { NewsCard, NewsImage, PublicFooter, PublicStatus } from '../components/PublicContent'
import './NewsDetailPage.css'

function NewsDetailPage() {
  const { id } = useParams()
  const [article, setArticle] = useState(null)
  const [allNews, setAllNews] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [copied, setCopied] = useState(false)

  // Helper function to get image URL
  const getImageUrl = (imagePath) => {
    if (!imagePath) return 'https://fptikaranganyar.my.id/logo.jpeg'
    
    const baseUrl = 'https://fptikaranganyar.my.id'
    if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
      return imagePath
    } else if (imagePath.startsWith('/')) {
      return `${baseUrl}${imagePath}`
    } else {
      return `${baseUrl}/uploads/${imagePath}`
    }
  }

  // Helper function to sanitize HTML content
  const sanitizeHtml = (html) => {
    if (!html) return ''
    
    try {
      // Configure DOMPurify to allow safe HTML tags and attributes
      const config = {
        ALLOWED_TAGS: [
          'p', 'br', 'strong', 'em', 'u', 's', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
          'ul', 'ol', 'li', 'a', 'img', 'blockquote', 'div', 'span',
          'table', 'thead', 'tbody', 'tr', 'td', 'th'
        ],
        ALLOWED_ATTR: [
          'href', 'title', 'alt', 'src', 'class', 'style', 'target', 'rel'
        ],
        ALLOW_DATA_ATTR: false,
        ALLOW_UNKNOWN_PROTOCOLS: false
      }
      
      // Sanitize the HTML
      const sanitized = DOMPurify.sanitize(html, config)
      
      // Additional cleanup: remove any remaining script tags and event handlers
      return sanitized
        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
        .replace(/on\w+="[^"]*"/gi, '')
        .replace(/on\w+='[^']*'/gi, '')
        .replace(/javascript:/gi, '')
    } catch (error) {
      console.error('Error sanitizing HTML:', error)
      // If sanitization fails, return plain text
      return html.replace(/<[^>]*>/g, '')
    }
  }

  useEffect(() => {
    const controller = new AbortController()
    const options = { signal: controller.signal }

    setArticle(null)
    setAllNews([])
    setError(null)
    setCopied(false)
    setLoading(true)

    fetch(`/api/news/${id}`, options)
      .then(async (response) => {
        if (response.status === 404) throw new Error('Berita tidak ditemukan.')
        if (!response.ok) throw new Error('Artikel gagal dimuat.')
        const data = await response.json()
        if (!controller.signal.aborted) setArticle(data)
      })
      .catch((error) => {
        if (!controller.signal.aborted) setError(error.message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    fetch('/api/news', options)
      .then(response => response.ok ? response.json() : [])
      .then(data => {
        if (!controller.signal.aborted && Array.isArray(data)) {
          setAllNews(data.filter(item => String(item.id) !== id).slice(0, 3))
        }
      })
      .catch(() => {})

    return () => controller.abort()
  }, [id])

  const handleShare = async (platform) => {
    const articleUrl = `${window.location.origin}/berita/${article.id}`
    const shareText = article.title

    switch (platform) {
      case 'facebook':
        window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(articleUrl)}`, '_blank')
        break
      case 'twitter':
        window.open(`https://twitter.com/intent/tweet?url=${encodeURIComponent(articleUrl)}&text=${encodeURIComponent(shareText)}`, '_blank')
        break
      case 'whatsapp':
        window.open(`https://wa.me/?text=${encodeURIComponent(shareText + ' ' + articleUrl)}`, '_blank')
        break
      case 'copy':
        try {
          await navigator.clipboard.writeText(articleUrl)
          setCopied(true)
          setTimeout(() => setCopied(false), 2000)
        } catch (err) {
          // Fallback for older browsers
          const textArea = document.createElement('textarea')
          textArea.value = articleUrl
          document.body.appendChild(textArea)
          textArea.select()
          document.execCommand('copy')
          document.body.removeChild(textArea)
          setCopied(true)
          setTimeout(() => setCopied(false), 2000)
        }
        break
      default:
        if (navigator.share) {
          try {
            await navigator.share({
              title: shareText,
              text: article.description?.replace(/<[^>]*>/g, '').substring(0, 200) || '',
              url: articleUrl
            })
          } catch (err) {
            // User cancelled or error
          }
        }
    }
  }

  const baseUrl = 'https://fptikaranganyar.my.id'
  const articleUrl = article ? `${baseUrl}/berita/${article.id}` : ''
  const imageUrl = getImageUrl(article?.image)
  const description = article?.description?.replace(/<[^>]*>/g, '').slice(0, 200) || 'Berita dari FPTI Karanganyar'
  const shareOptions = [
    { platform: 'facebook', label: 'Bagikan di Facebook', icon: Facebook },
    { platform: 'twitter', label: 'Bagikan di X', icon: Twitter },
    { platform: 'whatsapp', label: 'Bagikan lewat WhatsApp', icon: MessageCircle },
    { platform: 'copy', label: copied ? 'Tautan tersalin' : 'Salin tautan', icon: copied ? Check : Copy }
  ]

  return (
    <ErrorBoundary>
      <PublicLayout>
        <div className="public-content pt-24 font-body">
          <div className="public-container">
            <Link to="/berita" className="mb-7 inline-flex items-center gap-2 rounded-md text-sm font-bold text-amber-300 hover:text-amber-200">
              <ArrowLeft size={17} aria-hidden="true" />
              Kembali ke Berita
            </Link>
          </div>
          {loading ? (
            <div className="public-container pb-10"><PublicStatus>Memuat artikel?</PublicStatus></div>
          ) : error || !article ? (
            <div className="public-container pb-10"><PublicStatus error>{error || 'Berita tidak ditemukan.'}</PublicStatus></div>
          ) : (
            <>
              <Helmet>
                <title>{article.title} - FPTI Karanganyar</title>
                <meta name="description" content={description} />
                <meta property="og:type" content="article" />
                <meta property="og:url" content={articleUrl} />
                <meta property="og:title" content={article.title} />
                <meta property="og:description" content={description} />
                <meta property="og:image" content={imageUrl} />
                <meta property="og:image:secure_url" content={imageUrl} />
                <meta property="og:image:type" content="image/jpeg" />
                <meta property="og:site_name" content="FPTI Karanganyar" />
                <meta property="og:locale" content="id_ID" />
                <meta name="twitter:card" content="summary_large_image" />
                <meta name="twitter:url" content={articleUrl} />
                <meta name="twitter:title" content={article.title} />
                <meta name="twitter:description" content={description} />
                <meta name="twitter:image" content={imageUrl} />
                {article.date && <meta property="article:published_time" content={article.date} />}
              </Helmet>
              <article className="public-container pb-12">
                <div className="mx-auto max-w-4xl">
                  <header>
                    <div className="mb-4 flex flex-wrap items-center gap-3 text-sm text-zinc-300">
                      {article.category && <span className="public-tag">{article.category}</span>}
                      {article.date && <span className="inline-flex items-center gap-2"><Calendar size={15} aria-hidden="true" />{article.date}</span>}
                    </div>
                    <h1 className="public-title">{article.title}</h1>
                    <div className="my-6 flex flex-wrap items-center gap-2 border-y border-white/10 py-3 sm:gap-3">
                      <span className="mr-1 text-sm font-semibold text-zinc-300">Bagikan</span>
                      {shareOptions.map(({ platform, label, icon: Icon }) => (
                        <button
                          key={platform}
                          type="button"
                          onClick={() => handleShare(platform)}
                          aria-label={label}
                          title={label}
                          className="public-filter public-icon-button grid h-10 w-10 place-items-center"
                        >
                          <Icon size={17} aria-hidden="true" />
                        </button>
                      ))}
                      <span className="sr-only" role="status">{copied && 'Tautan tersalin'}</span>
                    </div>
                  </header>
                  {article.image && (
                    <NewsImage
                      src={article.image}
                      alt={article.title}
                      className="mb-8 max-h-[600px] w-full rounded-2xl border border-white/10 bg-[#15161b] object-contain"
                    />
                  )}
                  <div className="article-content">
                    <div
                      className="article-content-inner mx-auto max-w-[68ch] break-words"
                      dangerouslySetInnerHTML={{ __html: sanitizeHtml(article.description || '<p>Tidak ada konten yang tersedia.</p>') }}
                    />
                  </div>
                </div>
              </article>
              {allNews.length > 0 && (
                <section className="public-section border-t border-white/10" aria-labelledby="related-news">
                  <div className="public-container">
                    <h2 id="related-news" className="public-section-title mb-5">Berita Lainnya</h2>
                    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                      {allNews.map(item => <NewsCard key={item.id} article={item} />)}
                    </div>
                  </div>
                </section>
              )}
            </>
          )}
          <PublicFooter />
        </div>
      </PublicLayout>
    </ErrorBoundary>
  )
}

export default NewsDetailPage

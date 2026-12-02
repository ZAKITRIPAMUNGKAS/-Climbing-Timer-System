import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import './PublicContent.css'

export function PublicHero({ title, accent, description, image = '/hero-landing.jpg' }) {
  return (
    <header className="public-hero" style={{ '--public-hero-image': `url("${image}")` }}>
      <div className="public-container">
        <h1 className="public-title">
          {title}{accent && <span> {accent}</span>}
        </h1>
        <p>{description}</p>
      </div>
    </header>
  )
}

export function PublicFooter() {
  return (
    <footer className="public-footer">
      <div className="public-container flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
        <Link to="/" className="inline-flex items-center gap-3 font-heading text-sm font-extrabold text-white">
          <img src="/logo.jpeg" alt="" width="36" height="36" className="rounded-full bg-white p-1 ring-1 ring-amber-400/50" />
          <span>FPTI <span className="text-amber-400">Karanganyar</span></span>
        </Link>
        <small>© {new Date().getFullYear()} FPTI Karanganyar</small>
      </div>
    </footer>
  )
}

export function PublicStatus({ children, error = false }) {
  return <p role={error ? 'alert' : 'status'} className="public-status">{children}</p>
}

export function NewsImage({ src, alt = '', ...props }) {
  const fallback = '/hero-landing.jpg'
  return (
    <img
      src={src || fallback}
      alt={src ? alt : ''}
      onError={(event) => {
        const image = event.currentTarget
        if (image.getAttribute('src') === fallback) return
        image.alt = ''
        image.src = fallback
      }}
      {...props}
    />
  )
}

export function NewsCard({ article, preview, featured = false }) {
  return (
    <article className={`news-card ${featured ? 'news-card--featured' : ''}`}>
      <Link to={`/berita/${article.id}`} className="news-card__link">
        <div className="news-card__image">
          <NewsImage src={article.image} loading={featured ? 'eager' : 'lazy'} />
        </div>
        <div className="news-card__body">
          <div className="news-card__meta">
            {article.category && <span className="public-tag">{article.category}</span>}
            {article.date && <span>{article.date}</span>}
          </div>
          <h3>{article.title}</h3>
          {preview && <p className="line-clamp-3">{preview}</p>}
          <span className="news-card__action" aria-hidden="true">Baca artikel <ArrowUpRight size={16} /></span>
        </div>
      </Link>
    </article>
  )
}

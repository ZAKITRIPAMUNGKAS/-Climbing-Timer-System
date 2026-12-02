import { useEffect } from 'react'
import { useSearchParams, useLocation } from 'react-router-dom'

/**
 * OverlayLayout Component for OBS Browser Source
 * 
 * Features:
 * - Transparent background (crucial for OBS)
 * - No navbar, footer, or padding
 * - High readability fonts with text-shadow
 * - Green screen support via ?chroma=true query param
 */
function OverlayLayout({ children }) {
  // Get search params - use location as fallback if Router context not ready
  const location = useLocation()
  const [searchParams] = useSearchParams()
  
  // Fallback to location.search if searchParams is not available
  const getParam = (key) => {
    try {
      return searchParams.get(key) || new URLSearchParams(location.search).get(key)
    } catch (error) {
      console.error('[OVERLAY] Error getting param in OverlayLayout:', key, error)
      return new URLSearchParams(location.search).get(key)
    }
  }
  
  const chromaKey = getParam('chroma') === 'true'

  useEffect(() => {
    // Apply overlay-specific styles to html and body
    const html = document.documentElement
    const body = document.body

    // Set transparent background
    html.style.backgroundColor = chromaKey ? '#00FF00' : 'transparent'
    body.style.backgroundColor = chromaKey ? '#00FF00' : 'transparent'
    html.style.overflow = 'hidden'
    body.style.overflow = 'hidden'

    // Cleanup on unmount
    return () => {
      html.style.backgroundColor = ''
      body.style.backgroundColor = ''
      html.style.overflow = ''
      body.style.overflow = ''
    }
  }, [chromaKey])

  return (
    <div 
      className="overlay-container"
      style={{
        backgroundColor: chromaKey ? '#00FF00' : 'transparent',
        width: '100vw',
        height: '100vh',
        overflow: 'hidden',
        position: 'fixed',
        top: 0,
        left: 0,
        margin: 0,
        padding: 0,
      }}
    >
      {children}
    </div>
  )
}

export default OverlayLayout


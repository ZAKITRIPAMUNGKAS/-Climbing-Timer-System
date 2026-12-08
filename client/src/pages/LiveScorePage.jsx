import { useState, useEffect, useRef } from 'react'
import { io } from '../utils/realtimeSocket'
import { Link } from 'react-router-dom'
import { Activity, ArrowLeft, ArrowUpRight, BarChart3, CalendarDays, Download, FileText, Grid2X2, Info, MapPin, Monitor, Mountain, PieChart, Radio, Search, Trophy, Users } from 'lucide-react'
import LeaderboardCard from '../components/LeaderboardCard'
import PublicLayout from '../components/PublicLayout'
import LeaderboardSkeleton from '../components/LeaderboardSkeleton'
import { generateStartListPDF, generateOfficialResultPDF } from '../utils/pdfExport'
import './LiveScorePage.css'

function LiveScorePage() {
  const [competition, setCompetition] = useState(null)
  const [leaderboard, setLeaderboard] = useState([])
  const [climbers, setClimbers] = useState([]) // For Start List PDF
  const [searchQuery, setSearchQuery] = useState('')
  const [view, setView] = useState('standings')
  const [loading, setLoading] = useState(true)
  const [isUpdating, setIsUpdating] = useState(false) // Indicator for real-time updates
  const [currentClimber, setCurrentClimber] = useState(null) // Current climber data
  const [currentClimberScore, setCurrentClimberScore] = useState(null) // Latest score for current climber
  // Round is determined automatically from competition.round
  const socketRef = useRef(null)

  useEffect(() => {
    // Get competition ID from URL params
    const urlParams = new URLSearchParams(window.location.search)
    const competitionId = urlParams.get('competition')

    if (!competitionId) {
      // Redirect to selector if no competition ID
      window.location.href = '/live-score-selector'
      return
    }

    const compId = parseInt(competitionId)

    // Initialize socket connection
    socketRef.current = io()

    // Listen for score updates from judge interface
    socketRef.current.on('score-updated', (data) => {
      console.log('[LIVE SCORE] Score updated from judge interface:', data)
      // Refresh leaderboard when score is updated (check by competition_id)
      if (data.competition_id === compId) {
        console.log('[LIVE SCORE] Refreshing leaderboard for competition:', compId)
        fetchLeaderboard(compId)
        // Update current climber when score is updated
        if (data.climber_id) {
          fetchCurrentClimber(compId, data.climber_id, data.boulder_number)
        }
      }
    })

    // Fetch competition by ID
    fetchCompetition(compId)

    return () => {
      if (socketRef.current) {
        socketRef.current.off('score-updated')
        socketRef.current.close()
      }
    }
  }, [])

  useEffect(() => {
    if (competition) {
      fetchLeaderboard(competition.id)
      fetchClimbers(competition.id)
      // Fetch initial current climber (first climber or most recent)
      fetchInitialCurrentClimber(competition.id)
    }
  }, [competition])

  const fetchClimbers = async (competitionId) => {
    try {
      const response = await fetch(`/api/competitions/${competitionId}/climbers`)
      if (response.ok) {
        const data = await response.json()
        setClimbers(data)
      }
    } catch (error) {
      console.error('Error fetching climbers:', error)
    }
  }

  const handleExportStartList = async () => {
    if (climbers.length === 0) {
      alert('Tidak ada atlet yang tersedia untuk Start List')
      return
    }
    const round = competition.round === 'final' ? 'Final' : competition.round === 'semifinal' ? 'Semifinal' : 'Qualification'
    try {
      await generateStartListPDF(climbers, competition, round)
    } catch (error) {
      console.error('Error generating PDF:', error)
      alert('Error saat generate PDF. Silakan coba lagi.')
    }
  }

  const handleExportResultList = async () => {
    if (leaderboard.length === 0) {
      alert('Tidak ada hasil yang tersedia untuk Result List')
      return
    }
    
    // Get round for display from competition.round (automatically determined)
    const round = competition?.round || 'qualification'
    const roundDisplay = round === 'qualification' ? 'Kualifikasi' : 
                         round === 'semifinal' ? 'Semifinal' : 
                         round === 'final' ? 'Final' : 'Kualifikasi'
    
    // Format date from competition or use current date
    let eventDate = new Date().toLocaleDateString('id-ID', { 
      day: '2-digit', 
      month: 'long', 
      year: 'numeric' 
    })
    if (competition?.event_date) {
      const dateObj = new Date(competition.event_date)
      eventDate = dateObj.toLocaleDateString('id-ID', { 
        day: '2-digit', 
        month: 'long', 
        year: 'numeric' 
      })
    }
    
    // Use Official Result PDF (FPTI Format) - now async to load logo
    try {
      await generateOfficialResultPDF(
        leaderboard,
        competition,
        round, // Use round from competition or selectedRound
        competition?.type === 'boulder' ? 'Boulder' : 'Speed', // categoryType
        {
          eventName: competition?.name || 'PORPROV TAHUN 2025',
          location: competition?.location || 'Karanganyar',
          date: eventDate,
          categoryName: `${roundDisplay} ${competition?.type === 'boulder' ? 'Boulder' : 'Speed'} Perorangan`,
          cutoffRank: 8
        }
      )
    } catch (error) {
      console.error('Error generating PDF:', error)
      alert('Error saat generate PDF. Silakan coba lagi.')
    }
  }

  const fetchCompetition = async (competitionId) => {
    try {
      const response = await fetch(`/api/competitions/${competitionId}`)
      if (response.ok) {
        const data = await response.json()
        // LiveScorePage is specifically for boulder competitions, so add type
        setCompetition({ ...data, type: 'boulder' })
      } else {
        setLoading(false)
      }
    } catch (error) {
      console.error('Error fetching competition:', error)
      setLoading(false)
    }
  }

  const fetchLeaderboard = async (competitionId = null) => {
    const compId = competitionId || competition?.id
    if (!compId) return

    try {
      setIsUpdating(true)
      const response = await fetch(`/api/competitions/${compId}/leaderboard`)
      if (response.ok) {
        const data = await response.json()
        setLeaderboard(data)
        // Reset updating indicator after a short delay
        setTimeout(() => setIsUpdating(false), 1000)
      } else {
        setIsUpdating(false)
      }
    } catch (error) {
      console.error('Error fetching leaderboard:', error)
      setIsUpdating(false)
    } finally {
      setLoading(false)
    }
  }

  // Fetch current climber when score is updated
  const fetchCurrentClimber = async (compId, climberId, boulderNumber) => {
    try {
      // Fetch climber data
      const climberResponse = await fetch(`/api/competitions/${compId}/climbers`)
      if (climberResponse.ok) {
        const climbers = await climberResponse.json()
        const climber = climbers.find(c => c.id === climberId)
        if (climber) {
          setCurrentClimber(climber)
          
          // Get from leaderboard (which has formatted scores)
          const leaderboardResponse = await fetch(`/api/competitions/${compId}/leaderboard`)
          if (leaderboardResponse.ok) {
            const leaderboardData = await leaderboardResponse.json()
            const climberData = leaderboardData.find(c => c.id === climberId)
            if (climberData && climberData.scores) {
              // Find the specific boulder or get the latest one
              let targetScore = null
              if (boulderNumber) {
                targetScore = climberData.scores.find(s => 
                  (s.boulder_number === parseInt(boulderNumber) || s.boulder_number === boulderNumber) &&
                  (s.topAttempts > 0 || s.zoneAttempts > 0)
                )
              }
              
              // If not found by boulder number, get the latest score
              if (!targetScore) {
                const scores = climberData.scores.filter(s => s.topAttempts > 0 || s.zoneAttempts > 0)
                if (scores.length > 0) {
                  targetScore = scores[scores.length - 1]
                }
              }
              
              if (targetScore) {
                setCurrentClimberScore({
                  boulder_number: targetScore.boulder_number || 1,
                  topAttempts: targetScore.topAttempts || 0,
                  zoneAttempts: targetScore.zoneAttempts || 0,
                  reached_top: targetScore.isTop || false,
                  reached_zone: targetScore.isZone || false
                })
              }
            }
          }
        }
      }
    } catch (error) {
      console.error('Error fetching current climber:', error)
    }
  }

  // Fetch initial current climber (most recent or first)
  const fetchInitialCurrentClimber = async (compId) => {
    try {
      const leaderboardResponse = await fetch(`/api/competitions/${compId}/leaderboard`)
      if (leaderboardResponse.ok) {
        const leaderboardData = await leaderboardResponse.json()
        // Find climber with most recent activity (has scores)
        const climberWithScores = leaderboardData.find(c => 
          c.scores && c.scores.some(s => s.topAttempts > 0 || s.zoneAttempts > 0)
        )
        
        if (climberWithScores) {
          const climberResponse = await fetch(`/api/competitions/${compId}/climbers`)
          if (climberResponse.ok) {
            const climbers = await climberResponse.json()
            const climber = climbers.find(c => c.id === climberWithScores.id)
            if (climber) {
              setCurrentClimber(climber)
              // Get latest score
              const scores = climberWithScores.scores.filter(s => s.topAttempts > 0 || s.zoneAttempts > 0)
              if (scores.length > 0) {
                const latestScore = scores[scores.length - 1]
                setCurrentClimberScore({
                  boulder_number: latestScore.boulder_number || scores.length,
                  topAttempts: latestScore.topAttempts || 0,
                  zoneAttempts: latestScore.zoneAttempts || 0,
                  reached_top: latestScore.isTop || false,
                  reached_zone: latestScore.isZone || false
                })
              }
            }
          }
        }
      }
    } catch (error) {
      console.error('Error fetching initial current climber:', error)
    }
  }

  // --- RENDER HELPERS ---

  if (loading) {
    return (
      <PublicLayout>
        <LeaderboardSkeleton
          title="Memuat Klasemen Boulder"
          subtitle="Menghubungkan data skor real-time..."
          rows={8}
        />
      </PublicLayout>
    )
  }

  if (!competition) {
    return (
      <PublicLayout>
        <div className="min-h-screen bg-[#050505] text-zinc-200 flex items-center justify-center">
          <div className="text-center max-w-md mx-auto px-6">
            <div className="bg-[#121212] rounded-none border border-zinc-800 p-10 shadow-2xl">
              <Trophy className="mx-auto mb-6 text-[#FFB800]" size={48} />
              <div className="text-2xl font-bold mb-4 text-zinc-100 uppercase tracking-wider">No Active Competition</div>
              <p className="text-zinc-500 mb-8 font-light">Please contact the administrator to create a competition.</p>
              <Link
                to="/"
                className="inline-flex items-center gap-2 px-8 py-3 bg-[#FFB800] text-black font-bold uppercase tracking-wider hover:bg-[#ffc933] transition-all duration-200"
              >
                <ArrowLeft size={18} />
                Back Home
              </Link>
            </div>
          </div>
        </div>
      </PublicLayout>
    )
  }

  const roundLabel = { final: 'Final', semifinal: 'Semifinal' }[competition.round] ?? 'Kualifikasi'
  const date = competition.event_date && new Date(competition.event_date)
  const dateLabel = date && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' })
    : null
  const participantCount = climbers.length || leaderboard.length
  const boulderCount = competition.total_boulders ?? leaderboard[0]?.scores?.length ?? 0
  const winnerCount = competition.status !== 'active' && leaderboard[0]?.totalScore > 0 ? 1 : 0
  const photos = new Map(climbers.map((climber) => [climber.id, climber.photo]))
  const isRecap = view === 'attempts'
  const query = searchQuery.trim().toLowerCase()
  const filteredLeaderboard = query ? leaderboard.filter((climber) =>
    climber.name?.toLowerCase().includes(query) ||
    climber.team?.toLowerCase().includes(query) ||
    climber.bib_number?.toString().includes(query)
  ) : leaderboard

  return (
    <PublicLayout>
      <div className="boulder-live">
        <header className="boulder-live__hero">
          <div className="boulder-live__hero-inner">
            <p className="boulder-live__eyebrow">Kompetisi Boulder</p>
            <h1>Boulder <em>{roundLabel}</em></h1>
            <p className="boulder-live__subtitle">{competition.name}</p>
            <ul className="boulder-live__meta">
              {dateLabel && <li><CalendarDays size={15} />{dateLabel}</li>}
              {competition.location && <li><MapPin size={15} />{competition.location}</li>}
              <li><Users size={15} />{participantCount} Peserta</li>
              {competition.status === 'active' ? (
                <li className="boulder-live__on-air"><Radio size={15} />Live Scoring</li>
              ) : (
                <li><Radio size={15} />Selesai</li>
              )}
            </ul>
          </div>
        </header>

        <div className="boulder-live__content">
          <div className="boulder-live__navigation">
            <div className="boulder-live__views" role="group" aria-label="Tampilan skor">
              {[
                { id: 'standings', label: 'Klasemen', Icon: BarChart3 },
                { id: 'statistics', label: 'Statistik', Icon: PieChart },
                { id: 'attempts', label: 'Rekap Percobaan', Icon: Grid2X2 }
              ].map(({ id, label, Icon }) => (
                <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}>
                  <Icon size={17} aria-hidden="true" />{label}
                </button>
              ))}
            </div>
            <Link to="/live-score-selector" className="boulder-live__round" aria-label={`Pilih kompetisi, saat ini Boulder ${roundLabel}`}>
              <Mountain size={16} aria-hidden="true" />Boulder {roundLabel}<ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </div>

          <div className="boulder-live__toolbar">
            {view !== 'statistics' && (
              <label className="boulder-live__search">
                <Search size={16} aria-hidden="true" />
                <input type="search" aria-label="Cari atlet, klub, atau nomor dada" placeholder="Cari atlet, klub, atau nomor dada" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} />
              </label>
            )}
            <div className="boulder-live__actions">
              <Link to={`/big-screen/${competition.id}`} target="_blank" rel="noopener noreferrer"><Monitor size={15} />Big Screen</Link>
              <button type="button" onClick={handleExportStartList}><FileText size={15} />Start List</button>
              <button type="button" onClick={handleExportResultList}><Download size={15} />Hasil PDF</button>
            </div>
          </div>

          <div className="sr-only" role="status">{isUpdating ? 'Memperbarui skor' : ''}</div>

          {view !== 'statistics' && (
            <div className="boulder-live__leaderboard">
              <table className="boulder-live__table" role="table">
                <caption className="sr-only">{isRecap ? 'Rekap Percobaan' : 'Klasemen'} Boulder {roundLabel}</caption>
                <thead role="rowgroup">
                  <tr role="row">
                    <th role="columnheader" scope="col">#</th>
                    <th role="columnheader" scope="col">Atlet</th>
                    <th role="columnheader" scope="col">{boulderCount > 1 ? `Boulder (1–${boulderCount})` : 'Boulder'}</th>
                    <th role="columnheader" scope="col">Top / Zone</th>
                    <th role="columnheader" scope="col">Skor</th>
                  </tr>
                </thead>
                <tbody role="rowgroup">
                  {filteredLeaderboard.map((climber) => (
                    <LeaderboardCard key={climber.id} climber={climber} photo={photos.get(climber.id)} showAttempts={isRecap} />
                  ))}
                </tbody>
              </table>
              {filteredLeaderboard.length === 0 && (
                <div className="boulder-live__empty">
                  <p>{searchQuery.trim() ? 'Atlet tidak ditemukan.' : 'Belum ada skor yang tersedia.'}</p>
                  {searchQuery.trim() && <button type="button" onClick={() => setSearchQuery('')}>Hapus pencarian</button>}
                </div>
              )}
            </div>
          )}

          <div className="boulder-live__panels">
            <section className="boulder-live__panel">
              <h2>Statistik Babak {roundLabel}</h2>
              <dl className="boulder-live__stats">
                <div><Users size={26} aria-hidden="true" /><dt>Peserta</dt><dd>{participantCount}</dd></div>
                <div><Mountain size={26} aria-hidden="true" /><dt>Boulder</dt><dd>{boulderCount}</dd></div>
                <div><Trophy size={26} aria-hidden="true" /><dt>Pemenang</dt><dd>{winnerCount}</dd></div>
              </dl>
              {view === 'statistics' && leaderboard.length > 0 && (
                <dl className="boulder-live__stats boulder-live__stats--additional">
                  <div><Activity size={26} aria-hidden="true" /><dt>Skor tertinggi</dt><dd>{leaderboard[0].totalScore.toFixed(1)}</dd></div>
                  <div><BarChart3 size={26} aria-hidden="true" /><dt>Atlet dengan poin</dt><dd>{leaderboard.filter((climber) => climber.totalScore > 0).length}</dd></div>
                </dl>
              )}
            </section>
            <section className="boulder-live__panel boulder-live__panel--rules">
              <h2>Ketentuan Skor <Info size={18} aria-hidden="true" /></h2>
              <ul>
                <li>Top (T) bernilai 25,0 poin dan Zone (Z) bernilai 10,0 poin.</li>
                <li>Setiap percobaan tambahan mengurangi 0,1 poin.</li>
                <li>Jika Top tercapai, poin Zone di rute itu tidak ditambahkan.</li>
                <li>Peringkat diurutkan berdasarkan total poin seluruh boulder.</li>
              </ul>
            </section>
          </div>
        </div>
      </div>
    </PublicLayout>
  )
}

export default LiveScorePage

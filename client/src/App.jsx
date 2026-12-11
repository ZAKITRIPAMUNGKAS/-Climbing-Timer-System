import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import { lazy, Suspense } from 'react'
import { MotionConfig } from 'framer-motion'
import PublicLayout from './components/PublicLayout'
import DashboardLayout from './components/DashboardLayout'
import ProtectedRoute from './components/ProtectedRoute'
import { ScrollToTop } from './components/PageTransition'

// Lazy load pages untuk code splitting dan mengurangi initial bundle size
const LandingPage = lazy(() => import('./pages/LandingPage'))
const AboutPage = lazy(() => import('./pages/AboutPage'))
const AthletesPage = lazy(() => import('./pages/AthletesPage'))
const SchedulePage = lazy(() => import('./pages/SchedulePage'))
const NewsPage = lazy(() => import('./pages/NewsPage'))
const NewsDetailPage = lazy(() => import('./pages/NewsDetailPage'))
const ContactPage = lazy(() => import('./pages/ContactPage'))
const LiveScorePage = lazy(() => import('./pages/LiveScorePage'))
const SpeedScorePage = lazy(() => import('./pages/SpeedScorePage'))
const LiveScoreSelectorPage = lazy(() => import('./pages/LiveScoreSelectorPage'))
const BigScreenPage = lazy(() => import('./pages/BigScreenPage'))
const LoginPage = lazy(() => import('./pages/LoginPage'))
const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const AthletesManagementPage = lazy(() => import('./pages/AthletesManagementPage'))
const CompetitionsManagementPage = lazy(() => import('./pages/CompetitionsManagementPage'))
const UsersManagementPage = lazy(() => import('./pages/UsersManagementPage'))
const JudgeInterfacePage = lazy(() => import('./pages/JudgeInterfacePage'))
const BoulderRouteJudgingPage = lazy(() => import('./pages/BoulderRouteJudgingPage'))
const SchedulesManagementPage = lazy(() => import('./pages/SchedulesManagementPage'))
const NewsManagementPage = lazy(() => import('./pages/NewsManagementPage'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))
const ClimbersPhotoManagementPage = lazy(() => import('./pages/ClimbersPhotoManagementPage'))
const ClimbersManagementPage = lazy(() => import('./pages/ClimbersManagementPage'))
const SpeedOverlay = lazy(() => import('./pages/SpeedOverlay'))
const SpeedLeaderboardOverlay = lazy(() => import('./pages/SpeedLeaderboardOverlay'))
const BoulderCurrentOverlay = lazy(() => import('./pages/BoulderCurrentOverlay'))
const BoulderTimerOverlay = lazy(() => import('./pages/BoulderTimerOverlay'))
const BoulderLeaderboardOverlay = lazy(() => import('./pages/BoulderLeaderboardOverlay'))
const MasterStageOverlay = lazy(() => import('./pages/MasterStageOverlay'))
const BroadcastControlPage = lazy(() => import('./pages/BroadcastControlPage'))
const BroadcastIntroSettingsPage = lazy(() => import('./pages/BroadcastIntroSettingsPage'))
const BroadcastLutPage = lazy(() => import('./pages/BroadcastLutPage'))

import './App.css'

// Loading component untuk suspense fallback
const PageLoader = () => (
  <div className="flex items-center justify-center min-h-screen">
    <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
  </div>
)

function App() {
  return (
    <MotionConfig reducedMotion="user">
      <Router
        future={{
          v7_startTransition: true,
          v7_relativeSplatPath: true,
        }}
      >
        <ScrollToTop />
        <Suspense fallback={<PageLoader />}>
          <Routes>
          {/* Public Routes (Navbar stays mounted across page transitions) */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<LandingPage />} />
            <Route path="/tentang" element={<AboutPage />} />
            <Route path="/atlet" element={<AthletesPage />} />
            <Route path="/jadwal" element={<SchedulePage />} />
            <Route path="/berita" element={<NewsPage />} />
            <Route path="/berita/:id" element={<NewsDetailPage />} />
            <Route path="/kontak" element={<ContactPage />} />
            <Route path="/live-score-selector" element={<LiveScoreSelectorPage />} />
            <Route path="/live-score" element={<LiveScorePage />} />
            <Route path="/speed-score" element={<SpeedScorePage />} />
            <Route path="*" element={<LandingPage />} />
          </Route>

          <Route path="/big-screen/:competitionId" element={<BigScreenPage />} />

          {/* OBS Overlay Routes */}
          <Route path="/overlay/stage" element={<MasterStageOverlay />} />
          <Route path="/overlay/speed-lower-third" element={<SpeedOverlay />} />
          <Route path="/overlay/speed-leaderboard" element={<SpeedLeaderboardOverlay />} />
          <Route path="/overlay/boulder-current" element={<BoulderCurrentOverlay />} />
          <Route path="/overlay/boulder-timer" element={<BoulderTimerOverlay />} />
          <Route path="/overlay/boulder-leaderboard" element={<BoulderLeaderboardOverlay />} />

          {/* Auth Routes */}
          <Route path="/login" element={<LoginPage />} />

          {/* Protected Dashboard Routes (Sidebar & Header stay mounted across transitions) */}
          <Route
            element={
              <ProtectedRoute>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/dashboard/competitions" element={<CompetitionsManagementPage />} />
            <Route path="/dashboard/broadcast-control" element={<BroadcastControlPage />} />
            <Route path="/dashboard/broadcast-intro" element={<BroadcastIntroSettingsPage />} />
            <Route path="/dashboard/broadcast-luts" element={<BroadcastLutPage />} />
            <Route path="/dashboard/athletes" element={<AthletesManagementPage />} />
            <Route path="/dashboard/climbers" element={<ClimbersManagementPage />} />
            <Route path="/dashboard/users" element={<UsersManagementPage />} />
            <Route path="/dashboard/judge-interface" element={<JudgeInterfacePage />} />
            <Route path="/dashboard/schedules" element={<SchedulesManagementPage />} />
            <Route path="/dashboard/news" element={<NewsManagementPage />} />
            <Route path="/dashboard/settings" element={<SettingsPage />} />
          </Route>

          {/* Fullscreen Judge Interface (No Sidebar) */}
          <Route
            path="/judge-interface-fullscreen"
            element={
              <ProtectedRoute>
                <JudgeInterfacePage />
              </ProtectedRoute>
            }
          />
          {/* Boulder Route Judging Page - Mobile Optimized */}
          <Route
            path="/judge-interface/boulder/:competitionId/route/:routeNumber"
            element={
              <ProtectedRoute>
                <BoulderRouteJudgingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/competitions/:competitionId/climbers-photos"
            element={
              <ProtectedRoute>
                <ClimbersPhotoManagementPage />
              </ProtectedRoute>
            }
          />
          </Routes>
        </Suspense>
      </Router>
    </MotionConfig>
  )
}

export default App


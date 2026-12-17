import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { BuddyProvider } from './context/BuddyContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import BuddyToastOverlay from './components/BuddyToastOverlay';
import ProtectedRoute from './components/ProtectedRoute';
import LandingPage from './pages/LandingPage';
import RegisterPage from './pages/RegisterPage';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import BuddiesPage from './pages/BuddiesPage';
import InviteJoinPage from './pages/InviteJoinPage';
import RoomPage from './pages/RoomPage';
import HistoryPage from './pages/HistoryPage';
import SoloWatchPage from './pages/SoloWatchPage';
import ProfilePage from './pages/ProfilePage';

function AppShell() {
  const location = useLocation();
  const isTheaterRoom = location.pathname.startsWith('/room/');

  return (
    <div className="relative flex min-h-screen flex-col bg-[#02040a] text-slate-100">
      {/* Global Electric-Blue Atmospheric Energy Canvas */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      >
        <div className="absolute -left-40 top-0 h-[540px] w-[540px] rounded-full bg-blue-600/14 blur-[140px]" />
        <div className="absolute -right-40 top-1/4 h-[520px] w-[520px] rounded-full bg-cyan-500/12 blur-[140px]" />
        <div className="absolute bottom-0 left-1/3 h-[440px] w-[440px] rounded-full bg-indigo-600/12 blur-[140px]" />
        <div className="cyber-grid absolute inset-0 opacity-40" />
      </div>

      <Navbar />
      <BuddyToastOverlay />

      <main className="flex-1">
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/join/:inviteToken" element={<InviteJoinPage />} />

          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/buddies"
            element={
              <ProtectedRoute>
                <BuddiesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/room/:roomId"
            element={
              <ProtectedRoute>
                <RoomPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/history"
            element={
              <ProtectedRoute>
                <HistoryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/watch/:videoId"
            element={
              <ProtectedRoute>
                <SoloWatchPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      {!isTheaterRoom && <Footer />}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <BuddyProvider>
          <AppShell />
        </BuddyProvider>
      </BrowserRouter>
    </AuthProvider>
  );
}

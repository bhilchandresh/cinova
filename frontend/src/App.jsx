import { useEffect, useRef } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { BuddyProvider } from './context/BuddyContext';
import { NotificationProvider } from './context/NotificationContext';
import { CallProvider } from './context/CallContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import BuddyToastOverlay from './components/BuddyToastOverlay';
import CallOverlay from './components/CallOverlay';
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
  const currentPathRef = useRef(location.pathname + location.search);
  const lastNonRoomPathRef = useRef(
    location.pathname.startsWith('/room/') ||
      location.pathname === '/login' ||
      location.pathname === '/register' ||
      location.pathname.startsWith('/join/')
      ? null
      : location.pathname + location.search
  );

  useEffect(() => {
    const nextPath = location.pathname + location.search;
    const prevPath = currentPathRef.current;
    if (prevPath !== nextPath) {
      if (
        !prevPath.startsWith('/room/') &&
        prevPath !== '/login' &&
        prevPath !== '/register' &&
        !prevPath.startsWith('/join/')
      ) {
        lastNonRoomPathRef.current = prevPath;
      }
      currentPathRef.current = nextPath;
    }
  }, [location.pathname, location.search]);

  return (
    <div className="relative flex min-h-screen flex-col bg-[#070B14] text-white">
      <Navbar />
      <BuddyToastOverlay />
      <CallOverlay />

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
                <RoomPage getFallbackBackRoute={() => lastNonRoomPathRef.current} />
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
        <NotificationProvider>
          <BuddyProvider>
            <CallProvider>
              <AppShell />
            </CallProvider>
          </BuddyProvider>
        </NotificationProvider>
      </BrowserRouter>
    </AuthProvider>
  );
}

import React, { useState, useEffect, useCallback, useRef, lazy, Suspense, memo } from 'react';
import { motion } from 'motion/react';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { io } from 'socket.io-client';
import Navbar from './components/Navbar';
import BackgroundVideo from './components/BackgroundVideo';
import ServicePills from './components/ServicePills';
import SquadDirectory from './components/SquadDirectory';
import HowItWorks from './components/HowItWorks';
import Footer from './components/Footer';
import ScrollProgress from './components/ScrollProgress';
import AuthModal from './components/AuthModal';
import LegalPolicyModal from './components/LegalPolicyModal';
import LiveStudyToastContainer from './components/LiveStudyToast';
import { AuthProvider, useAuth } from './context/AuthContext';
import { useTypewriter } from './hooks/useTypewriter';
import { squadsAPI, aiAPI, getSocketUrl } from './api/client';

// Code-split heavy modals & full-screen auth view so the homepage loads instantaneously on mobile 4G/5G
const SquadRoomModal = lazy(() => import('./components/SquadRoomModal'));
const CreateSquadModal = lazy(() => import('./components/CreateSquadModal'));
const StudyCalendarModal = lazy(() => import('./components/StudyCalendarModal'));
const UpgradeProModal = lazy(() => import('./components/UpgradeProModal'));
const UserProfileModal = lazy(() => import('./components/UserProfileModal'));
const LoginPage = lazy(() => import('./components/LoginPage'));

const GOOGLE_CLIENT_ID =
  import.meta.env.VITE_GOOGLE_CLIENT_ID ||
  '569756310563-91mpouatvn8ktuarlrfdhh0fjaju9v7m.apps.googleusercontent.com';

// Isolated memoized typewriter headline so character ticks never re-render the 29 squad cards or modals
const HeroHeadline = memo(function HeroHeadline() {
  const { displayed, done } = useTypewriter('find your\nstudy squad!', 38, 600);
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
      className="mb-6"
    >
      <h1 className="text-5xl sm:text-6xl lg:text-7xl font-light tracking-tight text-black leading-[1.08] whitespace-pre-line select-none">
        {displayed}
        {!done && (
          <span className="inline-block w-[3px] h-[0.85em] bg-black ml-1.5 align-middle animate-[blink_0.9s_step-start_infinite]" />
        )}
      </h1>
    </motion.div>
  );
});

function AppInner() {
  const { user, openAuthModal, isProfileOpen } = useAuth();
  const userIdRef = useRef(user?.id || null);
  useEffect(() => {
    userIdRef.current = user?.id || null;
  }, [user?.id]);

  // State management
  const [squads, setSquads] = useState([]);
  const [, setLoadingSquads] = useState(true);
  const [selectedOptions, setSelectedOptions] = useState([]);
  const [selectedFilter, setSelectedFilter] = useState('All');
  const [aiPoweredBy, setAiPoweredBy] = useState('');
  const [globalPresence, setGlobalPresence] = useState({});
  const [liveAlerts, setLiveAlerts] = useState([]);
  const [sharedSocket, setSharedSocket] = useState(null);

  // Modals state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isCalendarModalOpen, setIsCalendarModalOpen] = useState(false);
  const [isProModalOpen, setIsProModalOpen] = useState(false);
  const [activeSquadRoom, setActiveSquadRoom] = useState(null);

  // Automatically open Pro upgrade modal when paywall limit is hit
  useEffect(() => {
    const handleTriggerPro = () => {
      setIsProModalOpen(true);
    };
    window.addEventListener('studysquad:open-pro-modal', handleTriggerPro);
    return () => window.removeEventListener('studysquad:open-pro-modal', handleTriggerPro);
  }, []);

  // Single shared authenticated Socket.io connection for global presence, live alerts & room collaboration
  useEffect(() => {
    squadsAPI
      .getLivePresence()
      .then((res) => {
        if (res.data?.presence) {
          setGlobalPresence(res.data.presence);
        }
      })
      .catch((err) => console.warn('Live presence fetch error:', err.message));

    const socketUrl = getSocketUrl();
    const socket = io(socketUrl, {
      transports: ['websocket', 'polling'],
      auth: {
        token: localStorage.getItem('studysquad_token') || '',
      },
    });
    setSharedSocket(socket);

    socket.on('global_presence_update', (presenceSummary) => {
      setGlobalPresence(presenceSummary || {});
    });

    socket.on('global_user_started_study', (alert) => {
      // Don't show toast to the user who just joined themselves
      if (userIdRef.current && alert.userId === userIdRef.current) return;

      setLiveAlerts((prev) => {
        if (
          prev.some(
            (a) =>
              a.id === alert.id ||
              (a.squadId === alert.squadId &&
                Date.now() - new Date(a.timestamp).getTime() < 8000)
          )
        ) {
          return prev;
        }
        return [...prev.slice(-2), alert];
      });

      // Browser Native Notification (if background tab & permitted)
      if (typeof window !== 'undefined' && 'Notification' in window) {
        if (Notification.permission === 'granted' && document.hidden) {
          try {
            new Notification(`🟢 ${alert.userName} started studying live!`, {
              body: `In "${alert.squadName}" (${alert.subject}). Click to join!`,
            });
          } catch {}
        }
      }
    });

    return () => {
      socket.disconnect();
      setSharedSocket(null);
    };
  }, [user?.id]);

  // Request browser notification permission gently after the student signs in
  useEffect(() => {
    if (
      user &&
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'default'
    ) {
      const requestPerm = () => {
        try {
          Notification.requestPermission();
        } catch {}
      };
      window.addEventListener('click', requestPerm, { once: true });
      return () => window.removeEventListener('click', requestPerm);
    }
  }, [user]);

  // Fetch real squads from PostgreSQL backend (with automatic 1.5s retry if server is waking up)
  const loadSquads = useCallback(async () => {
    try {
      const res = await squadsAPI.getAll();
      setSquads(Array.isArray(res.data?.squads) ? res.data.squads : []);
    } catch (err) {
      console.warn('Retrying squad directory load:', err.message);
      try {
        await new Promise((r) => setTimeout(r, 1500));
        const retryRes = await squadsAPI.getAll();
        setSquads(Array.isArray(retryRes.data?.squads) ? retryRes.data.squads : []);
      } catch (retryErr) {
        console.error('Failed to fetch real squads from backend:', retryErr.message);
      }
    } finally {
      setLoadingSquads(false);
    }
  }, []);

  useEffect(() => {
    loadSquads();
  }, [loadSquads, user?.id]);

  // Handle viral invite links (?joinSquad=xyz or ?squad=xyz) — opens live room preview even for first-time guests
  const handledInviteRef = useRef(false);
  useEffect(() => {
    if (handledInviteRef.current || squads.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const targetSquadId = params.get('joinSquad') || params.get('squad');
    if (targetSquadId) {
      const found = squads.find((s) => s.id === targetSquadId);
      if (found) {
        handledInviteRef.current = true;
        setActiveSquadRoom(found);
      }
    }
  }, [squads]);

  // When user clicks "Find Squads" in hero banner: AI Matchmaker
  const isMatchingRef = useRef(false);
  const handleFindSquads = async () => {
    if (isMatchingRef.current) return;
    isMatchingRef.current = true;
    try {
      if (selectedOptions.length > 0) {
        try {
          const res = await aiAPI.matchSquads(selectedOptions, '');
          if (res.data.matches && res.data.matches.length > 0) {
            const matchedIds = new Set(res.data.matches.map((m) => m.id));
            const otherSquads = squads.filter((s) => !matchedIds.has(s.id));
            setSquads([...res.data.matches, ...otherSquads]);
            setAiPoweredBy(res.data.poweredBy || 'Gemini AI');
            setSelectedFilter('All');
          }
        } catch (err) {
          console.warn('AI matching error, falling back to filter:', err.message);
          setSelectedFilter(selectedOptions[0]);
        }
      }

      const element = document.getElementById('squads-section');
      if (element) {
        element.scrollIntoView({ behavior: 'smooth' });
      }
    } finally {
      isMatchingRef.current = false;
    }
  };

  // Join a squad via API
  const handleJoinSquad = async (squadId) => {
    if (!user) {
      openAuthModal('register');
      return;
    }

    try {
      const res = await squadsAPI.join(squadId);
      const updatedSquad = res.data.squad;

      setSquads((prev) =>
        prev.map((sq) => (sq.id === squadId ? updatedSquad : sq))
      );

      // Open live room directly on join
      setActiveSquadRoom(updatedSquad);
    } catch (err) {
      console.error('Failed to join squad:', err);
      setSquads((prev) =>
        prev.map((sq) => {
          if (sq.id === squadId) {
            const currentMembers = Array.isArray(sq.members) ? sq.members : [];
            const alreadyIn = currentMembers.some((m) => m.id === user.id);
            const currentCount =
              typeof sq.memberCount === 'number' ? sq.memberCount : currentMembers.length;
            const updated = {
              ...sq,
              isJoined: true,
              memberCount: alreadyIn ? currentCount : currentCount + 1,
              members: alreadyIn ? currentMembers : [...currentMembers, user],
            };
            setActiveSquadRoom(updated);
            return updated;
          }
          return sq;
        })
      );
    }
  };

  // Leave a squad via API
  const handleLeaveSquad = async (squadId) => {
    if (!user) return;
    try {
      await squadsAPI.leave(squadId);
      setSquads((prev) =>
        prev.map((sq) => {
          if (sq.id === squadId) {
            const currentMembers = Array.isArray(sq.members) ? sq.members : [];
            const newMembers = currentMembers.filter((m) => m.id !== user.id);
            const currentCount =
              typeof sq.memberCount === 'number' ? sq.memberCount : currentMembers.length;
            return {
              ...sq,
              isJoined: false,
              memberCount: Math.max(0, currentCount - 1),
              members: newMembers,
            };
          }
          return sq;
        })
      );
      setActiveSquadRoom(null);
    } catch (err) {
      console.error('Failed to leave squad:', err);
    }
  };

  // Toggle study task in a room
  const handleToggleTask = async (squadId, taskId) => {
    if (!user) {
      openAuthModal('login');
      return;
    }

    const squad = squads.find((s) => s.id === squadId);
    const task = squad?.tasks?.find((t) => t.id === taskId);
    const newCompleted = task ? !task.completed : true;

    // Optimistic UI update
    setSquads((prev) =>
      prev.map((sq) => {
        if (sq.id === squadId) {
          return {
            ...sq,
            tasks: (sq.tasks || []).map((t) =>
              t.id === taskId ? { ...t, completed: newCompleted } : t
            ),
          };
        }
        return sq;
      })
    );

    if (activeSquadRoom && activeSquadRoom.id === squadId) {
      setActiveSquadRoom((prev) =>
        prev
          ? {
              ...prev,
              tasks: (prev.tasks || []).map((t) =>
                t.id === taskId ? { ...t, completed: newCompleted } : t
              ),
            }
          : prev
      );
    }

    try {
      await squadsAPI.updateTask(squadId, taskId, { completed: newCompleted });
    } catch (err) {
      console.warn('Task update API warning:', err.message);
    }
  };

  // Add study task in a room
  const handleAddTask = async (squadId, text) => {
    if (!user) {
      openAuthModal('login');
      return;
    }

    try {
      const res = await squadsAPI.addTask(squadId, text);
      const newTask = res.data.task;

      setSquads((prev) =>
        prev.map((sq) => {
          if (sq.id === squadId) {
            return {
              ...sq,
              tasks: [...(sq.tasks || []), newTask],
            };
          }
          return sq;
        })
      );

      if (activeSquadRoom && activeSquadRoom.id === squadId) {
        setActiveSquadRoom((prev) =>
          prev
            ? {
                ...prev,
                tasks: [...(prev.tasks || []), newTask],
              }
            : prev
        );
      }
    } catch (err) {
      console.warn('API task creation failed, using optimistic task:', err.message);
      const fallbackTask = {
        id: `task-${Date.now()}`,
        text,
        completed: false,
      };

      setSquads((prev) =>
        prev.map((sq) => {
          if (sq.id === squadId) {
            return {
              ...sq,
              tasks: [...(sq.tasks || []), fallbackTask],
            };
          }
          return sq;
        })
      );

      if (activeSquadRoom && activeSquadRoom.id === squadId) {
        setActiveSquadRoom((prev) => ({
          ...prev,
          tasks: [...(prev.tasks || []), fallbackTask],
        }));
      }
    }
  };

  // Create and publish a new study squad via API
  const handleCreateSquad = async (squadData) => {
    if (!user) {
      openAuthModal('register');
      return;
    }

    try {
      const res = await squadsAPI.create(squadData);
      const created = res.data.squad;

      setSquads((prev) => [created, ...prev]);
      setSelectedFilter(created.category);
      setActiveSquadRoom(created);

      const element = document.getElementById('squads-section');
      if (element) {
        element.scrollIntoView({ behavior: 'smooth' });
      }
    } catch (err) {
      console.error('Failed to create squad via API:', err);
      throw err;
    }
  };

  const handleDismissAlert = useCallback((alertId) => {
    setLiveAlerts((prev) => prev.filter((a) => a.id !== alertId));
  }, []);

  const handleOpenProModal = useCallback(() => {
    setIsProModalOpen(true);
  }, []);

  const handleCloseSquadRoom = useCallback(() => {
    setActiveSquadRoom(null);
  }, []);

  const handleJoinFromAlert = useCallback(
    (squadId) => {
      if (!user) {
        openAuthModal('register');
        return;
      }
      const target = squads.find((s) => s.id === squadId);
      if (target) {
        setActiveSquadRoom(target);
      }
    },
    [squads, user, openAuthModal]
  );

  const isAnyHeavyModalOpen = Boolean(
    activeSquadRoom ||
      isCalendarModalOpen ||
      isProModalOpen ||
      isCreateModalOpen ||
      isProfileOpen
  );

  return (
    <div className="relative text-neutral-900 font-sans selection:bg-[#EAECE9] selection:text-[#1C2E1E] antialiased overflow-x-hidden min-h-screen flex flex-col">
      {/* Animated Scroll Progress Bar */}
      <ScrollProgress />

      {/* Global Auth Modal */}
      <AuthModal />

      {/* Lazy-Loaded User Profile Modal */}
      {isProfileOpen && (
        <Suspense fallback={null}>
          <UserProfileModal onOpenProModal={() => setIsProModalOpen(true)} />
        </Suspense>
      )}

      {/* Transparent Sticky Navbar */}
      <Navbar
        onOpenCreateModal={() => {
          if (!user) {
            openAuthModal('register');
            return;
          }
          setIsCreateModalOpen(true);
        }}
        onOpenCalendarModal={() => setIsCalendarModalOpen(true)}
        onOpenProModal={() => setIsProModalOpen(true)}
      />

      {/* Hero Section Container */}
      <div className="relative w-full overflow-hidden flex flex-col min-h-screen">
        {/* Background Video Component - Auto-paused when full-screen modals or study rooms are active */}
        <BackgroundVideo paused={isAnyHeavyModalOpen} />

        {/* Content Layout Container with safe top clearance */}
        <div className="relative z-10 flex flex-col flex-1 w-full bg-transparent pb-8 min-h-screen">
          <main
            id="spade-hero"
            className="w-full max-w-7xl mx-auto px-6 pt-20 sm:pt-24 lg:pt-28 pb-10 flex-1 flex flex-col justify-center"
          >
            <div className="max-w-2xl">
              {/* Isolated Typewriter Headline */}
              <HeroHeadline />

              {/* Service Pills Prompt & Match Trigger */}
              <motion.div
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.2 }}
                className="w-full"
              >
                <ServicePills
                  selectedOptions={selectedOptions}
                  setSelectedOptions={setSelectedOptions}
                  onFindSquads={handleFindSquads}
                />
              </motion.div>
            </div>
          </main>
        </div>
      </div>

      {/* How It Works Section */}
      <div className="relative z-10">
        <HowItWorks />
      </div>

      {/* Squads Directory Section with Live API Data */}
      <div className="relative z-10">
        <SquadDirectory
          squads={squads}
          onJoinSquad={handleJoinSquad}
          onOpenSquadRoom={(squad) => setActiveSquadRoom(squad)}
          selectedFilter={selectedFilter}
          onSelectFilter={setSelectedFilter}
          aiPoweredBy={aiPoweredBy}
          globalPresence={globalPresence}
          onOpenCalendarModal={() => setIsCalendarModalOpen(true)}
        />
      </div>

      {/* Footer */}
      <div className="relative z-10">
        <Footer />
      </div>

      {/* Lazy-Loaded Create Squad Modal */}
      {isCreateModalOpen && (
        <Suspense fallback={null}>
          <CreateSquadModal
            isOpen={isCreateModalOpen}
            onClose={() => setIsCreateModalOpen(false)}
            onCreateSquad={handleCreateSquad}
          />
        </Suspense>
      )}

      {/* Lazy-Loaded Study Session Calendar & Exam Countdown Modal */}
      {isCalendarModalOpen && (
        <Suspense fallback={null}>
          <StudyCalendarModal
            isOpen={isCalendarModalOpen}
            onClose={() => setIsCalendarModalOpen(false)}
            squads={squads}
            onOpenSquadRoom={(squad) => {
              if (!user) {
                setIsCalendarModalOpen(false);
                openAuthModal('register');
                return;
              }
              setActiveSquadRoom(squad);
            }}
          />
        </Suspense>
      )}

      {/* Lazy-Loaded StudySquad Pro Upgrade & Payment Modal */}
      {isProModalOpen && (
        <Suspense fallback={null}>
          <UpgradeProModal
            isOpen={isProModalOpen}
            onClose={() => setIsProModalOpen(false)}
          />
        </Suspense>
      )}

      {/* Lazy-Loaded Squad Room Modal with Shared Socket, Live Video, Whiteboard & 7-Engine AI Studio */}
      {activeSquadRoom && (
        <Suspense fallback={null}>
          <SquadRoomModal
            key={activeSquadRoom.id}
            squad={activeSquadRoom}
            isOpen={!!activeSquadRoom}
            onClose={handleCloseSquadRoom}
            onToggleTask={handleToggleTask}
            onAddTask={handleAddTask}
            globalPresence={globalPresence}
            onLeaveSquad={handleLeaveSquad}
            onOpenProModal={handleOpenProModal}
            sharedSocket={sharedSocket}
          />
        </Suspense>
      )}

      {/* Real-time Live Study Activity Toast Notifications */}
      <LiveStudyToastContainer
        notifications={liveAlerts}
        onDismiss={handleDismissAlert}
        onJoin={handleJoinFromAlert}
      />
    </div>
  );
}

function AppRoot() {
  const { user, loading } = useAuth();

  // While checking auth state, show a clean minimal spinner
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#e9ebe6]">
        <div className="w-8 h-8 rounded-full border-2 border-emerald-600/30 border-t-emerald-600 animate-spin" />
      </div>
    );
  }

  const hasResetToken =
    typeof window !== 'undefined' &&
    Boolean(new URLSearchParams(window.location.search).get('resetToken'));

  // Only show full-screen LoginPage when arriving from a password-reset email link (?resetToken=...)
  if (!user && hasResetToken) {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen flex items-center justify-center bg-[#e9ebe6]">
            <div className="w-8 h-8 rounded-full border-2 border-emerald-600/30 border-t-emerald-600 animate-spin" />
          </div>
        }
      >
        <LoginPage />
      </Suspense>
    );
  }

  // Show the live Homepage & Squad Directory immediately so visitors can explore before signing in
  return <AppInner />;
}

export default function App() {
  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <AuthProvider>
        <AppRoot />
        <LegalPolicyModal />
      </AuthProvider>
    </GoogleOAuthProvider>
  );
}

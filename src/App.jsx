import { Routes, Route, Navigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { supabase, config } from './services/supabase';
import { useUser } from './hooks/useUser';
import ErrorBoundary from './components/ErrorBoundary';
import KeyboardShortcuts from './components/KeyboardShortcuts';
import ConnectionStatus from './components/ConnectionStatus';
import Login from './pages/Login';
import Home from './pages/Home';
import Dashboard from './pages/Dashboard';
import Section from './pages/Section';
import StartHere from './pages/StartHere';
import Checkin from './pages/Checkin';
import ParentHome from './pages/ParentHome';
import ParentProgram from './pages/ParentProgram';
import ParentReview from './pages/ParentReview';
import ParentEvaluate from './pages/ParentEvaluate';
import AdminUsers from './pages/AdminUsers';
import AdminPrograms from './pages/AdminPrograms';
import AdminPreview from './pages/AdminPreview';
import ParentDigest from './pages/ParentDigest';
import FinalReport from './pages/FinalReport';
import Journal from './pages/Journal';
import PresentationScheduler from './pages/PresentationScheduler';
import ActivityFeed from './pages/ActivityFeed';
import Settings from './pages/Settings';
import HelpCenter from './pages/HelpCenter';
import NotFound from './pages/NotFound';
import GoalSetting from './pages/GoalSetting';
import Leaderboard from './pages/Leaderboard';
import Resources from './pages/Resources';
import Glossary from './pages/Glossary';
import ProgressSnapshot from './pages/ProgressSnapshot';
import TimeTracking from './pages/TimeTracking';
import DataExport from './pages/DataExport';
import BusinessCalc from './pages/BusinessCalc';
import CoachingToday from './pages/CoachingToday';
import CoachingChat from './pages/CoachingChat';
import BeliefRegister from './pages/BeliefRegister';
import CoachingJournal from './pages/CoachingJournal';
import Commitments from './pages/Commitments';
import CoachingProfile from './pages/CoachingProfile';
import VoiceCoaching from './pages/VoiceCoaching';
import CoachingHistory from './pages/CoachingHistory';
import CoachUnderstanding from './pages/CoachUnderstanding';
import MemoryReview from './pages/MemoryReview';
import ProgramPreview from './pages/ProgramPreview';
import KnowledgeLibrary from './pages/KnowledgeLibrary';
import CoachingLab from './pages/CoachingLab';
import CoachingCosts from './pages/CoachingCosts';
import MyPrograms from './pages/MyPrograms';
import MyLife from './pages/MyLife';
import MyTransformation from './pages/MyTransformation';
import PeopleAccess from './pages/PeopleAccess';
import GiftProgram from './pages/GiftProgram';
import MyCoach from './pages/MyCoach';
import MethodologyMap from './pages/MethodologyMap';
import CoachInspector from './pages/CoachInspector';
import GrowthProgress from './pages/GrowthProgress';
import ProgramCatalog from './pages/ProgramCatalog';
import CoachingGuard from './components/CoachingGuard';

function Unauthorized() {
  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  return (
    <div className="gate-screen">
      <div style={{
        position: 'fixed', top: 0, left: 0, right: 0, zIndex: 10,
        background: 'rgba(252, 250, 247, 0.95)',
        backdropFilter: 'blur(12px)',
        borderBottom: '1px solid rgba(26, 28, 30, 0.06)',
        padding: '18px 32px',
        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12,
      }}>
        <div style={{
          width: 36, height: 36, borderRadius: '50%',
          background: 'var(--accent)', display: 'flex',
          alignItems: 'center', justifyContent: 'center',
          fontFamily: 'var(--font-serif)', fontSize: '1rem',
          fontWeight: 300, color: 'var(--text)',
        }}>S</div>
        <span style={{
          fontFamily: 'var(--font-serif)', fontSize: '1.15rem',
          fontWeight: 400, letterSpacing: '1px', color: 'var(--text)',
        }}>Solanki</span>
        <span style={{
          fontSize: '0.6rem', fontWeight: 300, color: 'var(--text-mid)',
          letterSpacing: '2px', textTransform: 'uppercase',
        }}>Academy</span>
      </div>

      <div className="gate-container" style={{ paddingTop: 100, textAlign: 'center' }}>
        <div style={{
          width: 72, height: 72, borderRadius: '50%',
          background: 'var(--accent)', display: 'flex',
          alignItems: 'center', justifyContent: 'center',
          fontFamily: 'var(--font-serif)', fontSize: '1.6rem',
          fontWeight: 300, color: 'var(--text)',
          margin: '0 auto 24px',
        }}>S</div>

        <h1 style={{
          fontFamily: 'var(--font-serif)',
          fontSize: '2rem',
          fontWeight: 300,
          color: 'var(--text)',
          margin: '0 0 12px',
        }}>Access Required</h1>

        <p style={{
          fontSize: '0.88rem',
          fontWeight: 300,
          color: 'var(--text-mid)',
          maxWidth: 360,
          margin: '0 auto 32px',
          lineHeight: 1.6,
          letterSpacing: '0.3px',
        }}>
          Your account is not currently authorized for this Academy.
          Please contact an administrator for an invitation.
        </p>

        <button
          onClick={handleLogout}
          style={{
            padding: '14px 48px',
            fontFamily: 'var(--font-sans)',
            fontSize: '0.75rem',
            fontWeight: 500,
            letterSpacing: '2.5px',
            textTransform: 'uppercase',
            color: 'var(--text)',
            background: 'transparent',
            border: '1px solid var(--text)',
            cursor: 'pointer',
            transition: 'all 0.2s',
          }}
        >
          Sign Out
        </button>
      </div>
    </div>
  );
}

function AuthenticatedApp() {
  const { profile, loading, authorized } = useUser();

  if (loading) {
    return (
      <div className="loading">
        <div className="loading-spinner" />
      </div>
    );
  }

  if (!authorized) {
    return <Unauthorized />;
  }

  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/program/:programId" element={<Dashboard />} />
      <Route path="/program/:programId/section/:sectionId" element={<Section />} />
      <Route path="/program/:programId/start" element={<StartHere />} />
      <Route path="/program/:programId/checkin" element={<Checkin />} />
      <Route path="/parent" element={<ParentHome />} />
      <Route path="/parent/program/:programId" element={<ParentProgram />} />
      <Route path="/parent/program/:programId/review/:studentId" element={<ParentReview />} />
      <Route path="/parent/program/:programId/evaluate/:studentId" element={<ParentEvaluate />} />
      <Route path="/admin/users" element={<AdminUsers />} />
      <Route path="/admin/programs" element={<AdminPrograms />} />
      <Route path="/admin/preview/:programId" element={<AdminPreview />} />
      <Route path="/parent/digest" element={<ParentDigest />} />
      <Route path="/program/:programId/report" element={<FinalReport />} />
      <Route path="/parent/program/:programId/report/:studentId" element={<FinalReport />} />
      <Route path="/program/:programId/calculator" element={<BusinessCalc />} />
      <Route path="/program/:programId/journal" element={<Journal />} />
      <Route path="/parent/program/:programId/presentations" element={<PresentationScheduler />} />
      <Route path="/parent/program/:programId/activity" element={<ActivityFeed />} />
      <Route path="/parent/program/:programId/export" element={<DataExport />} />
      <Route path="/settings" element={<Settings />} />
      <Route path="/help" element={<HelpCenter />} />
      <Route path="/goals/:programId" element={<GoalSetting />} />
      <Route path="/leaderboard/:programId" element={<Leaderboard />} />
      <Route path="/resources/:programId" element={<Resources />} />
      <Route path="/glossary" element={<Glossary />} />
      <Route path="/snapshot/:programId" element={<ProgressSnapshot />} />
      <Route path="/time/:programId" element={<TimeTracking />} />
      {/* Personal Mastery / Coaching — guarded to Nitin only */}
      <Route path="/coaching" element={<CoachingGuard><CoachingToday /></CoachingGuard>} />
      <Route path="/coaching/chat" element={<CoachingGuard><CoachingChat /></CoachingGuard>} />
      <Route path="/coaching/voice" element={<CoachingGuard><VoiceCoaching /></CoachingGuard>} />
      <Route path="/coaching/beliefs" element={<CoachingGuard><BeliefRegister /></CoachingGuard>} />
      <Route path="/coaching/journal" element={<CoachingGuard><CoachingJournal /></CoachingGuard>} />
      <Route path="/coaching/commitments" element={<CoachingGuard><Commitments /></CoachingGuard>} />
      <Route path="/coaching/profile" element={<CoachingGuard><CoachingProfile /></CoachingGuard>} />
      <Route path="/coaching/history" element={<CoachingGuard><CoachingHistory /></CoachingGuard>} />
      <Route path="/coaching/knowledge" element={<CoachingGuard><KnowledgeLibrary /></CoachingGuard>} />
      <Route path="/coaching/lab" element={<CoachingGuard><CoachingLab /></CoachingGuard>} />
      <Route path="/coaching/costs" element={<CoachingGuard><CoachingCosts /></CoachingGuard>} />
      <Route path="/coaching/program/:slug" element={<CoachingGuard><ProgramPreview /></CoachingGuard>} />
      <Route path="/coaching/understanding" element={<CoachingGuard><CoachUnderstanding /></CoachingGuard>} />
      <Route path="/coaching/memory-review" element={<CoachingGuard><MemoryReview /></CoachingGuard>} />
      <Route path="/coaching/programs" element={<CoachingGuard><MyPrograms /></CoachingGuard>} />
      <Route path="/coaching/my-life" element={<CoachingGuard><MyLife /></CoachingGuard>} />
      <Route path="/coaching/transformation" element={<CoachingGuard><MyTransformation /></CoachingGuard>} />
      <Route path="/coaching/my-coach" element={<CoachingGuard><MyCoach /></CoachingGuard>} />
      <Route path="/coaching/methodology" element={<CoachingGuard><MethodologyMap /></CoachingGuard>} />
      <Route path="/coaching/growth" element={<CoachingGuard><GrowthProgress /></CoachingGuard>} />
      <Route path="/coaching/inspector" element={<CoachingGuard><CoachInspector /></CoachingGuard>} />
      <Route path="/academy/people" element={<PeopleAccess />} />
      <Route path="/academy/gift" element={<GiftProgram />} />
      <Route path="/academy/catalog" element={<ProgramCatalog />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => setSession(session)
    );

    return () => subscription.unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="loading">
        <div className="loading-spinner" />
      </div>
    );
  }

  if (!session) {
    return <Login />;
  }

  return <ErrorBoundary>
      <KeyboardShortcuts />
      <ConnectionStatus /><AuthenticatedApp /></ErrorBoundary>;
}

export default App;

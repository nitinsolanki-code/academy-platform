import { Routes, Route, Navigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { supabase, config } from './services/supabase';
import Login from './pages/Login';
import Home from './pages/Home';
import Dashboard from './pages/Dashboard';
import Section from './pages/Section';
import Checkin from './pages/Checkin';
import ParentHome from './pages/ParentHome';
import ParentProgram from './pages/ParentProgram';
import ParentReview from './pages/ParentReview';
import ParentEvaluate from './pages/ParentEvaluate';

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

  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/program/:programId" element={<Dashboard />} />
      <Route path="/program/:programId/section/:sectionId" element={<Section />} />
      <Route path="/program/:programId/checkin" element={<Checkin />} />
      <Route path="/parent" element={<ParentHome />} />
      <Route path="/parent/program/:programId" element={<ParentProgram />} />
      <Route path="/parent/program/:programId/review/:studentId" element={<ParentReview />} />
      <Route path="/parent/program/:programId/evaluate/:studentId" element={<ParentEvaluate />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;

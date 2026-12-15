import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../services/supabase';

export function useSubmissions(programId) {
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchSubmissions = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !programId) return;

    const { data } = await supabase
      .from('submissions')
      .select('*')
      .eq('program_id', programId)
      .eq('user_id', user.id)
      .order('section_id');

    setSubmissions(data || []);
    setLoading(false);
  }, [programId]);

  useEffect(() => { fetchSubmissions(); }, [fetchSubmissions]);

  const saveSubmission = async (sectionId, answers, sources = []) => {
    const { data: { user } } = await supabase.auth.getUser();
    
    const existing = submissions.find(s => s.section_id === sectionId && s.version === 1);

    if (existing) {
      const { data, error } = await supabase
        .from('submissions')
        .update({ answers, sources, saved_at: new Date().toISOString() })
        .eq('id', existing.id)
        .select()
        .single();
      if (!error) fetchSubmissions();
      return { data, error };
    } else {
      const { data, error } = await supabase
        .from('submissions')
        .insert({
          program_id: programId,
          section_id: sectionId,
          user_id: user.id,
          version: 1,
          status: 'draft',
          answers,
          sources
        })
        .select()
        .single();
      if (!error) fetchSubmissions();
      return { data, error };
    }
  };

  const submitSection = async (sectionId) => {
    const existing = submissions.find(s => s.section_id === sectionId && s.version === 1);
    if (!existing) return;

    const { error } = await supabase
      .from('submissions')
      .update({ status: 'submitted', submitted_at: new Date().toISOString() })
      .eq('id', existing.id);

    if (!error) fetchSubmissions();
  };

  return { submissions, loading, saveSubmission, submitSection, refetch: fetchSubmissions };
}

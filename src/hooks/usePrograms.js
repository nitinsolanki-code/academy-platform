import { useState, useEffect } from 'react';
import { supabase } from '../services/supabase';

export function usePrograms() {
  const [programs, setPrograms] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPrograms = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: participations } = await supabase
        .from('participants')
        .select('program_id, roles')
        .eq('user_id', user.id);

      if (participations?.length) {
        const programIds = participations.map(p => p.program_id);
        const { data: programs } = await supabase
          .from('programs')
          .select('*')
          .in('id', programIds)
          .order('created_at', { ascending: false });

        const enriched = programs?.map(prog => ({
          ...prog,
          roles: participations.find(p => p.program_id === prog.id)?.roles || []
        })) || [];

        setPrograms(enriched);
      }
      setLoading(false);
    };

    fetchPrograms();
  }, []);

  return { programs, loading };
}

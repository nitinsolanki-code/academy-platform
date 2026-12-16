import { useState, useEffect } from 'react';
import { supabase } from '../services/supabase';

export function useUser() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUser(user);
        
        // Try to get existing profile
        const { data: existingProfile } = await supabase
          .from('users')
          .select('*')
          .eq('id', user.id)
          .single();
        
        if (existingProfile) {
          setProfile(existingProfile);
        } else {
          // Auto-create profile for OAuth users on first login
          const displayName = user.user_metadata?.full_name 
            || user.user_metadata?.display_name 
            || user.user_metadata?.name 
            || user.email?.split('@')[0] 
            || 'User';
          
          const { data: newProfile } = await supabase
            .from('users')
            .insert({
              id: user.id,
              email: user.email,
              display_name: displayName,
              deployment_id: 'd0000001-0000-0000-0000-000000000001',
              global_roles: [],
            })
            .select()
            .single();
          
          setProfile(newProfile);
        }
      }
      setLoading(false);
    };

    getUser();
  }, []);

  return { user, profile, loading };
}

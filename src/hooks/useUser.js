import { useState, useEffect } from 'react';
import { supabase } from '../services/supabase';

export function useUser() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUser(user);

        // Look up profile by ID first, then by email (for Google OAuth linking)
        let { data: existingProfile } = await supabase
          .from('users')
          .select('*')
          .eq('id', user.id)
          .single();

        // If not found by ID, try matching by email (handles Google OAuth
        // where the auth UUID differs from the email/password account)
        if (!existingProfile && user.email) {
          const { data: emailProfile } = await supabase
            .from('users')
            .select('*')
            .eq('email', user.email)
            .single();

          if (emailProfile) {
            // Link: update users + participants table IDs to match the
            // current auth user so future lookups work directly
            const oldId = emailProfile.id;
            const { data: updated } = await supabase
              .from('users')
              .update({ id: user.id })
              .eq('email', user.email)
              .select()
              .single();

            // Also update participants to point to the new auth ID
            await supabase
              .from('participants')
              .update({ user_id: user.id })
              .eq('user_id', oldId);

            existingProfile = updated || emailProfile;
          }
        }

        if (existingProfile) {
          setProfile(existingProfile);
          setAuthorized(true);
        } else {
          // User authenticated but has no profile — not authorized
          setProfile(null);
          setAuthorized(false);
        }
      }
      setLoading(false);
    };

    getUser();
  }, []);

  return { user, profile, loading, authorized };
}

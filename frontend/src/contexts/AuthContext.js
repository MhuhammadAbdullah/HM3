import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { supabase } from "../lib/supabaseClient";
import api from "../lib/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [profile, setProfile] = useState(null);
  const [profileLoaded, setProfileLoaded] = useState(false);

  const loadProfile = useCallback(async () => {
    setProfileLoaded(false);
    try {
      const { data } = await api.get("/users/profile");
      setProfile(data.profile);
    } catch {
      setProfile(null);
    } finally {
      setProfileLoaded(true);
    }
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setIsLoaded(true);
      if (data.session) loadProfile();
      else setProfileLoaded(true);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      setIsLoaded(true);
      if (newSession) loadProfile();
      else { setProfile(null); setProfileLoaded(true); }
    });

    return () => sub.subscription.unsubscribe();
  }, [loadProfile]);

  const signIn = useCallback(({ email, password }) =>
    supabase.auth.signInWithPassword({ email, password }), []);

  const signUp = useCallback(({ email, password }) =>
    supabase.auth.signUp({ email, password }), []);

  const signInWithGoogle = useCallback(() =>
    supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/dashboard` },
    }), []);

  const signOut = useCallback(() => supabase.auth.signOut(), []);

  const resetPasswordForEmail = useCallback((email) =>
    supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    }), []);

  const updatePassword = useCallback((password) =>
    supabase.auth.updateUser({ password }), []);

  const value = {
    session,
    user: session?.user || null,
    isLoaded,
    isSignedIn: !!session,
    profile,
    profileLoaded,
    isAdmin: !!profile?.isAdmin,
    refreshProfile: loadProfile,
    signIn,
    signUp,
    signInWithGoogle,
    signOut,
    resetPasswordForEmail,
    updatePassword,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuthContext() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuthContext must be used within AuthProvider");
  return ctx;
}

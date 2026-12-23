import { createClient, type Session } from '@supabase/supabase-js';
import { Component, createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Navigate } from 'react-router-dom';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
if (!url || !key) throw new Error('Missing Supabase variables. See .env.example.');
// The anon key is public by design. Row Level Security protects the data.
export const supabase = createClient(url, key);

export type Product = { id: string; name: string; description: string; price: number; image_url: string | null };
export type Order = { id: string; items: { name: string; qty: number }[]; total: number; address: string; created_at: string };

const Auth = createContext<{ session: Session | null; loading: boolean }>({ session: null, loading: true });
export const useAuth = () => useContext(Auth);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ session: Session | null; loading: boolean }>({ session: null, loading: true });
  useEffect(() => {
    // Fires once with the stored session, then on every sign-in or sign-out.
    const { data } = supabase.auth.onAuthStateChange((_e, session) => setState({ session, loading: false }));
    return () => data.subscription.unsubscribe();
  }, []);
  return <Auth.Provider value={state}>{children}</Auth.Provider>;
}

/** Auth guard. This is for navigation only; the database enforces real access. */
export function Protected({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth();
  if (loading) return <Loading />;
  return session ? children : <Navigate to="/login" replace />;
}

export const Loading = () => <p role="status" className="p-8 text-center">Loading…</p>;

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed
      ? <div className="p-8 text-center"><p>Something went wrong.</p><button className="btn" onClick={() => location.reload()}>Reload</button></div>
      : this.props.children;
  }
}

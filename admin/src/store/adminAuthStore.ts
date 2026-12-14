import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { AdminUser } from '../types/admin';
import { API_URL } from '../config';

interface AuthState {
  user: AdminUser | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => void;
  getToken: () => string | null;
}

export const useAdminAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      login: async (email, password) => {
        const res = await fetch(`${API_URL}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });

        if (res.status === 401) return false;
        if (!res.ok) {
          throw new Error(`Login request failed with status ${res.status}`);
        }

        const data = await res.json();
        set({
          user: data.user,
          token: data.token,
          isAuthenticated: true,
        });
        return true;
      },
      logout: () => set({ user: null, token: null, isAuthenticated: false }),
      getToken: () => get().token,
    }),
    {
      name: 'admin-auth-storage',
    }
  )
);

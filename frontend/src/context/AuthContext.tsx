import React, { createContext, useContext, useState } from 'react';
import { UserSession } from '../types';

interface AuthContextType {
  user: UserSession | null;
  login: (session: UserSession) => void;
  logout: () => void;
  switchTerminal: (terminalId: string) => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function loadSavedSession(): UserSession | null {
  try {
    const saved = sessionStorage.getItem('mediflow_user');
    const token = sessionStorage.getItem('mediflow_jwt');
    if (!saved || !token || token.startsWith('demo-jwt-token-')) {
      sessionStorage.removeItem('mediflow_user');
      sessionStorage.removeItem('mediflow_jwt');
      return null;
    }
    return JSON.parse(saved) as UserSession;
  } catch {
    sessionStorage.removeItem('mediflow_user');
    sessionStorage.removeItem('mediflow_jwt');
    return null;
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserSession | null>(loadSavedSession);

  const login = (session: UserSession) => {
    sessionStorage.setItem('mediflow_jwt', session.token);
    sessionStorage.setItem('mediflow_user', JSON.stringify(session));
    setUser(session);
  };

  const logout = () => {
    sessionStorage.removeItem('mediflow_jwt');
    sessionStorage.removeItem('mediflow_user');
    setUser(null);
  };

  const switchTerminal = (terminalId: string) => {
    if (!user) return;
    const updated = { ...user, terminalId };
    sessionStorage.setItem('mediflow_user', JSON.stringify(updated));
    setUser(updated);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, switchTerminal, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};

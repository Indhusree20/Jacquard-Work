import React, { createContext, useContext, useState, useEffect } from 'react';
import { IUser, UserRole } from '../types';
import { authApi } from '../api/authApi';

interface AuthContextType {
  user: IUser | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (token: string, user: IUser) => void;
  logout: () => void;
  updateUserData: (updatedUser: IUser) => void;
  hasRole: (...roles: UserRole[]) => boolean;
  hasPermission: (permission: string) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<IUser | null>(() => {
    const saved = localStorage.getItem('jacquard_user');
    return saved ? JSON.parse(saved) : null;
  });

  const [token, setToken] = useState<string | null>(() => {
    return localStorage.getItem('jacquard_token');
  });

  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    let isMounted = true;
    const initAuth = async () => {
      const savedToken = localStorage.getItem('jacquard_token');
      if (savedToken) {
        try {
          const res = await authApi.getMe();
          if (isMounted) {
            if (res.success && res.data?.user) {
              setUser(res.data.user);
              setToken(savedToken);
              localStorage.setItem('jacquard_user', JSON.stringify(res.data.user));
            } else {
              logout();
            }
          }
        } catch (err: any) {
          if (isMounted) {
            if (err.response?.status === 401 || err.response?.status === 403) {
              console.warn('[Auth] Session expired or invalid token.');
              logout();
            } else {
              console.warn('[Auth] Network issue during session validation, retaining cached credentials.');
            }
          }
        }
      } else {
        if (isMounted) {
          setUser(null);
          setToken(null);
        }
      }
      if (isMounted) {
        setIsLoading(false);
      }
    };

    initAuth();

    return () => {
      isMounted = false;
    };
  }, []);


  const login = (newToken: string, newUser: IUser) => {
    setToken(newToken);
    setUser(newUser);
    localStorage.setItem('jacquard_token', newToken);
    localStorage.setItem('jacquard_user', JSON.stringify(newUser));
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('jacquard_token');
    localStorage.removeItem('jacquard_user');
  };

  const updateUserData = (updatedUser: IUser) => {
    setUser(updatedUser);
    localStorage.setItem('jacquard_user', JSON.stringify(updatedUser));
  };

  const hasRole = (...roles: UserRole[]): boolean => {
    if (!user) return false;
    if (roles.includes('ADMIN') && user.role === 'PRIMARY_ADMIN') return true;
    return roles.includes(user.role);
  };

  const hasPermission = (permission: string): boolean => {
    if (!user) return false;
    if (user.role === 'PRIMARY_ADMIN') return true;
    if (user.role === 'ADMIN' && user.permissions) {
      return user.permissions.includes(permission);
    }
    return false;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!token && !!user,
        isLoading,
        login,
        logout,
        updateUserData,
        hasRole,
        hasPermission
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

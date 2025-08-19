import React, { createContext, useContext, useState, useEffect } from 'react';
import { useQuery, useQueryClient } from 'react-query';
import toast from 'react-hot-toast';
import { authAPI } from '../services/api';

const AuthContext = createContext({});

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const queryClient = useQueryClient();

  // Check if user is logged in on app start
  const { data: userData, isLoading: verifyLoading } = useQuery(
    'verifyAuth',
    authAPI.verifyToken,
    {
      retry: false,
      refetchOnWindowFocus: false,
      onSuccess: (data) => {
        if (data.success) {
          setUser(data.user);
        }
        setIsLoading(false);
      },
      onError: () => {
        localStorage.removeItem('token');
        setUser(null);
        setIsLoading(false);
      },
      enabled: !!localStorage.getItem('token')
    }
  );

  // Set loading state based on query
  useEffect(() => {
    if (!localStorage.getItem('token')) {
      setIsLoading(false);
    }
  }, []);

  const login = async (credentials) => {
    try {
      setIsLoading(true);
      const response = await authAPI.login(credentials);
      
      if (response.success) {
        localStorage.setItem('token', response.token);
        setUser(response.user);
        
        // Invalidate and refetch user data
        queryClient.invalidateQueries();
        
        toast.success('Welcome back!');
        return { success: true };
      } else {
        toast.error(response.message || 'Login failed');
        return { success: false, message: response.message };
      }
    } catch (error) {
      const message = error.response?.data?.message || 'Login failed';
      toast.error(message);
      return { success: false, message };
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (userData) => {
    try {
      setIsLoading(true);
      const response = await authAPI.register(userData);
      
      if (response.success) {
        localStorage.setItem('token', response.token);
        setUser(response.user);
        
        // Invalidate and refetch user data
        queryClient.invalidateQueries();
        
        toast.success('Account created successfully!');
        return { success: true };
      } else {
        toast.error(response.message || 'Registration failed');
        return { success: false, message: response.message };
      }
    } catch (error) {
      const message = error.response?.data?.message || 'Registration failed';
      toast.error(message);
      return { success: false, message };
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    try {
      await authAPI.logout();
    } catch (error) {
      // Continue with logout even if API call fails
      console.error('Logout API error:', error);
    } finally {
      localStorage.removeItem('token');
      setUser(null);
      queryClient.clear();
      toast.success('Logged out successfully');
    }
  };

  const updateUser = (updatedUser) => {
    setUser(prevUser => ({
      ...prevUser,
      ...updatedUser
    }));
    
    // Update cached data
    queryClient.setQueryData('verifyAuth', (oldData) => ({
      ...oldData,
      user: { ...oldData?.user, ...updatedUser }
    }));
  };

  const refreshToken = async () => {
    try {
      const response = await authAPI.refreshToken();
      if (response.success) {
        localStorage.setItem('token', response.token);
        return response.token;
      }
    } catch (error) {
      console.error('Token refresh failed:', error);
      logout();
    }
    return null;
  };

  const value = {
    user,
    isLoading: isLoading || verifyLoading,
    login,
    register,
    logout,
    updateUser,
    refreshToken,
    isAuthenticated: !!user
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { Platform } from 'react-native';
import { scheduleLocalNotification } from '../app/_layout';

export interface Capsule {
  id: string;
  title: string;
  message: string;
  unlockDate: string;
  createdAt: string;
  isOpened: boolean;
  mood?: string | null;
}

interface CapsuleContextType {
  capsules: Capsule[];
  addCapsule: (capsule: Omit<Capsule, 'id' | 'createdAt' | 'isOpened'>) => Promise<void>;
  updateCapsule: (id: string, updates: Partial<Capsule>) => Promise<void>;
  deleteCapsule: (id: string) => Promise<void>;
  refreshCapsules: () => Promise<void>;
  isLoading: boolean;
}

const CapsuleContext = createContext<CapsuleContextType | undefined>(undefined);

const baseUrl = process.env.EXPO_PUBLIC_DOMAIN 
  ? `https://${process.env.EXPO_PUBLIC_DOMAIN}` 
  : '';

export function CapsuleProvider({ children }: { children: React.ReactNode }) {
  const [capsules, setCapsules] = useState<Capsule[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { token } = useAuth();

  const loadCapsules = useCallback(async () => {
    if (!token) {
      setCapsules([]);
      setIsLoading(false);
      return;
    }
    
    try {
      setIsLoading(true);
      const response = await fetch(`${baseUrl}/api/capsules`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!response.ok) throw new Error('Failed to load capsules');
      const data = await response.json();
      setCapsules(data);
    } catch (e) {
      console.error('Failed to load capsules', e);
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadCapsules();
  }, [loadCapsules]);

  const addCapsule = async (capsuleData: Omit<Capsule, 'id' | 'createdAt' | 'isOpened'>) => {
    if (!token) return;
    const newCapsule = {
      ...capsuleData,
      id: Date.now().toString() + Math.random().toString(36).substring(2, 9),
    };
    
    try {
      const response = await fetch(`${baseUrl}/api/capsules`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}` 
        },
        body: JSON.stringify(newCapsule),
      });
      if (!response.ok) throw new Error('Failed to add capsule');
      await loadCapsules();
      if (Platform.OS !== 'web') {
        scheduleLocalNotification(newCapsule.title, new Date(newCapsule.unlockDate)).catch(console.error);
      }
    } catch (e) {
      console.error(e);
      throw e;
    }
  };

  const updateCapsule = async (id: string, updates: Partial<Capsule>) => {
    if (!token) return;
    try {
      const response = await fetch(`${baseUrl}/api/capsules/${id}`, {
        method: 'PATCH',
        headers: { 
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}` 
        },
        body: JSON.stringify(updates),
      });
      if (!response.ok) throw new Error('Failed to update capsule');
      await loadCapsules();
    } catch (e) {
      console.error(e);
      throw e;
    }
  };

  const deleteCapsule = async (id: string) => {
    if (!token) return;
    try {
      const response = await fetch(`${baseUrl}/api/capsules/${id}`, {
        method: 'DELETE',
        headers: { 
          Authorization: `Bearer ${token}` 
        },
      });
      if (!response.ok) throw new Error('Failed to delete capsule');
      await loadCapsules();
    } catch (e) {
      console.error(e);
      throw e;
    }
  };

  return (
    <CapsuleContext.Provider value={{
      capsules,
      addCapsule,
      updateCapsule,
      deleteCapsule,
      refreshCapsules: loadCapsules,
      isLoading
    }}>
      {children}
    </CapsuleContext.Provider>
  );
}

export const useCapsules = () => {
  const context = useContext(CapsuleContext);
  if (!context) throw new Error('useCapsules must be used within CapsuleProvider');
  return context;
};
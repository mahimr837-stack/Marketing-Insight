import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface Capsule {
  id: string;
  title: string;
  message: string;
  unlockDate: string;
  createdAt: string;
  isOpened: boolean;
  mood?: string;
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

export function CapsuleProvider({ children }: { children: React.ReactNode }) {
  const [capsules, setCapsules] = useState<Capsule[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadCapsules = async () => {
    try {
      setIsLoading(true);
      const data = await AsyncStorage.getItem('time_capsules_v1');
      if (data) {
        setCapsules(JSON.parse(data));
      }
    } catch (e) {
      console.error('Failed to load capsules', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadCapsules();
  }, []);

  const addCapsule = async (capsuleData: Omit<Capsule, 'id' | 'createdAt' | 'isOpened'>) => {
    const newCapsule: Capsule = {
      ...capsuleData,
      id: Date.now().toString() + Math.random().toString(36).substring(2, 11),
      createdAt: new Date().toISOString(),
      isOpened: false,
    };
    
    const updated = [...capsules, newCapsule];
    setCapsules(updated);
    await AsyncStorage.setItem('time_capsules_v1', JSON.stringify(updated));
  };

  const updateCapsule = async (id: string, updates: Partial<Capsule>) => {
    const updated = capsules.map(c => c.id === id ? { ...c, ...updates } : c);
    setCapsules(updated);
    await AsyncStorage.setItem('time_capsules_v1', JSON.stringify(updated));
  };

  const deleteCapsule = async (id: string) => {
    const updated = capsules.filter(c => c.id !== id);
    setCapsules(updated);
    await AsyncStorage.setItem('time_capsules_v1', JSON.stringify(updated));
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

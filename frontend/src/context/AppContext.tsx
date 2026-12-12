import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { api, errorMessage, getToken } from '../services/api';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  message?: string;
}

interface AppContextType {
  shortlist: string[];
  compareList: string[];
  toasts: ToastMessage[];
  toggleShortlist: (instituteId: string) => void;
  isInShortlist: (instituteId: string) => boolean;
  toggleCompare: (instituteId: string) => void;
  isInCompare: (instituteId: string) => boolean;
  clearCompare: () => void;
  showToast: (title: string, message?: string, type?: 'success' | 'error' | 'info') => void;
  removeToast: (id: string) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);
const emptyIds: string[] = [];

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [saved, setSaved] = useState<{ userId?: string; ids: string[] }>({ ids: [] });
  const [comparison, setComparison] = useState<{ userId?: string; ids: string[] }>({ ids: [] });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const pending = useRef(new Set<string>());
  const userId = user?.role === 'student' ? user.id : undefined;
  const shortlist = userId && saved.userId === userId ? saved.ids : emptyIds;
  const compareList = userId && comparison.userId === userId ? comparison.ids : emptyIds;

  const removeToast = useCallback((id: string) => {
    setToasts(previous => previous.filter(toast => toast.id !== id));
  }, []);

  const showToast = useCallback((title: string, message?: string, type: ToastMessage['type'] = 'info') => {
    const id = crypto.randomUUID();
    setToasts(previous => [...previous, { id, title, message, type }]);
    window.setTimeout(() => removeToast(id), 4500);
  }, [removeToast]);

  useEffect(() => {
    if (!userId) return;
    let current = true;
    api.getShortlist().then(ids => {
      if (current) setSaved({ userId, ids });
    }).catch(error => {
      if (current) showToast('Could not load shortlist', errorMessage(error), 'error');
    });
    return () => { current = false; };
  }, [userId, showToast]);

  const toggleShortlist = async (instituteId: string) => {
    if (!userId) return;
    const token = getToken();
    const key = `${token}:${instituteId}`;
    if (pending.current.has(key)) return;
    pending.current.add(key);
    const add = !shortlist.includes(instituteId);
    try {
      if (saved.userId !== userId) {
        const ids = await api.getShortlist();
        if (token === getToken()) setSaved({ userId, ids });
        showToast('Shortlist loaded', 'Select the institute again to save or remove it.', 'info');
        return;
      }
      await api.setShortlisted(instituteId, add);
      if (token !== getToken()) return;
      setSaved(previous => previous.userId === userId
        ? { userId, ids: add ? [...new Set([...previous.ids, instituteId])] : previous.ids.filter(id => id !== instituteId) }
        : previous);
      if (!add) setComparison(previous => previous.userId === userId
        ? { userId, ids: previous.ids.filter(id => id !== instituteId) } : previous);
      showToast(add ? 'Added to shortlist' : 'Removed from shortlist', undefined, 'success');
    } catch (error) {
      showToast('Could not update shortlist', errorMessage(error), 'error');
    } finally {
      pending.current.delete(key);
    }
  };

  const isInShortlist = (instituteId: string) => shortlist.includes(instituteId);

  const toggleCompare = (instituteId: string) => {
    if (!userId) return;
    if (compareList.includes(instituteId)) {
      setComparison({ userId, ids: compareList.filter(id => id !== instituteId) });
    } else if (!shortlist.includes(instituteId)) {
      showToast('Shortlist the institute first', 'You can compare institutes from your shortlist.', 'info');
    } else if (compareList.length >= 5) {
      showToast('Comparison limit reached', 'Select up to 5 institutes.', 'error');
    } else {
      setComparison({ userId, ids: [...compareList, instituteId] });
    }
  };

  const isInCompare = (instituteId: string) => compareList.includes(instituteId);

  const clearCompare = () => {
    setComparison({ userId, ids: [] });
    showToast('Comparison Cleared', 'All institutes removed from comparison.', 'info');
  };

  return (
    <AppContext.Provider
      value={{
        shortlist,
        compareList,
        toasts,
        toggleShortlist,
        isInShortlist,
        toggleCompare,
        isInCompare,
        clearCompare,
        showToast,
        removeToast
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};

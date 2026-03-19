import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from './AuthContext';

export interface Friend { friendshipId: number; username: string; userId: number; }
export interface FriendRequest { id: number; fromUsername: string; fromUserId: number; status: string; createdAt: string; }
export interface FriendMessage {
  id: string; senderUsername: string; senderId: number;
  message: string | null; unlockDate: string;
  isOpened: boolean; isNew: boolean; createdAt: string;
}

export interface FriendContextType {
  friends: Friend[];
  friendRequests: FriendRequest[];
  receivedMessages: FriendMessage[];
  hasNewMessages: boolean;
  searchResults: any[];
  isSearching: boolean;
  searchUsers: (q: string) => Promise<void>;
  sendFriendRequest: (toUserId: number) => Promise<void>;
  acceptFriendRequest: (id: number) => Promise<void>;
  sendMessage: (toUserId: number, message: string, unlockDate: string) => Promise<void>;
  openMessage: (id: string) => Promise<FriendMessage>;
  refreshAll: () => Promise<void>;
}

const FriendContext = createContext<FriendContextType | undefined>(undefined);

const baseUrl = process.env.EXPO_PUBLIC_DOMAIN ? `https://${process.env.EXPO_PUBLIC_DOMAIN}` : '';

export function FriendProvider({ children }: { children: React.ReactNode }) {
  const { token } = useAuth();
  
  const [friends, setFriends] = useState<Friend[]>([]);
  const [friendRequests, setFriendRequests] = useState<FriendRequest[]>([]);
  const [receivedMessages, setReceivedMessages] = useState<FriendMessage[]>([]);
  const [hasNewMessages, setHasNewMessages] = useState(false);
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const refreshAll = useCallback(async () => {
    if (!token) {
      setFriends([]);
      setFriendRequests([]);
      setReceivedMessages([]);
      setHasNewMessages(false);
      return;
    }
    
    try {
      const headers = { Authorization: `Bearer ${token}` };
      
      const [friendsRes, requestsRes, messagesRes, hasNewRes] = await Promise.all([
        fetch(`${baseUrl}/api/friends`, { headers }),
        fetch(`${baseUrl}/api/friends/requests`, { headers }),
        fetch(`${baseUrl}/api/friend-messages`, { headers }),
        fetch(`${baseUrl}/api/friend-messages/has-new`, { headers })
      ]);
      
      if (friendsRes.ok) setFriends(await friendsRes.json());
      if (requestsRes.ok) setFriendRequests(await requestsRes.json());
      if (messagesRes.ok) setReceivedMessages(await messagesRes.json());
      if (hasNewRes.ok) setHasNewMessages((await hasNewRes.json()).hasNew);
    } catch (e) {
      console.error('Failed to load friends data', e);
    }
  }, [token]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const searchUsers = async (q: string) => {
    if (!token || !q.trim()) {
      setSearchResults([]);
      return;
    }
    try {
      setIsSearching(true);
      const response = await fetch(`${baseUrl}/api/friends/search?q=${encodeURIComponent(q)}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.ok) {
        setSearchResults(await response.json());
      }
    } catch (e) {
      console.error('Search failed', e);
    } finally {
      setIsSearching(false);
    }
  };

  const sendFriendRequest = async (toUserId: number) => {
    if (!token) return;
    const response = await fetch(`${baseUrl}/api/friends/requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ toUserId })
    });
    if (!response.ok) throw new Error('Failed to send request');
  };

  const acceptFriendRequest = async (id: number) => {
    if (!token) return;
    const response = await fetch(`${baseUrl}/api/friends/requests/${id}/accept`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!response.ok) throw new Error('Failed to accept request');
    await refreshAll();
  };

  const sendMessage = async (toUserId: number, message: string, unlockDate: string) => {
    if (!token) return;
    const response = await fetch(`${baseUrl}/api/friend-messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ toUserId, message, unlockDate })
    });
    if (!response.ok) throw new Error('Failed to send message');
  };

  const openMessage = async (id: string): Promise<FriendMessage> => {
    if (!token) throw new Error('No token');
    const response = await fetch(`${baseUrl}/api/friend-messages/${id}/open`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!response.ok) throw new Error('Failed to open message');
    const openedMsg = await response.json();
    await refreshAll();
    return openedMsg;
  };

  return (
    <FriendContext.Provider value={{
      friends, friendRequests, receivedMessages, hasNewMessages, searchResults, isSearching,
      searchUsers, sendFriendRequest, acceptFriendRequest, sendMessage, openMessage, refreshAll
    }}>
      {children}
    </FriendContext.Provider>
  );
}

export const useFriends = () => {
  const context = useContext(FriendContext);
  if (!context) throw new Error('useFriends must be used within FriendProvider');
  return context;
};

import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable, TextInput, Platform, ScrollView, KeyboardAvoidingView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import DateTimePicker from '@react-native-community/datetimepicker';

import { useFriends } from '../context/FriendContext';
import { Colors } from '../constants/colors';
import { WebCalendar } from './create';

const isWeb = Platform.OS === 'web';
const isIOS = Platform.OS === 'ios';
const isAndroid = Platform.OS === 'android';

const tomorrow = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(0, 0, 0, 0);
  return d;
};

const formatDate = (d: Date) =>
  `${d.toLocaleString('default', { month: 'short' })} ${d.getDate()}, ${d.getFullYear()}`;

export default function BuryScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { friends, searchResults, friendRequests, searchUsers, sendFriendRequest, acceptFriendRequest, sendMessage, refreshAll } = useFriends();
  
  const [activeTab, setActiveTab] = useState<'friends' | 'search' | 'requests'>('friends');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Composer state
  const [composerOpen, setComposerOpen] = useState(false);
  const [selectedFriend, setSelectedFriend] = useState<any>(null);
  const [message, setMessage] = useState('');
  const [unlockDate, setUnlockDate] = useState<Date>(tomorrow());
  const [hasTime, setHasTime] = useState(false);
  
  // Date picker state
  const [showPicker, setShowPicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);

  // Debounce search
  useEffect(() => {
    if (activeTab === 'search') {
      const timeout = setTimeout(() => {
        searchUsers(searchQuery);
      }, 500);
      return () => clearTimeout(timeout);
    }
  }, [searchQuery, activeTab]);

  useEffect(() => {
    refreshAll();
  }, []);

  const handleSend = async () => {
    if (!selectedFriend || !message.trim()) return;
    try {
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await sendMessage(selectedFriend.userId, message.trim(), unlockDate.toISOString());
      setComposerOpen(false);
      setMessage('');
      setUnlockDate(tomorrow());
      setHasTime(false);
    } catch (e) {
      console.error(e);
    }
  };

  const paddingTop = isWeb ? 67 : Math.max(insets.top, 20);
  const paddingBottom = isWeb ? 34 : Math.max(insets.bottom, 20);

  return (
    <View style={[styles.container, { paddingTop }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.iconBtn}>
          <Feather name="arrow-left" size={24} color={Colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>পুঁতে রাখো</Text>
        <View style={styles.iconBtn} />
      </View>

      <View style={styles.tabs}>
        {(['friends', 'search', 'requests'] as const).map(tab => (
          <Pressable 
            key={tab} 
            style={[styles.tab, activeTab === tab && styles.activeTab]}
            onPress={() => setActiveTab(tab)}
          >
            <Text style={[styles.tabText, activeTab === tab && styles.activeTabText]}>
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
              {tab === 'requests' && friendRequests.length > 0 && ` (${friendRequests.length})`}
            </Text>
          </Pressable>
        ))}
      </View>

      {activeTab === 'friends' && (
        <FlatList
          data={friends}
          keyExtractor={item => item.friendshipId.toString()}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <View style={styles.userCard}>
              <View style={styles.userInfo}>
                <View style={styles.avatar}><Feather name="user" size={20} color={Colors.accent} /></View>
                <Text style={styles.username}>{item.username}</Text>
              </View>
              <Pressable 
                style={styles.actionBtn}
                onPress={() => {
                  setSelectedFriend(item);
                  setComposerOpen(true);
                }}
              >
                <Feather name="send" size={18} color={Colors.background} />
              </Pressable>
            </View>
          )}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>No friends yet. Search to add someone.</Text>
            </View>
          }
        />
      )}

      {activeTab === 'search' && (
        <View style={styles.searchContainer}>
          <TextInput
            style={styles.searchInput}
            placeholder="Search by username..."
            placeholderTextColor={Colors.textSecondary}
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCapitalize="none"
          />
          <FlatList
            data={searchResults}
            keyExtractor={item => item.userId.toString()}
            contentContainerStyle={styles.listContent}
            renderItem={({ item }) => (
              <View style={styles.userCard}>
                <View style={styles.userInfo}>
                  <View style={styles.avatar}><Feather name="search" size={20} color={Colors.accent} /></View>
                  <Text style={styles.username}>{item.username}</Text>
                </View>
                {item.isFriend ? (
                  <View style={styles.disabledBtn}><Text style={styles.disabledBtnText}>Friends</Text></View>
                ) : item.requestPending ? (
                  <View style={styles.disabledBtn}><Text style={styles.disabledBtnText}>Pending</Text></View>
                ) : (
                  <Pressable 
                    style={styles.addBtn}
                    onPress={async () => {
                      await sendFriendRequest(item.userId);
                      searchUsers(searchQuery);
                    }}
                  >
                    <Text style={styles.addBtnText}>Add Friend</Text>
                  </Pressable>
                )}
              </View>
            )}
          />
        </View>
      )}

      {activeTab === 'requests' && (
        <FlatList
          data={friendRequests}
          keyExtractor={item => item.id.toString()}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <View style={styles.userCard}>
              <View style={styles.userInfo}>
                <View style={styles.avatar}><Feather name="user-plus" size={20} color={Colors.accent} /></View>
                <Text style={styles.username}>{item.fromUsername}</Text>
              </View>
              <Pressable 
                style={styles.addBtn}
                onPress={() => acceptFriendRequest(item.id)}
              >
                <Text style={styles.addBtnText}>Accept</Text>
              </Pressable>
            </View>
          )}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>No pending requests.</Text>
            </View>
          }
        />
      )}

      {composerOpen && (
        <KeyboardAvoidingView 
          style={styles.composerOverlay} 
          behavior={isIOS ? 'padding' : undefined}
        >
          <View style={[styles.composerContainer, { paddingBottom }]}>
            <View style={styles.composerHeader}>
              <Text style={styles.composerTitle}>Message to {selectedFriend?.username}</Text>
              <Pressable onPress={() => setComposerOpen(false)}>
                <Feather name="x" size={24} color={Colors.textSecondary} />
              </Pressable>
            </View>
            
            <ScrollView style={styles.composerScroll}>
              <TextInput
                style={styles.composerInput}
                placeholder={`Write your message to ${selectedFriend?.username}...`}
                placeholderTextColor={Colors.textSecondary}
                value={message}
                onChangeText={setMessage}
                multiline
                textAlignVertical="top"
              />

              <Text style={styles.label}>Unlock Date</Text>
              <Pressable style={styles.dateTrigger} onPress={() => setShowPicker(true)}>
                <Feather name="calendar" size={18} color={Colors.accent} />
                <Text style={styles.dateText}>{formatDate(unlockDate)}</Text>
              </Pressable>
              
              {isWeb && showPicker && (
                <WebCalendar value={unlockDate} onChange={(d) => {
                  setUnlockDate(d);
                  setShowPicker(false);
                }} />
              )}
              
              {!isWeb && showPicker && (
                <DateTimePicker
                  value={unlockDate}
                  mode="date"
                  display="default"
                  minimumDate={tomorrow()}
                  onChange={(e, d) => {
                    setShowPicker(false);
                    if (d) setUnlockDate(d);
                  }}
                />
              )}

              <Text style={styles.label}>Unlock Time (Optional)</Text>
              <View style={styles.dateTrigger}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                  <Feather name="clock" size={18} color={hasTime ? Colors.accent : Colors.textSecondary} />
                  <Text style={styles.dateText}>
                    {hasTime ? unlockDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Any time'}
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  {hasTime && (
                    <Pressable onPress={() => setHasTime(false)} style={styles.timeActionBtn}>
                      <Text style={styles.timeActionText}>Clear</Text>
                    </Pressable>
                  )}
                  {!isWeb && (
                    <Pressable onPress={() => setShowTimePicker(true)} style={styles.timeActionBtn}>
                      <Text style={styles.timeActionText}>Set Time</Text>
                    </Pressable>
                  )}
                </View>
              </View>

              {isWeb && (
                <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
                  <TextInput 
                    style={[styles.composerInput, { flex: 1, height: 48, marginBottom: 0 }]} 
                    placeholder="Hour (0-23)" 
                    keyboardType="number-pad"
                    placeholderTextColor={Colors.textSecondary}
                    onChangeText={(t) => {
                      const h = parseInt(t, 10);
                      if (!isNaN(h) && h >= 0 && h <= 23) {
                        const newD = new Date(unlockDate);
                        newD.setHours(h);
                        setUnlockDate(newD);
                        setHasTime(true);
                      }
                    }}
                  />
                  <TextInput 
                    style={[styles.composerInput, { flex: 1, height: 48, marginBottom: 0 }]} 
                    placeholder="Minute (0-59)" 
                    keyboardType="number-pad"
                    placeholderTextColor={Colors.textSecondary}
                    onChangeText={(t) => {
                      const m = parseInt(t, 10);
                      if (!isNaN(m) && m >= 0 && m <= 59) {
                        const newD = new Date(unlockDate);
                        newD.setMinutes(m);
                        setUnlockDate(newD);
                        setHasTime(true);
                      }
                    }}
                  />
                </View>
              )}

              {!isWeb && showTimePicker && (
                <DateTimePicker
                  value={unlockDate}
                  mode="time"
                  display="default"
                  onChange={(e, d) => {
                    setShowTimePicker(false);
                    if (d) {
                      const newD = new Date(unlockDate);
                      newD.setHours(d.getHours(), d.getMinutes());
                      setUnlockDate(newD);
                      setHasTime(true);
                    }
                  }}
                />
              )}

              <Pressable 
                style={styles.surpriseBtn}
                onPress={() => {
                  const futureDays = Math.floor(Math.random() * 30) + 1;
                  const d = new Date();
                  d.setDate(d.getDate() + futureDays);
                  const h = Math.floor(Math.random() * 18) + 6;
                  const m = Math.random() < 0.5 ? 0 : 30;
                  d.setHours(h, m, 0, 0);
                  setUnlockDate(d);
                  setHasTime(true);
                }}
              >
                <Feather name="shuffle" size={16} color={Colors.accent} />
                <Text style={styles.surpriseBtnText}>Get Surprised</Text>
              </Pressable>
              
              <Pressable 
                style={[styles.sealBtn, !message.trim() && { opacity: 0.5 }]} 
                onPress={handleSend}
                disabled={!message.trim()}
              >
                <Text style={styles.sealBtnText}>Seal & Send</Text>
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  headerTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 18, color: Colors.text },
  iconBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  tabs: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 12,
    marginBottom: 16,
  },
  tab: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  activeTab: { backgroundColor: Colors.card, borderColor: Colors.accent },
  tabText: { fontFamily: 'Inter_500Medium', fontSize: 14, color: Colors.textSecondary },
  activeTabText: { color: Colors.accent },
  listContent: { padding: 20, gap: 12 },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.card,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  userInfo: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(212, 160, 84, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  username: { fontFamily: 'Inter_600SemiBold', fontSize: 16, color: Colors.text },
  actionBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: Colors.accent,
  },
  addBtnText: { fontFamily: 'Inter_600SemiBold', fontSize: 14, color: Colors.background },
  disabledBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: Colors.cardBorder,
  },
  disabledBtnText: { fontFamily: 'Inter_500Medium', fontSize: 14, color: Colors.textSecondary },
  emptyState: { padding: 40, alignItems: 'center' },
  emptyText: { fontFamily: 'Inter_400Regular', fontSize: 15, color: Colors.textSecondary, textAlign: 'center' },
  searchContainer: { flex: 1 },
  searchInput: {
    marginHorizontal: 20,
    backgroundColor: Colors.card,
    borderRadius: 12,
    padding: 16,
    color: Colors.text,
    fontFamily: 'Inter_400Regular',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  
  // Composer
  composerOverlay: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  composerContainer: {
    backgroundColor: Colors.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    height: '80%',
    padding: 24,
  },
  composerHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  composerTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 18, color: Colors.text },
  composerScroll: { flex: 1 },
  composerInput: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 16,
    height: 120,
    color: Colors.text,
    fontFamily: 'Inter_400Regular',
    fontSize: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  label: { fontFamily: 'Inter_500Medium', fontSize: 12, color: Colors.textSecondary, textTransform: 'uppercase', marginBottom: 8 },
  dateTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.card,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    marginBottom: 12,
  },
  dateText: { fontFamily: 'Inter_600SemiBold', fontSize: 16, color: Colors.text },
  surpriseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.accent,
    marginBottom: 24,
  },
  surpriseBtnText: { fontFamily: 'Inter_500Medium', fontSize: 14, color: Colors.accent },
  sealBtn: {
    backgroundColor: Colors.accent,
    padding: 16,
    borderRadius: 16,
    alignItems: 'center',
  },
  sealBtnText: { fontFamily: 'Inter_600SemiBold', fontSize: 16, color: Colors.background },
});
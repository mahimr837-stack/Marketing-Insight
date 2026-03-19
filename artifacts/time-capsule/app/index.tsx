import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable, Animated, Platform, Alert, RefreshControl } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { useCapsules, Capsule } from '../context/CapsuleContext';
import { useAuth } from '../context/AuthContext';
import { useFriends } from '../context/FriendContext';
import { checkNotificationPermission, requestNotificationPermission } from './_layout';
import { Colors } from '../constants/colors';

const isWeb = Platform.OS === 'web';

const AnimatedPressable = ({ children, onPress, onLongPress, style }: any) => {
  const scale = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(scale, {
      toValue: 0.96,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Pressable
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onPress={onPress}
      onLongPress={onLongPress}
    >
      <Animated.View style={[style, { transform: [{ scale }] }]}>
        {children}
      </Animated.View>
    </Pressable>
  );
};

const CapsuleCard = ({ item, onDelete, index }: { item: Capsule; onDelete: (id: string) => void; index: number }) => {
  const router = useRouter();
  const translateY = useRef(new Animated.Value(50)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;

  const isUnlocked = new Date() >= new Date(item.unlockDate);
  const status = item.isOpened ? 'opened' : (isUnlocked ? 'ready' : 'locked');

  useEffect(() => {
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: 0,
        duration: 400,
        delay: index * 100,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 400,
        delay: index * 100,
        useNativeDriver: true,
      })
    ]).start();

    if (status === 'ready') {
      Animated.loop(
        Animated.sequence([
          Animated.timing(glowAnim, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: false,
          }),
          Animated.timing(glowAnim, {
            toValue: 0,
            duration: 1000,
            useNativeDriver: false,
          })
        ])
      ).start();
    }
  }, [status]);

  const handlePress = () => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push(`/capsule/${item.id}`);
  };

  const handleLongPress = () => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    if (isWeb) {
      if (window.confirm("Delete this capsule?")) {
        onDelete(item.id);
      }
    } else {
      Alert.alert(
        "Delete Capsule",
        "Are you sure you want to delete this memory?",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Delete", style: "destructive", onPress: () => onDelete(item.id) }
        ]
      );
    }
  };

  const daysRemaining = Math.max(0, Math.ceil((new Date(item.unlockDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)));
  
  const formatDate = (isoString: string) => {
    const d = new Date(isoString);
    return `${d.toLocaleString('default', { month: 'short' })} ${d.getDate()}, ${d.getFullYear()}`;
  };

  const borderColor = glowAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [Colors.cardBorder, Colors.accent]
  });

  return (
    <AnimatedPressable onPress={handlePress} onLongPress={handleLongPress}>
      <Animated.View style={[
        styles.card, 
        { opacity, transform: [{ translateY }] },
        status === 'ready' && { borderColor, borderWidth: 1 }
      ]}>
        <View style={styles.cardHeader}>
          {status === 'locked' && <Feather name="lock" size={24} color={Colors.locked} />}
          {status === 'ready' && <Feather name="unlock" size={24} color={Colors.accent} />}
          {status === 'opened' && <Feather name="mail" size={24} color={Colors.textSecondary} />}
          
          <View style={styles.cardHeaderRight}>
            {item.mood && (
              <View style={styles.moodBadge}>
                <Text style={styles.moodText}>{item.mood}</Text>
              </View>
            )}
          </View>
        </View>

        <Text style={styles.cardTitle} numberOfLines={1}>{item.title}</Text>

        {status === 'locked' && (
          <View style={styles.cardFooter}>
            <Text style={styles.dateText}>Sealed {formatDate(item.createdAt)}</Text>
          </View>
        )}

        {status === 'ready' && (
          <View style={styles.cardFooter}>
            <Text style={[styles.statusText, { color: Colors.accent }]}>Tap to open</Text>
            <Text style={styles.dateText}>Ready since {formatDate(item.unlockDate)}</Text>
          </View>
        )}

        {status === 'opened' && (
          <View>
            <Text style={styles.previewText} numberOfLines={2}>{item.message}</Text>
            <View style={styles.cardFooter}>
              <Text style={styles.statusText}>Opened {formatDate(item.unlockDate)}</Text>
            </View>
          </View>
        )}
      </Animated.View>
    </AnimatedPressable>
  );
};

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { capsules, deleteCapsule, refreshCapsules, isLoading } = useCapsules();
  const { username, logout, token } = useAuth();
  const { hasNewMessages } = useFriends();
  const [refreshing, setRefreshing] = useState(false);
  const [hasNotifPerm, setHasNotifPerm] = useState(true);

  useFocusEffect(
    React.useCallback(() => {
      refreshCapsules();
      if (!isWeb) {
        checkNotificationPermission().then(setHasNotifPerm);
      }
    }, [refreshCapsules])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshCapsules();
    setRefreshing(false);
  };

  const handleCreate = () => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push('/create');
  };

  const handleLogout = () => {
    if (isWeb) {
      if (window.confirm("Log out?")) {
        logout();
      }
    } else {
      Alert.alert(
        "Log out?",
        "Are you sure you want to log out?",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Log out", style: "destructive", onPress: () => logout() }
        ]
      );
    }
  };

  const paddingTop = isWeb ? 67 : insets.top;
  const paddingBottom = isWeb ? 34 : Math.max(insets.bottom, 20);

  const renderEmpty = () => (
    <View style={styles.emptyContainer}>
      <View style={styles.emptyIconContainer}>
        <Feather name="box" size={48} color={Colors.accentSecondary} opacity={0.5} />
      </View>
      <Text style={styles.emptyTitle}>No memories sealed</Text>
      <Text style={styles.emptyText}>Create your first time capsule to send a message to your future self.</Text>
      <Pressable style={styles.emptyButton} onPress={handleCreate}>
        <Text style={styles.emptyButtonText}>Create Capsule</Text>
      </Pressable>
    </View>
  );

  return (
    <View style={[styles.container, { paddingTop }]}>
      <View style={styles.header}>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.title}>Time Capsule</Text>
          <Text style={styles.subtitle}>Welcome back, {username}</Text>
        </View>
        <View style={styles.headerRight}>
          <Pressable 
            style={({ pressed }) => [styles.iconButton, pressed && { opacity: 0.8 }]} 
            onPress={handleLogout}
          >
            <Feather name="log-out" size={20} color={Colors.textSecondary} />
          </Pressable>
          <Pressable 
            style={({ pressed }) => [styles.createButton, pressed && { opacity: 0.8 }]} 
            onPress={handleCreate}
          >
            <Feather name="plus" size={24} color={Colors.background} />
          </Pressable>
        </View>
      </View>

      <View style={styles.navRow}>
        <Pressable 
          style={({ pressed }) => [styles.navBtn, pressed && { opacity: 0.8 }]}
          onPress={() => router.push('/bury')}
        >
          <Feather name="users" size={16} color={Colors.text} />
          <Text style={styles.navBtnText}>পুঁতে রাখো</Text>
        </Pressable>
        <Pressable 
          style={({ pressed }) => [styles.navBtn, pressed && { opacity: 0.8 }]}
          onPress={() => router.push('/records')}
        >
          <Feather name="inbox" size={16} color={Colors.text} />
          <Text style={styles.navBtnText}>নথিপত্র</Text>
          {hasNewMessages && <View style={styles.navBadge} />}
        </Pressable>
      </View>

      {!hasNotifPerm && !isWeb && (
        <View style={styles.notifBanner}>
          <View style={styles.notifBannerLeft}>
            <Feather name="bell" size={20} color={Colors.accent} />
            <Text style={styles.notifBannerText}>Get Notified when capsules unlock</Text>
          </View>
          <Pressable 
            style={styles.notifAllowBtn}
            onPress={async () => {
              if (token) {
                const granted = await requestNotificationPermission(token);
                setHasNotifPerm(granted);
              }
            }}
          >
            <Text style={styles.notifAllowText}>Allow</Text>
          </Pressable>
        </View>
      )}

      <FlatList
        data={[...capsules].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())}
        keyExtractor={item => item.id}
        renderItem={({ item, index }) => <CapsuleCard item={item} index={index} onDelete={deleteCapsule} />}
        contentContainerStyle={[styles.listContent, { paddingBottom }]}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={!isLoading ? renderEmpty : null}
        refreshControl={
          <RefreshControl 
            refreshing={refreshing} 
            onRefresh={onRefresh} 
            tintColor={Colors.accent}
            colors={[Colors.accent]}
          />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingBottom: 20,
  },
  headerTitleContainer: {
    flex: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  title: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 28,
    color: Colors.text,
  },
  subtitle: {
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    color: Colors.textSecondary,
    marginTop: 4,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.card,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  createButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: Colors.accent,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  navRow: {
    flexDirection: 'row',
    paddingHorizontal: 24,
    gap: 12,
    marginBottom: 16,
  },
  navBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  navBtnText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
    color: Colors.text,
  },
  navBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.destructive,
  },
  notifBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(212, 160, 84, 0.1)',
    marginHorizontal: 24,
    marginBottom: 16,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(212, 160, 84, 0.3)',
  },
  notifBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  notifBannerText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 13,
    color: Colors.accent,
    flex: 1,
  },
  notifAllowBtn: {
    backgroundColor: Colors.accent,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  notifAllowText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 12,
    color: Colors.background,
  },
  listContent: {
    paddingHorizontal: 24,
    paddingTop: 8,
    flexGrow: 1,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  cardHeaderRight: {
    flexDirection: 'row',
  },
  moodBadge: {
    backgroundColor: 'rgba(212, 160, 84, 0.1)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(212, 160, 84, 0.3)',
  },
  moodText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 12,
    color: Colors.accentSecondary,
  },
  cardTitle: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 18,
    color: Colors.text,
    marginBottom: 16,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  statusText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
    color: Colors.textSecondary,
  },
  dateText: {
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    color: Colors.textSecondary,
    opacity: 0.7,
  },
  previewText: {
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyIconContainer: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: Colors.card,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  emptyTitle: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 20,
    color: Colors.text,
    marginBottom: 8,
  },
  emptyText: {
    fontFamily: 'Inter_400Regular',
    fontSize: 15,
    color: Colors.textSecondary,
    textAlign: 'center',
    paddingHorizontal: 32,
    marginBottom: 32,
    lineHeight: 22,
  },
  emptyButton: {
    backgroundColor: Colors.card,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: Colors.accent,
  },
  emptyButtonText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 15,
    color: Colors.accent,
  },
});
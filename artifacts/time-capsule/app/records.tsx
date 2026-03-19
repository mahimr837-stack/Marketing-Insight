import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable, Platform, Modal, Animated, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { useFriends, FriendMessage } from '../context/FriendContext';
import { Colors } from '../constants/colors';

const isWeb = Platform.OS === 'web';

const formatDate = (isoString: string) => {
  const d = new Date(isoString);
  return `${d.toLocaleString('default', { month: 'short' })} ${d.getDate()}, ${d.getFullYear()}`;
};

export default function RecordsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { receivedMessages, refreshAll, openMessage } = useFriends();
  
  const [selectedMsg, setSelectedMsg] = useState<FriendMessage | null>(null);
  const [modalType, setModalType] = useState<'none' | 'locked' | 'animating' | 'content'>('none');

  // Animation values
  const shakeAnim = useRef(new Animated.Value(0)).current;
  const crackAnim = useRef(new Animated.Value(0)).current;
  const topHalfY = useRef(new Animated.Value(0)).current;
  const bottomHalfY = useRef(new Animated.Value(0)).current;
  const halfOpacity = useRef(new Animated.Value(1)).current;
  const msgOpacity = useRef(new Animated.Value(0)).current;
  const msgScale = useRef(new Animated.Value(0.9)).current;

  useEffect(() => {
    refreshAll();
  }, []);

  const handlePressCard = (msg: FriendMessage) => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    
    if (msg.isOpened) {
      setSelectedMsg(msg);
      setModalType('content');
      return;
    }

    const isLocked = new Date() < new Date(msg.unlockDate);
    if (isLocked) {
      setSelectedMsg(msg);
      setModalType('locked');
      return;
    }

    // Begin unlock animation
    setSelectedMsg(msg);
    setModalType('animating');

    // Reset anims
    shakeAnim.setValue(0);
    crackAnim.setValue(0);
    topHalfY.setValue(0);
    bottomHalfY.setValue(0);
    halfOpacity.setValue(1);
    msgOpacity.setValue(0);
    msgScale.setValue(0.9);

    Animated.sequence([
      // Phase 1: Shake
      Animated.sequence(
        Array(5).fill(null).map(() => 
          Animated.sequence([
            Animated.timing(shakeAnim, { toValue: 8, duration: 40, useNativeDriver: true }),
            Animated.timing(shakeAnim, { toValue: -8, duration: 40, useNativeDriver: true })
          ])
        )
      ),
      Animated.timing(shakeAnim, { toValue: 0, duration: 40, useNativeDriver: true }),
      
      // Phase 2: Crack (wait a bit)
      Animated.timing(crackAnim, { toValue: 1, duration: 500, useNativeDriver: false }),
      
      // Phase 3: Slide halves
      Animated.parallel([
        Animated.timing(topHalfY, { toValue: -200, duration: 600, useNativeDriver: true }),
        Animated.timing(bottomHalfY, { toValue: 200, duration: 600, useNativeDriver: true }),
        Animated.timing(halfOpacity, { toValue: 0, duration: 600, useNativeDriver: true })
      ]),

      // Phase 4: Message fade in
      Animated.parallel([
        Animated.timing(msgOpacity, { toValue: 1, duration: 500, useNativeDriver: true }),
        Animated.timing(msgScale, { toValue: 1, duration: 500, useNativeDriver: true })
      ])
    ]).start(async () => {
      try {
        const opened = await openMessage(msg.id);
        setSelectedMsg(opened);
        setModalType('content');
      } catch (e) {
        setModalType('none');
        console.error(e);
      }
    });
  };

  const paddingTop = isWeb ? 67 : Math.max(insets.top, 20);
  const paddingBottom = isWeb ? 34 : Math.max(insets.bottom, 20);

  const crackWidth = crackAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%']
  });

  return (
    <View style={[styles.container, { paddingTop }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.iconBtn}>
          <Feather name="arrow-left" size={24} color={Colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>নথিপত্র</Text>
        <View style={styles.iconBtn} />
      </View>

      <FlatList
        data={[...receivedMessages].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())}
        keyExtractor={item => item.id}
        contentContainerStyle={[styles.listContent, { paddingBottom }]}
        renderItem={({ item }) => {
          const isLocked = new Date() < new Date(item.unlockDate);
          const statusText = item.isOpened ? 'Revealed' : 'Sealed';
          
          return (
            <Pressable 
              style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]}
              onPress={() => handlePressCard(item)}
            >
              {item.isNew && <View style={styles.newBadge} />}
              <View style={styles.cardHeader}>
                <View style={styles.senderInfo}>
                  <Feather name="user" size={16} color={Colors.textSecondary} />
                  <Text style={styles.senderName}>{item.senderUsername}</Text>
                </View>
                <Text style={[styles.statusBadge, item.isOpened ? { color: Colors.textSecondary } : { color: Colors.accent }]}>
                  {statusText}
                </Text>
              </View>
              
              <View style={styles.cardBody}>
                {item.isOpened ? (
                  <Text style={styles.previewText} numberOfLines={2}>{item.message}</Text>
                ) : (
                  <Text style={styles.lockedText}>Message sealed until {formatDate(item.unlockDate)}</Text>
                )}
              </View>

              <Text style={styles.dateText}>
                {item.isOpened ? 'Opened ' : 'Opens '}{formatDate(item.unlockDate)}
              </Text>
            </Pressable>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Feather name="inbox" size={48} color={Colors.textSecondary} />
            <Text style={styles.emptyTitle}>No messages yet</Text>
            <Text style={styles.emptyText}>When friends seal messages for you, they'll appear here.</Text>
          </View>
        }
      />

      {/* Locked Modal */}
      {modalType === 'locked' && (
        <Modal transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.alertBox}>
              <Feather name="lock" size={32} color={Colors.accent} style={{ marginBottom: 16 }} />
              <Text style={styles.alertTitle}>Sealed</Text>
              <Text style={styles.alertText}>
                This capsule is sealed until {selectedMsg ? formatDate(selectedMsg.unlockDate) : ''}. Check back then!
              </Text>
              <Pressable style={styles.alertBtn} onPress={() => setModalType('none')}>
                <Text style={styles.alertBtnText}>OK</Text>
              </Pressable>
            </View>
          </View>
        </Modal>
      )}

      {/* Animation Modal */}
      {modalType === 'animating' && (
        <Modal transparent>
          <View style={styles.animOverlay}>
            <Animated.View style={[styles.envelopeTop, { transform: [{ translateX: shakeAnim }, { translateY: topHalfY }], opacity: halfOpacity }]}>
              <Feather name="lock" size={48} color={Colors.accent} />
            </Animated.View>
            
            <Animated.View style={[styles.envelopeBottom, { transform: [{ translateX: shakeAnim }, { translateY: bottomHalfY }], opacity: halfOpacity }]} />
            
            <Animated.View style={{ height: 2, backgroundColor: Colors.accent, width: crackWidth, position: 'absolute' }} />
            
            <Animated.View style={[styles.msgContainer, { opacity: msgOpacity, transform: [{ scale: msgScale }] }]}>
              <Text style={styles.msgText}>Unsealing...</Text>
            </Animated.View>
          </View>
        </Modal>
      )}

      {/* Content Modal */}
      <Modal visible={modalType === 'content'} animationType="slide">
        <View style={[styles.contentModal, { paddingTop, paddingBottom }]}>
          <View style={styles.contentHeader}>
            <View>
              <Text style={styles.contentTitle}>From {selectedMsg?.senderUsername}</Text>
              <Text style={styles.contentSubtitle}>Unlocked {selectedMsg ? formatDate(selectedMsg.unlockDate) : ''}</Text>
            </View>
            <Pressable onPress={() => setModalType('none')} style={styles.closeBtn}>
              <Feather name="x" size={24} color={Colors.text} />
            </Pressable>
          </View>
          
          <ScrollView style={styles.contentScroll} contentContainerStyle={{ padding: 24 }}>
            <Text style={styles.fullMessage}>{selectedMsg?.message}</Text>
          </ScrollView>
          
          <View style={styles.contentFooter}>
            <Pressable style={styles.closeActionBtn} onPress={() => setModalType('none')}>
              <Text style={styles.closeActionText}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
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
    borderBottomWidth: 1,
    borderBottomColor: Colors.cardBorder,
  },
  headerTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 18, color: Colors.text },
  iconBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  listContent: { padding: 20, gap: 16 },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  newBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.destructive,
    borderWidth: 2,
    borderColor: Colors.background,
    zIndex: 10,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  senderInfo: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  senderName: { fontFamily: 'Inter_600SemiBold', fontSize: 15, color: Colors.text },
  statusBadge: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  cardBody: { marginBottom: 12 },
  previewText: { fontFamily: 'Inter_400Regular', fontSize: 14, color: Colors.textSecondary, lineHeight: 20 },
  lockedText: { fontFamily: 'Inter_500Medium', fontSize: 14, color: Colors.textSecondary, fontStyle: 'italic' },
  dateText: { fontFamily: 'Inter_400Regular', fontSize: 12, color: Colors.textSecondary, opacity: 0.7 },
  
  emptyState: { padding: 40, alignItems: 'center', gap: 12, marginTop: 40 },
  emptyTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 18, color: Colors.text },
  emptyText: { fontFamily: 'Inter_400Regular', fontSize: 15, color: Colors.textSecondary, textAlign: 'center' },

  // Modals
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  alertBox: {
    backgroundColor: Colors.card,
    borderRadius: 24,
    padding: 24,
    width: '100%',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  alertTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 20, color: Colors.text, marginBottom: 8 },
  alertText: { fontFamily: 'Inter_400Regular', fontSize: 15, color: Colors.textSecondary, textAlign: 'center', marginBottom: 24 },
  alertBtn: {
    backgroundColor: Colors.accent,
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 20,
    width: '100%',
    alignItems: 'center',
  },
  alertBtnText: { fontFamily: 'Inter_600SemiBold', fontSize: 16, color: Colors.background },

  // Anim
  animOverlay: { flex: 1, backgroundColor: Colors.background, justifyContent: 'center', alignItems: 'center' },
  envelopeTop: {
    position: 'absolute',
    width: 200,
    height: 100,
    backgroundColor: Colors.card,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingBottom: 20,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderBottomWidth: 0,
    top: '50%',
    marginTop: -100,
  },
  envelopeBottom: {
    position: 'absolute',
    width: 200,
    height: 100,
    backgroundColor: Colors.card,
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 16,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderTopWidth: 0,
    top: '50%',
  },
  msgContainer: { position: 'absolute' },
  msgText: { fontFamily: 'Inter_600SemiBold', fontSize: 24, color: Colors.accent },

  // Content Modal
  contentModal: { flex: 1, backgroundColor: Colors.background },
  contentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 24,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: Colors.cardBorder,
  },
  contentTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 20, color: Colors.text, marginBottom: 4 },
  contentSubtitle: { fontFamily: 'Inter_400Regular', fontSize: 14, color: Colors.textSecondary },
  closeBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'flex-end' },
  contentScroll: { flex: 1 },
  fullMessage: { fontFamily: 'Inter_400Regular', fontSize: 16, color: Colors.text, lineHeight: 26 },
  contentFooter: { padding: 24, borderTopWidth: 1, borderTopColor: Colors.cardBorder },
  closeActionBtn: {
    paddingVertical: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.accent,
    alignItems: 'center',
  },
  closeActionText: { fontFamily: 'Inter_600SemiBold', fontSize: 16, color: Colors.accent },
});
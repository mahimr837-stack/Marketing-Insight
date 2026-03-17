import React, { useEffect, useRef, useState } from 'react';
import { 
  View, Text, StyleSheet, ScrollView, Pressable, Animated, 
  Platform, Dimensions, Clipboard
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { useCapsules } from '../../context/CapsuleContext';
import { Colors } from '../../constants/colors';

const { width, height } = Dimensions.get('window');
const isWeb = Platform.OS === 'web';

const ParticleBackground = () => {
  const particles = Array.from({ length: 30 }).map((_, i) => ({
    id: i,
    left: `${Math.random() * 100}%`,
    top: `${Math.random() * 100}%`,
    size: Math.random() * 3 + 1,
    opacity: Math.random() * 0.5 + 0.1,
  }));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {particles.map(p => (
        <View 
          key={p.id} 
          style={{
            position: 'absolute',
            left: p.left,
            top: p.top,
            width: p.size,
            height: p.size,
            borderRadius: p.size / 2,
            backgroundColor: Colors.accent,
            opacity: p.opacity,
          }} 
        />
      ))}
    </View>
  );
};

export default function CapsuleDetailScreen() {
  const { id } = useLocalSearchParams();
  const { capsules, updateCapsule } = useCapsules();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  
  const capsule = capsules.find(c => c.id === id);
  const [revealState, setRevealState] = useState<'locked' | 'animating' | 'opened'>('locked');
  
  const lockScale = useRef(new Animated.Value(1)).current;
  const lockOpacity = useRef(new Animated.Value(1)).current;
  const contentOpacity = useRef(new Animated.Value(0)).current;
  const contentTranslateY = useRef(new Animated.Value(40)).current;

  useEffect(() => {
    if (!capsule) return;

    const isUnlocked = new Date() >= new Date(capsule.unlockDate);
    
    if (capsule.isOpened) {
      setRevealState('opened');
      contentOpacity.setValue(1);
      contentTranslateY.setValue(0);
    } else if (isUnlocked) {
      // It's unlocked but not opened yet - ready for reveal
      setRevealState('animating');
      startRevealAnimation();
    }
  }, [capsule]);

  const startRevealAnimation = () => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    
    Animated.sequence([
      // Lock pulsates
      Animated.timing(lockScale, { toValue: 1.2, duration: 400, useNativeDriver: true }),
      Animated.timing(lockScale, { toValue: 0.8, duration: 200, useNativeDriver: true }),
      // Lock fades out
      Animated.parallel([
        Animated.timing(lockScale, { toValue: 3, duration: 600, useNativeDriver: true }),
        Animated.timing(lockOpacity, { toValue: 0, duration: 600, useNativeDriver: true })
      ]),
      // Content fades in
      Animated.parallel([
        Animated.timing(contentOpacity, { toValue: 1, duration: 800, useNativeDriver: true }),
        Animated.timing(contentTranslateY, { toValue: 0, duration: 800, useNativeDriver: true })
      ])
    ]).start(() => {
      setRevealState('opened');
      updateCapsule(capsule!.id, { isOpened: true });
    });
  };

  if (!capsule) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>Capsule not found</Text>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <Text style={{color: Colors.text}}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  const paddingTop = isWeb ? 67 : Math.max(insets.top, 20);
  const paddingBottom = isWeb ? 34 : Math.max(insets.bottom, 20);

  const formatDate = (isoString: string) => {
    const d = new Date(isoString);
    return `${d.toLocaleString('default', { month: 'short' })} ${d.getDate()}, ${d.getFullYear()}`;
  };

  const handleShare = () => {
    if (Platform.OS !== 'web') Haptics.selectionAsync();
    const shareText = `"${capsule.title}"\n\n${capsule.message}\n\n- Sealed on ${formatDate(capsule.createdAt)}`;
    Clipboard.setString(shareText);
    alert("Copied to clipboard!");
  };

  if (revealState === 'locked' || revealState === 'animating') {
    const daysRemaining = Math.max(0, Math.ceil((new Date(capsule.unlockDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)));
    const hoursRemaining = Math.max(0, Math.ceil((new Date(capsule.unlockDate).getTime() - new Date().getTime()) / (1000 * 60 * 60)));
    
    return (
      <View style={[styles.container, { paddingTop }]}>
        <ParticleBackground />
        
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.headerBtn}>
            <Feather name="arrow-left" size={24} color={Colors.text} />
          </Pressable>
        </View>

        {revealState === 'locked' ? (
          <View style={styles.lockedContainer}>
            <View style={styles.lockIconContainer}>
              <Feather name="lock" size={64} color={Colors.accent} />
            </View>
            <Text style={styles.lockedTitle}>{capsule.title}</Text>
            <Text style={styles.lockedSubtitle}>This memory is sealed</Text>
            
            <View style={styles.countdownBox}>
              <Text style={styles.countdownText}>
                Opens in {daysRemaining > 0 ? `${daysRemaining} days` : `${hoursRemaining} hours`}
              </Text>
            </View>

            <View style={styles.metadataContainer}>
              <Text style={styles.metadataText}>Created: {formatDate(capsule.createdAt)}</Text>
              <Text style={styles.metadataText}>Unlock date: {formatDate(capsule.unlockDate)}</Text>
            </View>
            
            {capsule.mood && (
              <View style={styles.moodBadge}>
                <Text style={styles.moodText}>{capsule.mood}</Text>
              </View>
            )}
          </View>
        ) : (
          <View style={styles.animatingContainer}>
            <Animated.View style={{ 
              transform: [{ scale: lockScale }], 
              opacity: lockOpacity 
            }}>
              <Feather name={lockOpacity._value > 0.5 ? "lock" : "unlock"} size={80} color={Colors.accent} />
            </Animated.View>
            
            <Animated.View style={[
              StyleSheet.absoluteFill, 
              styles.revealContent,
              { opacity: contentOpacity, transform: [{ translateY: contentTranslateY }] }
            ]}>
              <Text style={styles.revealHeader}>A message from your past self</Text>
              <Text style={styles.revealTitle}>{capsule.title}</Text>
              <ScrollView style={styles.revealScrollView}>
                <Text style={styles.revealMessage}>{capsule.message}</Text>
              </ScrollView>
            </Animated.View>
          </View>
        )}
      </View>
    );
  }

  // OPENED STATE
  const sealedDaysAgo = Math.max(0, Math.ceil((new Date().getTime() - new Date(capsule.createdAt).getTime()) / (1000 * 60 * 60 * 24)));

  return (
    <View style={[styles.container, { paddingTop }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.headerBtn}>
          <Feather name="arrow-left" size={24} color={Colors.text} />
        </Pressable>
        <Pressable onPress={handleShare} style={styles.headerBtn}>
          <Feather name="copy" size={20} color={Colors.text} />
        </Pressable>
      </View>

      <ScrollView 
        contentContainerStyle={[styles.openedContent, { paddingBottom }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.openedCard}>
          <View style={styles.openedCardHeader}>
            <Feather name="mail" size={24} color={Colors.accent} />
            {capsule.mood && (
              <View style={styles.moodBadge}>
                <Text style={styles.moodText}>{capsule.mood}</Text>
              </View>
            )}
          </View>

          <Text style={styles.openedTitle}>{capsule.title}</Text>
          
          <View style={styles.divider} />
          
          <Text style={styles.openedMessage}>{capsule.message}</Text>
          
          <View style={styles.divider} />
          
          <View style={styles.reflectionBox}>
            <Text style={styles.reflectionText}>
              You sealed this {sealedDaysAgo} {sealedDaysAgo === 1 ? 'day' : 'days'} ago.
            </Text>
          </View>

          <View style={styles.datesGrid}>
            <View style={styles.dateCol}>
              <Text style={styles.dateColLabel}>Sealed on</Text>
              <Text style={styles.dateColValue}>{formatDate(capsule.createdAt)}</Text>
            </View>
            <View style={styles.dateCol}>
              <Text style={styles.dateColLabel}>Opened on</Text>
              <Text style={styles.dateColValue}>{formatDate(capsule.unlockDate)}</Text>
            </View>
          </View>
        </View>
      </ScrollView>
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
    paddingHorizontal: 20,
    paddingBottom: 10,
    zIndex: 10,
  },
  headerBtn: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.card,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  errorText: {
    color: Colors.text,
    fontSize: 18,
    textAlign: 'center',
    marginTop: 100,
  },
  backButton: {
    marginTop: 20,
    padding: 10,
    alignSelf: 'center',
    backgroundColor: Colors.card,
    borderRadius: 8,
  },
  lockedContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  lockIconContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(212, 160, 84, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 32,
    borderWidth: 1,
    borderColor: 'rgba(212, 160, 84, 0.3)',
  },
  lockedTitle: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 28,
    color: Colors.text,
    textAlign: 'center',
    marginBottom: 8,
  },
  lockedSubtitle: {
    fontFamily: 'Inter_400Regular',
    fontSize: 16,
    color: Colors.textSecondary,
    marginBottom: 40,
  },
  countdownBox: {
    backgroundColor: Colors.card,
    paddingHorizontal: 32,
    paddingVertical: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    marginBottom: 40,
    shadowColor: Colors.background,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 15,
    elevation: 10,
  },
  countdownText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 24,
    color: Colors.accent,
    textAlign: 'center',
  },
  metadataContainer: {
    alignItems: 'center',
    gap: 8,
    marginBottom: 32,
  },
  metadataText: {
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    color: Colors.textSecondary,
  },
  moodBadge: {
    backgroundColor: 'rgba(212, 160, 84, 0.1)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(212, 160, 84, 0.3)',
  },
  moodText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
    color: Colors.accentSecondary,
  },
  animatingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  revealContent: {
    alignItems: 'center',
    paddingTop: 100,
    paddingHorizontal: 24,
    backgroundColor: Colors.background,
  },
  revealHeader: {
    fontFamily: 'Inter_500Medium',
    fontSize: 16,
    color: Colors.accent,
    textTransform: 'uppercase',
    letterSpacing: 2,
    marginBottom: 16,
  },
  revealTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 32,
    color: Colors.text,
    textAlign: 'center',
    marginBottom: 40,
  },
  revealScrollView: {
    flex: 1,
    width: '100%',
  },
  revealMessage: {
    fontFamily: 'Inter_400Regular',
    fontSize: 18,
    color: Colors.text,
    lineHeight: 28,
    textAlign: 'center',
  },
  openedContent: {
    padding: 24,
  },
  openedCard: {
    backgroundColor: Colors.card,
    borderRadius: 24,
    padding: 32,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    shadowColor: Colors.background,
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.8,
    shadowRadius: 30,
    elevation: 15,
  },
  openedCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  openedTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 28,
    color: Colors.text,
    marginBottom: 24,
    lineHeight: 34,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.cardBorder,
    marginVertical: 24,
  },
  openedMessage: {
    fontFamily: 'Inter_400Regular',
    fontSize: 18,
    color: Colors.text,
    lineHeight: 28,
  },
  reflectionBox: {
    backgroundColor: 'rgba(212, 160, 84, 0.05)',
    padding: 16,
    borderRadius: 12,
    borderLeftWidth: 3,
    borderLeftColor: Colors.accent,
    marginBottom: 32,
  },
  reflectionText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 15,
    color: Colors.accentSecondary,
    fontStyle: 'italic',
  },
  datesGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dateCol: {
    flex: 1,
  },
  dateColLabel: {
    fontFamily: 'Inter_500Medium',
    fontSize: 12,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 4,
  },
  dateColValue: {
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    color: Colors.text,
  },
});

import React, { useState } from 'react';
import { 
  View, Text, StyleSheet, TextInput, Pressable, Platform, ScrollView,
  KeyboardAvoidingView
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { useCapsules } from '../context/CapsuleContext';
import { Colors } from '../constants/colors';

const MOODS = ['Hopeful', 'Excited', 'Nostalgic', 'Reflective'];
const isWeb = Platform.OS === 'web';

export default function CreateScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { addCapsule } = useCapsules();

  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [selectedMood, setSelectedMood] = useState('');
  const [daysToAdd, setDaysToAdd] = useState(1);

  const handleSeal = async () => {
    if (!title.trim() || !message.trim()) return;

    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }

    const unlockDate = new Date();
    unlockDate.setDate(unlockDate.getDate() + daysToAdd);

    await addCapsule({
      title: title.trim(),
      message: message.trim(),
      unlockDate: unlockDate.toISOString(),
      mood: selectedMood || undefined,
    });

    router.back();
  };

  const getUnlockDateString = () => {
    const d = new Date();
    d.setDate(d.getDate() + daysToAdd);
    return `${d.toLocaleString('default', { month: 'short' })} ${d.getDate()}, ${d.getFullYear()}`;
  };

  const paddingTop = isWeb ? 67 : Math.max(insets.top, 20);
  const paddingBottom = isWeb ? 34 : Math.max(insets.bottom, 20);

  const isValid = title.trim().length > 0 && message.trim().length > 0;

  return (
    <KeyboardAvoidingView 
      style={styles.container} 
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.header, { paddingTop }]}>
        <Pressable 
          onPress={() => router.back()} 
          style={({pressed}) => [styles.backButton, pressed && {opacity: 0.7}]}
        >
          <Feather name="x" size={24} color={Colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>Seal a Memory</Text>
        <View style={styles.backButton} /> {/* Placeholder for balance */}
      </View>

      <ScrollView 
        contentContainerStyle={[styles.scrollContent, { paddingBottom: paddingBottom + 100 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.formGroup}>
          <Text style={styles.label}>Title</Text>
          <TextInput
            style={styles.input}
            placeholder="What is this about?"
            placeholderTextColor={Colors.textSecondary}
            value={title}
            onChangeText={setTitle}
            maxLength={50}
          />
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Message</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Dear future me,&#10;&#10;I want you to remember..."
            placeholderTextColor={Colors.textSecondary}
            value={message}
            onChangeText={setMessage}
            multiline
            textAlignVertical="top"
          />
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Mood</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.moodScroll}>
            {MOODS.map(mood => (
              <Pressable
                key={mood}
                style={[
                  styles.moodPill,
                  selectedMood === mood && styles.moodPillSelected
                ]}
                onPress={() => {
                  if (Platform.OS !== 'web') Haptics.selectionAsync();
                  setSelectedMood(mood === selectedMood ? '' : mood);
                }}
              >
                <Text style={[
                  styles.moodPillText,
                  selectedMood === mood && styles.moodPillTextSelected
                ]}>
                  {mood}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Unlock Date</Text>
          <View style={styles.dateSelector}>
            <View style={styles.dateDisplay}>
              <Feather name="calendar" size={20} color={Colors.accent} />
              <Text style={styles.dateDisplayText}>Open on: {getUnlockDateString()}</Text>
            </View>
            
            <View style={styles.daysControls}>
              <Pressable 
                style={styles.dayButton}
                onPress={() => {
                  if (daysToAdd > 1) {
                    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setDaysToAdd(d => d - 1);
                  }
                }}
              >
                <Feather name="minus" size={20} color={daysToAdd > 1 ? Colors.text : Colors.textSecondary} />
              </Pressable>
              
              <View style={styles.daysDisplay}>
                <Text style={styles.daysCount}>{daysToAdd}</Text>
                <Text style={styles.daysLabel}>{daysToAdd === 1 ? 'day' : 'days'}</Text>
              </View>

              <Pressable 
                style={styles.dayButton}
                onPress={() => {
                  if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setDaysToAdd(d => d + 1);
                }}
              >
                <Feather name="plus" size={20} color={Colors.text} />
              </Pressable>
            </View>
          </View>
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom }]}>
        <Pressable 
          style={[styles.sealButton, !isValid && styles.sealButtonDisabled]}
          onPress={isValid ? handleSeal : undefined}
          disabled={!isValid}
        >
          <Feather name="lock" size={20} color={isValid ? Colors.background : Colors.textSecondary} />
          <Text style={[styles.sealButtonText, !isValid && styles.sealButtonTextDisabled]}>
            Seal & Lock
          </Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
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
    paddingHorizontal: 20,
    paddingBottom: 20,
    backgroundColor: Colors.background,
    borderBottomWidth: 1,
    borderBottomColor: Colors.cardBorder,
  },
  headerTitle: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 18,
    color: Colors.text,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  scrollContent: {
    padding: 24,
  },
  formGroup: {
    marginBottom: 32,
  },
  label: {
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
    color: Colors.textSecondary,
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  input: {
    backgroundColor: Colors.card,
    borderRadius: 12,
    padding: 16,
    color: Colors.text,
    fontFamily: 'Inter_400Regular',
    fontSize: 16,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  textArea: {
    height: 160,
    paddingTop: 16,
  },
  moodScroll: {
    flexDirection: 'row',
    marginHorizontal: -4,
  },
  moodPill: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    marginHorizontal: 4,
  },
  moodPillSelected: {
    backgroundColor: 'rgba(212, 160, 84, 0.1)',
    borderColor: Colors.accent,
  },
  moodPillText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
    color: Colors.textSecondary,
  },
  moodPillTextSelected: {
    color: Colors.accent,
  },
  dateSelector: {
    backgroundColor: Colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    overflow: 'hidden',
  },
  dateDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.cardBorder,
    backgroundColor: 'rgba(212, 160, 84, 0.05)',
  },
  dateDisplayText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 16,
    color: Colors.text,
    marginLeft: 12,
  },
  daysControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
  },
  dayButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  daysDisplay: {
    alignItems: 'center',
  },
  daysCount: {
    fontFamily: 'Inter_700Bold',
    fontSize: 24,
    color: Colors.text,
  },
  daysLabel: {
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    color: Colors.textSecondary,
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.background,
    paddingHorizontal: 24,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: Colors.cardBorder,
  },
  sealButton: {
    backgroundColor: Colors.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 16,
    gap: 8,
  },
  sealButtonDisabled: {
    backgroundColor: Colors.cardBorder,
  },
  sealButtonText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 16,
    color: Colors.background,
  },
  sealButtonTextDisabled: {
    color: Colors.textSecondary,
  },
});

import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TextInput, Pressable, Platform, ScrollView,
  KeyboardAvoidingView, Modal
} from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { useCapsules } from '../context/CapsuleContext';
import { Colors } from '../constants/colors';

const MOODS = ['Hopeful', 'Excited', 'Nostalgic', 'Reflective'];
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

// ─── Inline web calendar ──────────────────────────────────────────────────────
export function WebCalendar({ value, onChange }: { value: Date; onChange: (d: Date) => void }) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [viewYear, setViewYear] = useState(value.getFullYear());
  const [viewMonth, setViewMonth] = useState(value.getMonth());

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDay = new Date(viewYear, viewMonth, 1).getDay();
  const monthName = new Date(viewYear, viewMonth, 1).toLocaleString('default', { month: 'long' });

  const prevMonth = () => {
    if (viewMonth === 0) { setViewYear(y => y - 1); setViewMonth(11); }
    else setViewMonth(m => m - 1);
  };
  const nextMonth = () => {
    if (viewMonth === 11) { setViewYear(y => y + 1); setViewMonth(0); }
    else setViewMonth(m => m + 1);
  };

  const cells: (number | null)[] = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <View style={webCal.container}>
      <View style={webCal.navRow}>
        <Pressable onPress={prevMonth} style={webCal.navBtn}>
          <Feather name="chevron-left" size={18} color={Colors.text} />
        </Pressable>
        <Text style={webCal.monthLabel}>{monthName} {viewYear}</Text>
        <Pressable onPress={nextMonth} style={webCal.navBtn}>
          <Feather name="chevron-right" size={18} color={Colors.text} />
        </Pressable>
      </View>

      <View style={webCal.dayHeaders}>
        {['Su','Mo','Tu','We','Th','Fr','Sa'].map(d => (
          <Text key={d} style={webCal.dayHeader}>{d}</Text>
        ))}
      </View>

      <View style={webCal.grid}>
        {cells.map((day, i) => {
          if (!day) return <View key={`e-${i}`} style={webCal.cell} />;
          const cellDate = new Date(viewYear, viewMonth, day);
          cellDate.setHours(0, 0, 0, 0);
          const isPast = cellDate < today;
          const isSelected =
            value.getDate() === day &&
            value.getMonth() === viewMonth &&
            value.getFullYear() === viewYear;
          const isToday =
            today.getDate() === day &&
            today.getMonth() === viewMonth &&
            today.getFullYear() === viewYear;

          return (
            <Pressable
              key={`d-${i}`}
              style={[
                webCal.cell,
                isSelected && webCal.cellSelected,
                isToday && !isSelected && webCal.cellToday,
                isPast && webCal.cellPast,
              ]}
              onPress={() => {
                if (!isPast) {
                  const chosen = new Date(viewYear, viewMonth, day, 0, 0, 0, 0);
                  onChange(chosen);
                }
              }}
              disabled={isPast}
            >
              <Text style={[
                webCal.cellText,
                isSelected && webCal.cellTextSelected,
                isPast && webCal.cellTextPast,
                isToday && !isSelected && webCal.cellTextToday,
              ]}>
                {day}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const webCal = StyleSheet.create({
  container: {
    backgroundColor: Colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    padding: 16,
    marginTop: 12,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  monthLabel: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 16,
    color: Colors.text,
  },
  dayHeaders: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  dayHeader: {
    flex: 1,
    textAlign: 'center',
    fontFamily: 'Inter_500Medium',
    fontSize: 12,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  cell: {
    width: `${100 / 7}%` as any,
    aspectRatio: 1,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 50,
  },
  cellSelected: {
    backgroundColor: Colors.accent,
  },
  cellToday: {
    borderWidth: 1,
    borderColor: Colors.accent,
  },
  cellPast: {
    opacity: 0.25,
  },
  cellText: {
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    color: Colors.text,
  },
  cellTextSelected: {
    fontFamily: 'Inter_700Bold',
    color: Colors.background,
  },
  cellTextPast: {
    color: Colors.textSecondary,
  },
  cellTextToday: {
    color: Colors.accent,
    fontFamily: 'Inter_600SemiBold',
  },
});

// ─── Main screen ──────────────────────────────────────────────────────────────
export default function CreateScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { addCapsule } = useCapsules();

  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [selectedMood, setSelectedMood] = useState('');
  const [unlockDate, setUnlockDate] = useState<Date>(tomorrow());

  // iOS modal state
  const [showIOSPicker, setShowIOSPicker] = useState(false);
  const [showIOSTimePicker, setShowIOSTimePicker] = useState(false);
  // Android fires via state
  const [showAndroidPicker, setShowAndroidPicker] = useState(false);
  const [showAndroidTimePicker, setShowAndroidTimePicker] = useState(false);

  const [hasTime, setHasTime] = useState(false);
  const [toastVisible, setToastVisible] = useState(false);

  const handleDateChange = (_event: DateTimePickerEvent, selected?: Date) => {
    if (isAndroid) setShowAndroidPicker(false);
    if (selected) {
      const d = new Date(selected);
      d.setHours(hasTime ? unlockDate.getHours() : 0, hasTime ? unlockDate.getMinutes() : 0, 0, 0);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (d > today) setUnlockDate(d);
    }
  };

  const openPicker = () => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (isIOS) setShowIOSPicker(true);
    if (isAndroid) setShowAndroidPicker(true);
  };

  const handleSeal = async () => {
    if (!title.trim() || !message.trim()) return;
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await addCapsule({
      title: title.trim(),
      message: message.trim(),
      unlockDate: unlockDate.toISOString(),
      mood: selectedMood || undefined,
    });
    router.back();
  };

  const paddingTop = isWeb ? 67 : Math.max(insets.top, 20);
  const paddingBottom = isWeb ? 34 : Math.max(insets.bottom, 20);
  const isValid = title.trim().length > 0 && message.trim().length > 0;

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={isIOS ? 'padding' : undefined}
    >
      <View style={[styles.header, { paddingTop }]}>
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.7 }]}
        >
          <Feather name="x" size={24} color={Colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>Seal a Memory</Text>
        <View style={styles.iconBtn} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: paddingBottom + 100 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Title */}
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

        {/* Message */}
        <View style={styles.formGroup}>
          <Text style={styles.label}>Message</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder={"Dear future me,\n\nI want you to remember..."}
            placeholderTextColor={Colors.textSecondary}
            value={message}
            onChangeText={setMessage}
            multiline
            textAlignVertical="top"
          />
        </View>

        {/* Mood */}
        <View style={styles.formGroup}>
          <Text style={styles.label}>Mood</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {MOODS.map(mood => (
              <Pressable
                key={mood}
                style={[styles.moodPill, selectedMood === mood && styles.moodPillSelected]}
                onPress={() => {
                  if (Platform.OS !== 'web') Haptics.selectionAsync();
                  setSelectedMood(mood === selectedMood ? '' : mood);
                }}
              >
                <Text style={[styles.moodPillText, selectedMood === mood && styles.moodPillTextSelected]}>
                  {mood}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {/* Unlock Date */}
        <View style={styles.formGroup}>
          <Text style={styles.label}>Unlock Date</Text>

          {/* Tap-to-open button (iOS + Android + web) */}
          <Pressable
            style={({ pressed }) => [styles.dateTrigger, pressed && { opacity: 0.8 }]}
            onPress={openPicker}
          >
            <View style={styles.dateTriggerLeft}>
              <View style={styles.calendarIconBox}>
                <Feather name="calendar" size={20} color={Colors.accent} />
              </View>
              <View>
                <Text style={styles.dateTriggerLabel}>Opens on</Text>
                <Text style={styles.dateTriggerValue}>{formatDate(unlockDate)}</Text>
              </View>
            </View>
            <Feather name="chevron-right" size={18} color={Colors.textSecondary} />
          </Pressable>

          {/* Web inline calendar */}
          {isWeb && (
            <WebCalendar value={unlockDate} onChange={setUnlockDate} />
          )}

          {/* Android native picker (renders inline when showAndroidPicker=true) */}
          {isAndroid && showAndroidPicker && (
            <DateTimePicker
              value={unlockDate}
              mode="date"
              display="default"
              minimumDate={tomorrow()}
              onChange={handleDateChange}
              themeVariant="dark"
            />
          )}

          <Pressable 
            style={({ pressed }) => [styles.surpriseButton, pressed && { opacity: 0.8 }]}
            onPress={() => {
              if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
              const futureDays = Math.floor(Math.random() * 30) + 1;
              const d = new Date();
              d.setDate(d.getDate() + futureDays);
              const h = Math.floor(Math.random() * 18) + 6; // 6 to 23
              const m = Math.random() < 0.5 ? 0 : 30;
              d.setHours(h, m, 0, 0);
              setUnlockDate(d);
              setHasTime(true);
              // Simple toast simulation
              setToastVisible(true);
              setTimeout(() => setToastVisible(false), 2000);
            }}
          >
            <Feather name="shuffle" size={18} color={Colors.accent} />
            <Text style={styles.surpriseButtonText}>Get Surprised</Text>
          </Pressable>
        </View>

        {/* Unlock Time (Optional) */}
        <View style={styles.formGroup}>
          <Text style={styles.label}>Unlock Time (Optional)</Text>
          <View style={styles.dateTrigger}>
            <View style={styles.dateTriggerLeft}>
              <View style={styles.calendarIconBox}>
                <Feather name="clock" size={20} color={hasTime ? Colors.accent : Colors.textSecondary} />
              </View>
              <View>
                <Text style={styles.dateTriggerLabel}>Time</Text>
                <Text style={styles.dateTriggerValue}>
                  {hasTime ? unlockDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Any time'}
                </Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {hasTime && (
                <Pressable onPress={() => setHasTime(false)} style={styles.timeActionBtn}>
                  <Text style={styles.timeActionText}>Clear</Text>
                </Pressable>
              )}
              {!isWeb && (
                <Pressable onPress={() => {
                  if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  if (isIOS) setShowIOSTimePicker(true);
                  if (isAndroid) setShowAndroidTimePicker(true);
                }} style={styles.timeActionBtn}>
                  <Text style={styles.timeActionText}>Set Time</Text>
                </Pressable>
              )}
            </View>
          </View>

          {isWeb && (
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
              <TextInput 
                style={[styles.input, { flex: 1, padding: 12 }]} 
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
                style={[styles.input, { flex: 1, padding: 12 }]} 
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

          {isAndroid && showAndroidTimePicker && (
            <DateTimePicker
              value={unlockDate}
              mode="time"
              display="default"
              onChange={(e, d) => {
                setShowAndroidTimePicker(false);
                if (d) {
                  const newD = new Date(unlockDate);
                  newD.setHours(d.getHours(), d.getMinutes());
                  setUnlockDate(newD);
                  setHasTime(true);
                }
              }}
            />
          )}
        </View>
      </ScrollView>

      {/* Toast */}
      {toastVisible && (
        <View style={styles.toast}>
          <Text style={styles.toastText}>Your capsule will open on {formatDate(unlockDate)}!</Text>
        </View>
      )}

      {/* iOS Date Picker Modal */}
      {isIOS && (
        <Modal
          visible={showIOSPicker}
          transparent
          animationType="slide"
          onRequestClose={() => setShowIOSPicker(false)}
        >
          <Pressable style={styles.modalBackdrop} onPress={() => setShowIOSPicker(false)} />
          <View style={[styles.pickerSheet, { paddingBottom: Math.max(insets.bottom, 20) }]}>
            <View style={styles.pickerSheetHandle} />
            <View style={styles.pickerSheetHeader}>
              <Text style={styles.pickerSheetTitle}>Choose Date</Text>
              <Pressable
                onPress={() => setShowIOSPicker(false)}
                style={({ pressed }) => [styles.pickerDoneBtn, pressed && { opacity: 0.7 }]}
              >
                <Text style={styles.pickerDoneText}>Done</Text>
              </Pressable>
            </View>
            <DateTimePicker
              value={unlockDate}
              mode="date"
              display="inline"
              minimumDate={tomorrow()}
              onChange={handleDateChange}
              themeVariant="dark"
              accentColor={Colors.accent}
              style={styles.iosPicker}
            />
          </View>
        </Modal>
      )}

      {/* iOS Time Picker Modal */}
      {isIOS && (
        <Modal
          visible={showIOSTimePicker}
          transparent
          animationType="slide"
          onRequestClose={() => setShowIOSTimePicker(false)}
        >
          <Pressable style={styles.modalBackdrop} onPress={() => setShowIOSTimePicker(false)} />
          <View style={[styles.pickerSheet, { paddingBottom: Math.max(insets.bottom, 20) }]}>
            <View style={styles.pickerSheetHandle} />
            <View style={styles.pickerSheetHeader}>
              <Text style={styles.pickerSheetTitle}>Choose Time</Text>
              <Pressable
                onPress={() => setShowIOSTimePicker(false)}
                style={({ pressed }) => [styles.pickerDoneBtn, pressed && { opacity: 0.7 }]}
              >
                <Text style={styles.pickerDoneText}>Done</Text>
              </Pressable>
            </View>
            <DateTimePicker
              value={unlockDate}
              mode="time"
              display="spinner"
              onChange={(e, d) => {
                if (d) {
                  const newD = new Date(unlockDate);
                  newD.setHours(d.getHours(), d.getMinutes());
                  setUnlockDate(newD);
                  setHasTime(true);
                }
              }}
              themeVariant="dark"
              accentColor={Colors.accent}
              style={styles.iosPicker}
            />
          </View>
        </Modal>
      )}

      {/* Footer seal button */}
      <View style={[styles.footer, { paddingBottom }]}>
        <Pressable
          style={({ pressed }) => [
            styles.sealButton,
            !isValid && styles.sealButtonDisabled,
            pressed && isValid && { opacity: 0.85, transform: [{ scale: 0.98 }] },
          ]}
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
  headerTitle: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 18,
    color: Colors.text,
  },
  iconBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  scrollContent: {
    padding: 24,
  },
  formGroup: { marginBottom: 32 },
  label: {
    fontFamily: 'Inter_500Medium',
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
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
  textArea: { height: 160, paddingTop: 16 },
  moodPill: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    marginRight: 8,
  },
  moodPillSelected: {
    backgroundColor: 'rgba(212, 160, 84, 0.12)',
    borderColor: Colors.accent,
  },
  moodPillText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
    color: Colors.textSecondary,
  },
  moodPillTextSelected: { color: Colors.accent },

  // Date trigger row
  dateTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    padding: 16,
  },
  dateTriggerLeft: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  calendarIconBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: 'rgba(212, 160, 84, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(212, 160, 84, 0.25)',
  },
  dateTriggerLabel: {
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: 2,
  },
  dateTriggerValue: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 16,
    color: Colors.text,
  },
  surpriseButton: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.accent,
    gap: 8,
  },
  surpriseButtonText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
    color: Colors.accent,
  },
  timeActionBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: Colors.cardBorder,
    borderRadius: 8,
  },
  timeActionText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 12,
    color: Colors.text,
  },
  toast: {
    position: 'absolute',
    top: 100,
    alignSelf: 'center',
    backgroundColor: Colors.accent,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    zIndex: 100,
    elevation: 10,
  },
  toastText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
    color: Colors.background,
  },

  // iOS picker modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  pickerSheet: {
    backgroundColor: Colors.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: Colors.cardBorder,
  },
  pickerSheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.cardBorder,
    alignSelf: 'center',
    marginBottom: 16,
  },
  pickerSheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 4,
    marginBottom: 8,
  },
  pickerSheetTitle: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 18,
    color: Colors.text,
  },
  pickerDoneBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: 'rgba(212, 160, 84, 0.15)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(212, 160, 84, 0.3)',
  },
  pickerDoneText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 15,
    color: Colors.accent,
  },
  iosPicker: {
    width: '100%',
  },

  // Footer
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
  sealButtonDisabled: { backgroundColor: Colors.cardBorder },
  sealButtonText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 16,
    color: Colors.background,
  },
  sealButtonTextDisabled: { color: Colors.textSecondary },
});

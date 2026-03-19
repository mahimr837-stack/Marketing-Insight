import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";
import { Stack, useSegments, useRouter } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import React, { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Platform } from "react-native";
import * as Notifications from 'expo-notifications';

import { ErrorBoundary } from "@/components/ErrorBoundary";
import { CapsuleProvider } from "../context/CapsuleContext";
import { AuthProvider, useAuth } from "../context/AuthContext";
import { FriendProvider } from "../context/FriendContext";
import { Colors } from "../constants/colors";

const baseUrl = process.env.EXPO_PUBLIC_DOMAIN ? `https://${process.env.EXPO_PUBLIC_DOMAIN}` : '';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export async function setupNotifications(authToken: string) {
  if (Platform.OS === 'web') return;
  const { status } = await Notifications.requestPermissionsAsync();
  if (status !== 'granted') return;
  
  const expoPushToken = await Notifications.getExpoPushTokenAsync();
  await fetch(`${baseUrl}/api/push-tokens`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
    body: JSON.stringify({ token: expoPushToken.data }),
  });
}

export async function scheduleLocalNotification(title: string, unlockDate: Date) {
  if (Platform.OS === 'web') return;
  await Notifications.scheduleNotificationAsync({
    content: { title: 'Time Capsule Unlocked!', body: `"${title}" is ready to open.` },
    trigger: { date: unlockDate },
  });
}

export async function checkNotificationPermission() {
  if (Platform.OS === 'web') return true;
  const { status } = await Notifications.getPermissionsAsync();
  return status === 'granted';
}

export async function requestNotificationPermission(authToken: string) {
  if (Platform.OS === 'web') return true;
  const { status } = await Notifications.requestPermissionsAsync();
  if (status === 'granted') {
    await setupNotifications(authToken);
    return true;
  }
  return false;
}

SplashScreen.preventAutoHideAsync();

function RootLayoutNav() {
  const { token, isLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (token) {
      setupNotifications(token).catch(console.error);
    }
  }, [token]);

  useEffect(() => {
    if (isLoading) return;
    const inAuthGroup = segments[0] === "auth";

    if (!token && !inAuthGroup) {
      router.replace("/auth");
    } else if (token && inAuthGroup) {
      router.replace("/");
    }
  }, [token, isLoading, segments]);

  if (isLoading) return null;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: Colors.background },
        animation: "fade_from_bottom"
      }}
    >
      {!token ? (
        <Stack.Screen name="auth" />
      ) : (
        <>
          <Stack.Screen name="index" />
          <Stack.Screen name="create" options={{ presentation: "modal" }} />
          <Stack.Screen name="capsule/[id]" />
          <Stack.Screen name="bury" />
          <Stack.Screen name="records" />
        </>
      )}
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <AuthProvider>
          <CapsuleProvider>
            <FriendProvider>
              <GestureHandlerRootView style={{ flex: 1, backgroundColor: Colors.background }}>
                <KeyboardProvider>
                  <StatusBar style="light" />
                  <RootLayoutNav />
                </KeyboardProvider>
              </GestureHandlerRootView>
            </FriendProvider>
          </CapsuleProvider>
        </AuthProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
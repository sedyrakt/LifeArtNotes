
import React, { useCallback, useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  ActivityIndicator,
  View,
  Text,
  Image,
  StyleSheet,
} from 'react-native';
import * as SplashScreen from 'expo-splash-screen';

import { useDatabase } from '../hooks/useDatabase';
import { ThemeProvider, useTheme } from '../contexts/ThemeContext';

// Tazonina ny splash screen mandra-pahavitan'ny initialisation
SplashScreen.preventAutoHideAsync().catch(() => {
  // Tsy manao na inona na inona raha efa voasakana
});

function AppContent() {
  const { isReady, error } = useDatabase();
  const { colors, isDark } = useTheme();

  const onLayoutRootView = useCallback(async () => {
    if (isReady || error) {
      await SplashScreen.hideAsync();
    }
  }, [isReady, error]);

  useEffect(() => {
    if (isReady || error) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [isReady, error]);

  if (!isReady && !error) {
    return (
      <View
        style={[
          styles.loadingContainer,
          { backgroundColor: colors.background },
        ]}
        onLayout={onLayoutRootView}
      >
        <Image
          source={require('../../assets/logo.png')}
          style={styles.logo}
          resizeMode="contain"
        />

        <ActivityIndicator
          size="large"
          color={colors.primary}
          style={styles.loader}
        />

        <Text style={[styles.loadingText, { color: colors.text }]}>
          Fanomanana ny Life's Art Notes...
        </Text>
      </View>
    );
  }

  if (error) {
    return (
      <View
        style={[
          styles.errorContainer,
          { backgroundColor: colors.background },
        ]}
        onLayout={onLayoutRootView}
      >
        <Image
          source={require('../../assets/logo.png')}
          style={styles.errorLogo}
          resizeMode="contain"
        />

        <Text
          style={{
            fontSize: 18,
            fontWeight: '700',
            color: colors.danger,
            textAlign: 'center',
          }}
        >
          Tsy afaka nanokatra ny base de données
        </Text>

        <Text
          style={{
            marginTop: 10,
            textAlign: 'center',
            color: colors.text,
          }}
        >
          {error}
        </Text>
      </View>
    );
  }

  return (
    <>
      <StatusBar
        style={isDark ? 'light' : 'dark'}
        backgroundColor={colors.background}
      />

      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="recettes" />
        <Stack.Screen name="feedback" />
        <Stack.Screen name="notes" />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  logo: {
    width: 180,
    height: 180,
    marginBottom: 24,
  },
  loader: {
    marginTop: 8,
  },
  loadingText: {
    marginTop: 14,
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'center',
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  errorLogo: {
    width: 130,
    height: 130,
    marginBottom: 24,
  },
});

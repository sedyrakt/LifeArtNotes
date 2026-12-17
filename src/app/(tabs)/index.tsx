
/**
 * LIFE'S ART NOTES
 * DASHBOARD SCREEN
 * File: app/(tabs)/index.tsx
 *
 * ThemeContext — Light / Dark Mode
 * Auto refresh: 3 seconds
 *
 * Navigation:
 * Banque       -> /banque
 * Recouvrement -> /recouvrement
 * Emballage    -> /emballage
 * Recettes     -> /recettes
 * Clients      -> /clients
 * Feedback     -> /feedback
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';

import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  AppState,
  Pressable,
  Modal,
  Animated,
  Dimensions,
  TouchableWithoutFeedback,
  Easing,
  Platform,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAppData } from '../../hooks/useAppData';
import { useTheme } from '../../contexts/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const AUTO_REFRESH_INTERVAL = 3000;

const SCREEN_WIDTH = Dimensions.get('window').width;
const SIDEBAR_WIDTH = Math.min(SCREEN_WIDTH * 0.82, 320);

type IconName = keyof typeof Ionicons.glyphMap;

type IconColor = {
  background: string;
  foreground: string;
};

function formatMoney(value: number) {
  return `${Number(value || 0).toLocaleString('fr-FR')} Ar`;
}

// ======================================================
// SIDEBAR MENU ITEMS
// ======================================================

const sidebarItems = [
  {
    title: 'Accueil',
    description: 'Tableau de bord général',
    icon: 'home-outline' as const,
    route: '/' as const,
    color: '#FFF2CC',
    darkColor: '#3A321C',
  },
  {
    title: 'Recouvrement',
    description: 'Suivi des recouvrements et paiements',
    icon: 'cash-outline' as const,
    route: '/recouvrement' as const,
    color: '#E8F0FF',
    darkColor: '#17243D',
  },
  {
    title: 'Banque',
    description: 'Opérations bancaires et solde',
    icon: 'business-outline' as const,
    route: '/banque' as const,
    color: '#E5F5EB',
    darkColor: '#183025',
  },
  {
    title: 'Emballage',
    description: 'Gestion des emballages et retours',
    icon: 'cube-outline' as const,
    route: '/emballage' as const,
    color: '#FFF0E3',
    darkColor: '#382619',
  },
  {
    title: 'Recettes',
    description: 'Gestion des recettes et ingrédients',
    icon: 'restaurant-outline' as const,
    route: '/recettes' as const,
    color: '#FFF2CC',
    darkColor: '#3A321C',
  },
  {
    title: 'Clients',
    description: 'Gestion des clients et coordonnées',
    icon: 'people-outline' as const,
    route: '/clients' as const,
    color: '#E5F0FF',
    darkColor: '#1D3048',
  },
  {
    title: 'Feedback clients',
    description: 'Avis, suggestions et retours clients',
    icon: 'chatbubbles-outline' as const,
    route: '/feedback' as const,
    color: '#EDE7F6',
    darkColor: '#302641',
  },
];

// ======================================================
// STAT CARD
// ======================================================

function StatCard({
  title,
  value,
  icon,
  color,
  styles,
}: {
  title: string;
  value: string;
  icon: IconName;
  color: IconColor;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <View style={styles.statCard}>
      <View
        style={[
          styles.iconCircle,
          { backgroundColor: color.background },
        ]}
      >
        <Ionicons
          name={icon}
          size={22}
          color={color.foreground}
        />
      </View>

      <Text style={styles.statValue} numberOfLines={1}>
        {value}
      </Text>

      <Text style={styles.statTitle}>
        {title}
      </Text>
    </View>
  );
}

// ======================================================
// MONEY CARD
// ======================================================

function MoneyCard({
  title,
  value,
  icon,
  color,
  styles,
  onPress,
}: {
  title: string;
  value: string;
  icon: IconName;
  color: IconColor;
  styles: ReturnType<typeof createStyles>;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Ouvrir ${title}`}
      style={({ pressed }) => [
        styles.moneyCard,
        pressed && styles.moneyCardPressed,
      ]}
    >
      <View
        style={[
          styles.moneyIcon,
          { backgroundColor: color.background },
        ]}
      >
        <Ionicons
          name={icon}
          size={22}
          color={color.foreground}
        />
      </View>

      <View style={styles.moneyContent}>
        <Text style={styles.moneyLabel}>
          {title}
        </Text>

        <Text style={styles.moneyValue}>
          {value}
        </Text>
      </View>

      <Ionicons
        name="chevron-forward"
        size={19}
        color={styles.chevron.color as string}
      />
    </Pressable>
  );
}

// ======================================================
// DASHBOARD SCREEN
// ======================================================

export default function DashboardScreen() {
  const { data, loading, error, refresh } = useAppData();

  const { colors, isDark } = useTheme();
const insets = useSafeAreaInsets();

  const router = useRouter();

  const styles = useMemo(
    () => createStyles(colors, isDark),
    [colors, isDark]
  );

  const refreshRef = useRef(refresh);
  const refreshingRef = useRef(false);

  refreshRef.current = refresh;

  // ====================================================
  // SIDEBAR STATE
  // ====================================================

  const [sidebarVisible, setSidebarVisible] = useState(false);

  const slideAnim = useRef(
    new Animated.Value(-SIDEBAR_WIDTH)
  ).current;

  const fadeAnim = useRef(new Animated.Value(0)).current;

  const openSidebar = () => {
    setSidebarVisible(true);

    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 260,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const closeSidebar = () => {
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: -SIDEBAR_WIDTH,
        duration: 220,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 220,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setSidebarVisible(false);
    });
  };

  const navigateFromSidebar = (route: string) => {
    closeSidebar();
    router.push(route as any);
  };

  // ====================================================
  // MONEY CARD NAVIGATION
  // ====================================================

  const openBanque = () => {
    router.push('/banque' as any);
  };

  const openRecouvrement = () => {
    router.push('/recouvrement' as any);
  };

  // ====================================================
  // AUTO REFRESH — EVERY 3 SECONDS
  // ====================================================

  useEffect(() => {
    let mounted = true;

    const updateDashboard = async () => {
      if (!mounted) return;
      if (refreshingRef.current) return;
      if (AppState.currentState !== 'active') return;

      refreshingRef.current = true;

      try {
        await refreshRef.current();
      } catch (err) {
        console.log('Dashboard auto-refresh:', err);
      } finally {
        refreshingRef.current = false;
      }
    };

    const interval = setInterval(
      updateDashboard,
      AUTO_REFRESH_INTERVAL
    );

    const subscription = AppState.addEventListener(
      'change',
      state => {
        if (state === 'active') {
          updateDashboard();
        }
      }
    );

    return () => {
      mounted = false;
      clearInterval(interval);
      subscription.remove();
    };
  }, []);

  // ====================================================
  // STAT COLORS
  // ====================================================

  const statColors = {
    clients: {
      background: isDark ? '#17243D' : '#E8F0FF',
      foreground: '#3974D6',
    },

    recouvrements: {
      background: isDark ? '#281D3D' : '#F0EAFE',
      foreground: '#A78BFA',
    },

    feedbacks: {
      background: isDark ? '#15312E' : '#E1F7F4',
      foreground: '#159B8B',
    },

    banque: {
      background: isDark ? '#183025' : '#E5F5EB',
      foreground: '#22A06B',
    },
  };

  // ====================================================
  // FINANCIAL COLORS
  // ====================================================

  const moneyColors = {
    banque: {
      background: isDark ? '#183025' : '#E5F5EB',
      foreground: '#22A06B',
    },

    recouvrement: {
      background: isDark ? '#17243D' : '#E8F0FF',
      foreground: '#3974D6',
    },
  };

  // ====================================================
  // RENDER
  // ====================================================

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={loading && !data}
            onRefresh={refresh}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
      >
        {/* HEADER */}

       <View
  style={[
    styles.header,
    {
      paddingTop:
        Math.max(
          insets.top,
          Platform.OS === 'android' ? 24 : 0,
        ) + 12,
    },
  ]}
>
          <View>
            <Text style={styles.brand}>
              LIFE'S ART
            </Text>

            <Text style={styles.subtitle}>
              Espace de gestion
            </Text>
          </View>

          <Pressable
            onPress={openSidebar}
            style={({ pressed }) => [
              styles.logo,
              pressed && {
                opacity: 0.65,
                transform: [{ scale: 0.96 }],
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Ouvrir le menu latéral"
          >
            <Ionicons
              name="menu"
              size={25}
              color={isDark ? '#F4C542' : '#765700'}
            />
          </Pressable>
        </View>

        {/* WELCOME */}

        <View style={styles.welcome}>
          <View style={styles.welcomeContent}>
            <Text style={styles.welcomeEyebrow}>
              TABLEAU DE BORD
            </Text>

            <Text style={styles.welcomeTitle}>
              Bienvenue !
            </Text>

            <Text style={styles.welcomeText}>
              Voici le résumé de votre activité.
            </Text>
          </View>

          <View style={styles.welcomeIcon}>
            <Ionicons
              name="analytics"
              size={35}
              color="#765700"
            />
          </View>
        </View>

        {/* ERROR */}

        {!!error && (
          <View style={styles.errorCard}>
            <View style={styles.errorIcon}>
              <Ionicons
                name="alert-circle-outline"
                size={21}
                color={colors.danger}
              />
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.errorTitle}>
                Erreur de chargement
              </Text>

              <Text style={styles.errorText}>
                {error}
              </Text>
            </View>
          </View>
        )}

        {/* LOADING */}

        {loading && !data ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator
              size="large"
              color={colors.primary}
            />

            <Text style={styles.loadingText}>
              Chargement des données...
            </Text>
          </View>
        ) : (
          <>
            {/* STATISTIQUES */}

            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionTitle}>
                  Vue d'ensemble
                </Text>

                <Text style={styles.sectionSubtitle}>
                  Activité générale
                </Text>
              </View>

              <View style={styles.sectionBadge}>
                <Text style={styles.sectionBadgeText}>
                  STATISTIQUES
                </Text>
              </View>
            </View>

            <View style={styles.grid}>
              <StatCard
                title="Clients"
                value={String(data?.clients ?? 0)}
                icon="people-outline"
                color={statColors.clients}
                styles={styles}
              />

              <StatCard
                title="Recouvrements"
                value={String(data?.recouvrements ?? 0)}
                icon="wallet-outline"
                color={statColors.recouvrements}
                styles={styles}
              />

              <StatCard
                title="Feedbacks"
                value={String(data?.feedbacks ?? 0)}
                icon="chatbubbles-outline"
                color={statColors.feedbacks}
                styles={styles}
              />

              <StatCard
                title="Opérations banque"
                value={String(data?.banqueOperations ?? 0)}
                icon="business-outline"
                color={statColors.banque}
                styles={styles}
              />
            </View>

            {/* SITUATION FINANCIERE */}

            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionTitle}>
                  Situation financière
                </Text>

                <Text style={styles.sectionSubtitle}>
                  Résumé des montants enregistrés
                </Text>
              </View>
            </View>

            {/* BANK BALANCE */}

            <MoneyCard
              title="Solde bancaire actuel"
              value={formatMoney(data?.soldeBanque ?? 0)}
              icon="card-outline"
              color={moneyColors.banque}
              styles={styles}
              onPress={openBanque}
            />

            {/* RECOUVREMENTS */}

            <MoneyCard
              title="Total des recouvrements"
              value={formatMoney(data?.totalRecouvrements ?? 0)}
              icon="wallet-outline"
              color={moneyColors.recouvrement}
              styles={styles}
              onPress={openRecouvrement}
            />

            {/* FOOTER */}

            <View style={styles.footer}>
              <View style={styles.footerLine} />

             

              <View style={styles.footerLine} />
            </View>
          </>
        )}
      </ScrollView>

      {/* =================================================
          SIDEBAR DRAWER
      ================================================= */}

      <Modal
        visible={sidebarVisible}
        transparent
        animationType="none"
        onRequestClose={closeSidebar}
        statusBarTranslucent
      >
        <View style={styles.sidebarOverlay}>
          {/* BACKDROP */}

          <Animated.View
            style={[
              styles.sidebarBackdrop,
              { opacity: fadeAnim },
            ]}
          >
            <TouchableWithoutFeedback onPress={closeSidebar}>
              <View style={{ flex: 1 }} />
            </TouchableWithoutFeedback>
          </Animated.View>

          {/* PANEL */}

          <Animated.View
            style={[
              styles.sidebarPanel,
              { transform: [{ translateX: slideAnim }] },
            ]}
          >
            {/* SIDEBAR HEADER */}

            <View style={styles.sidebarHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.sidebarEyebrow}>
                  NAVIGATION
                </Text>

                <Text style={styles.sidebarTitle}>
                  Menu
                </Text>

                <Text style={styles.sidebarSubtitle}>
                  Accédez à vos modules
                </Text>
              </View>

              <Pressable
                onPress={closeSidebar}
                style={({ pressed }) => [
                  styles.sidebarClose,
                  pressed && { opacity: 0.6 },
                ]}
                accessibilityRole="button"
                accessibilityLabel="Fermer le menu"
              >
                <Ionicons
                  name="close"
                  size={22}
                  color={colors.text}
                />
              </Pressable>
            </View>

            {/* SIDEBAR LIST */}

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.sidebarContent}
            >
              {sidebarItems.map((item, index) => (
                <Pressable
                  key={`${item.title}-${index}`}
                  onPress={() => navigateFromSidebar(item.route)}
                  style={({ pressed }) => [
                    styles.sidebarItem,
                    pressed && {
                      opacity: 0.7,
                      transform: [{ scale: 0.985 }],
                    },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Ouvrir ${item.title}`}
                >
                  <View
                    style={[
                      styles.sidebarItemIcon,
                      {
                        backgroundColor: isDark
                          ? item.darkColor
                          : item.color,
                      },
                    ]}
                  >
                    <Ionicons
                      name={item.icon}
                      size={21}
                      color={colors.text}
                    />
                  </View>

                  <View style={styles.sidebarItemText}>
                    <Text style={styles.sidebarItemTitle}>
                      {item.title}
                    </Text>

                    <Text
                      style={styles.sidebarItemDescription}
                      numberOfLines={2}
                    >
                      {item.description}
                    </Text>
                  </View>

                  <Ionicons
                    name="chevron-forward"
                    size={17}
                    color={colors.primary}
                  />
                </Pressable>
              ))}

              {/* OFFLINE INFO */}

              <View style={styles.sidebarInfo}>
                <Ionicons
                  name="shield-checkmark-outline"
                  size={18}
                  color={colors.success}
                />

                <Text style={styles.sidebarInfoText}>
                  Données locales • Mode hors ligne
                </Text>
              </View>
            </ScrollView>
          </Animated.View>
        </View>
      </Modal>
    </View>
  );
}

// ======================================================
// DYNAMIC THEME STYLES — LIGHT / DARK
// ======================================================

function createStyles(colors: any, isDark: boolean) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },

    content: {
      paddingHorizontal: 20,
      paddingTop: 15,
      paddingBottom: 35,
    },

    // HEADER

    header: {
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginTop: 0,
  marginBottom: 5,
},

    brand: {
      fontSize: 24,
      fontWeight: '900',
      color: colors.text,
      letterSpacing: 1.2,
    },

    subtitle: {
      color: colors.textSecondary,
      marginTop: 5,
      fontSize: 13,
    },

    logo: {
      width: 49,
      height: 49,
      borderRadius: 15,
      backgroundColor: isDark ? '#302812' : '#FFF0B9',
      borderWidth: 1,
      borderColor: isDark ? '#67521A' : '#F2D978',
      alignItems: 'center',
      justifyContent: 'center',
    },

    // WELCOME

    welcome: {
      backgroundColor: isDark ? '#3B321D' : '#F8D96B',
      padding: 21,
      borderRadius: 21,
      marginTop: 24,
      marginBottom: 15,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      overflow: 'hidden',
      borderWidth: isDark ? 1 : 0,
      borderColor: isDark ? '#67521A' : 'transparent',
    },

    welcomeContent: {
      flex: 1,
    },

    welcomeEyebrow: {
      fontSize: 10,
      fontWeight: '900',
      color: isDark ? '#F4C542' : '#806000',
      letterSpacing: 1.3,
      marginBottom: 8,
    },

    welcomeTitle: {
      fontSize: 25,
      fontWeight: '900',
      color: isDark ? '#FFFFFF' : '#20242D',
    },

    welcomeText: {
      marginTop: 7,
      color: isDark ? '#E3D8B7' : '#51451F',
      fontSize: 13,
    },

    welcomeIcon: {
      width: 59,
      height: 59,
      borderRadius: 19,
      backgroundColor: isDark
        ? 'rgba(244,197,66,0.15)'
        : 'rgba(255,255,255,0.48)',
      alignItems: 'center',
      justifyContent: 'center',
      marginLeft: 10,
    },

    // LIVE STATUS

    liveStatus: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 12,
      paddingVertical: 9,
      borderRadius: 20,
      marginBottom: 25,
      gap: 8,
    },

    liveDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: '#22A06B',
    },

    liveText: {
      color: colors.textSecondary,
      fontSize: 11,
      fontWeight: '600',
    },

    intervalBadge: {
      backgroundColor: isDark ? '#183025' : '#E7F6ED',
      paddingHorizontal: 7,
      paddingVertical: 3,
      borderRadius: 7,
    },

    liveInterval: {
      color: '#22A06B',
      fontSize: 11,
      fontWeight: '900',
    },

    // SECTION

    sectionHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 14,
      marginTop: 5,
    },

    sectionTitle: {
      fontSize: 19,
      fontWeight: '900',
      color: colors.text,
    },

    sectionSubtitle: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 5,
    },

    sectionBadge: {
      backgroundColor: isDark ? '#302812' : '#FFF2C7',
      paddingHorizontal: 9,
      paddingVertical: 6,
      borderRadius: 7,
    },

    sectionBadgeText: {
      color: isDark ? '#F4C542' : '#866400',
      fontSize: 9,
      fontWeight: '900',
      letterSpacing: 0.5,
    },

    // GRID

    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      marginBottom: 20,
    },

    // STAT CARD

    statCard: {
      width: '48%',
      backgroundColor: colors.card,
      borderRadius: 17,
      padding: 16,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: colors.border,
      minHeight: 135,
      elevation: isDark ? 0 : 2,
      shadowColor: '#20242D',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: isDark ? 0 : 0.035,
      shadowRadius: 6,
    },

    iconCircle: {
      width: 43,
      height: 43,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 13,
    },

    statValue: {
      fontSize: 26,
      fontWeight: '900',
      color: colors.text,
    },

    statTitle: {
      color: colors.textSecondary,
      fontSize: 12,
      marginTop: 5,
      fontWeight: '600',
    },

    // MONEY CARD

    moneyCard: {
      backgroundColor: colors.card,
      padding: 17,
      borderRadius: 17,
      marginBottom: 12,
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.border,
      elevation: isDark ? 0 : 2,
      shadowColor: '#20242D',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: isDark ? 0 : 0.035,
      shadowRadius: 6,
    },

    moneyCardPressed: {
      opacity: 0.72,
      transform: [{ scale: 0.985 }],
    },

    moneyIcon: {
      width: 47,
      height: 47,
      borderRadius: 15,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 14,
    },

    moneyContent: {
      flex: 1,
    },

    moneyLabel: {
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: '600',
    },

    moneyValue: {
      fontSize: 18,
      fontWeight: '900',
      color: colors.text,
      marginTop: 6,
    },

    chevron: {
      color: colors.textSecondary,
    },

    // LOADING

    loadingContainer: {
      paddingVertical: 55,
      alignItems: 'center',
      justifyContent: 'center',
    },

    loadingText: {
      color: colors.textSecondary,
      fontSize: 13,
      marginTop: 12,
    },

    // ERROR

    errorCard: {
      backgroundColor: isDark ? '#301818' : '#FFF0F0',
      borderRadius: 14,
      padding: 14,
      marginBottom: 18,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      borderWidth: 1,
      borderColor: isDark ? '#542626' : '#F8DADA',
    },

    errorIcon: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: isDark ? '#482020' : '#FFE1E1',
      alignItems: 'center',
      justifyContent: 'center',
    },

    errorTitle: {
      fontWeight: '800',
      color: colors.danger,
      fontSize: 13,
    },

    errorText: {
      color: colors.text,
      fontSize: 12,
      marginTop: 4,
    },

    // FOOTER

    footer: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 27,
      gap: 10,
    },

    footerLine: {
      height: 1,
      backgroundColor: colors.border,
      flex: 1,
    },

    footerContent: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },

    footerText: {
      color: colors.textSecondary,
      fontSize: 10,
      fontWeight: '600',
    },

    // SIDEBAR

    sidebarOverlay: {
      flex: 1,
      flexDirection: 'row',
    },

   sidebarBackdrop: {
  ...StyleSheet.absoluteFill,
  backgroundColor: isDark
    ? 'rgba(0,0,0,0.65)'
    : 'rgba(0,0,0,0.45)',
},

    sidebarPanel: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: 0,
      width: SIDEBAR_WIDTH,
      backgroundColor: colors.background,
      borderTopRightRadius: 24,
      borderBottomRightRadius: 24,
      borderRightWidth: 1,
      borderColor: colors.border,
      paddingTop: Platform.OS === 'ios' ? 55 : 35,
      shadowColor: '#000',
      shadowOffset: { width: 4, height: 0 },
      shadowOpacity: isDark ? 0.5 : 0.15,
      shadowRadius: 12,
      elevation: 18,
    },

    sidebarHeader: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      paddingHorizontal: 20,
      paddingBottom: 16,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },

    sidebarEyebrow: {
      fontSize: 10,
      fontWeight: '900',
      letterSpacing: 1.3,
      color: colors.primary,
      marginBottom: 6,
    },

    sidebarTitle: {
      fontSize: 24,
      fontWeight: '900',
      color: colors.text,
    },

    sidebarSubtitle: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 4,
    },

    sidebarClose: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },

    sidebarContent: {
      paddingHorizontal: 16,
      paddingTop: 16,
      paddingBottom: 30,
    },

    sidebarItem: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.card,
      borderRadius: 14,
      paddingHorizontal: 12,
      paddingVertical: 12,
      marginBottom: 10,
      borderWidth: 1,
      borderColor: colors.border,
    },

    sidebarItemIcon: {
      width: 42,
      height: 42,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
    },

    sidebarItemText: {
      flex: 1,
      marginRight: 8,
    },

    sidebarItemTitle: {
      fontSize: 14,
      fontWeight: '800',
      color: colors.text,
    },

    sidebarItemDescription: {
      fontSize: 11,
      color: colors.textSecondary,
      marginTop: 3,
      lineHeight: 15,
    },

    sidebarInfo: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      backgroundColor: isDark ? '#14291D' : '#EAF5ED',
      paddingHorizontal: 12,
      paddingVertical: 11,
      borderRadius: 11,
      marginTop: 6,
      borderWidth: isDark ? 1 : 0,
      borderColor: isDark ? '#28543A' : 'transparent',
    },

    sidebarInfoText: {
      color: colors.success,
      fontSize: 11,
      fontWeight: '700',
    },
  });
}

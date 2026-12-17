
import React, { useMemo } from 'react';
import { Link, useRouter } from 'expo-router';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// Ovay ity chemin ity raha hafa ny toerana misy ny ThemeContext
import { useTheme } from '../../contexts/ThemeContext';

const menuItems = [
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
    title: 'Prospection',
    description: 'Suivi commercial et nouveaux prospects',
    icon: 'megaphone-outline' as const,
    route: '/feedback' as const,
    color: '#FCE8E6',
    darkColor: '#402725',
  },
  {
    title: 'Feedback clients',
    description: 'Avis, suggestions et retours clients',
    icon: 'chatbubbles-outline' as const,
    route: '/feedback' as const,
    color: '#EDE7F6',
    darkColor: '#302641',
  },
  {
    title: 'Notes & Dépenses',
    description: 'Notes personnelles et suivi des dépenses',
    icon: 'document-text-outline' as const,
    route: '/notes' as const,
    color: '#E5F5EC',
    darkColor: '#1D3829',
  },
];

export default function MenuScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();

  const styles = useMemo(
    () => createStyles(colors, isDark),
    [colors, isDark]
  );

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
  
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {/* HEADER */}
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.eyebrow}>
              ESPACE DE GESTION
            </Text>

            <Text style={styles.title}>
              Menu
            </Text>

            <Text style={styles.subtitle}>
              Retrouvez tous vos outils de gestion.
            </Text>
          </View>

          <Pressable
            onPress={() => {
              if (router.canGoBack()) {
                router.back();
              }
            }}
            style={({ pressed }) => [
              styles.backButton,
              pressed && styles.buttonPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Retour"
          >
            <Ionicons
              name="chevron-back"
              size={24}
              color={colors.text}
            />
          </Pressable>
        </View>

        {/* SECTION */}
        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>
              Modules disponibles
            </Text>

            <Text style={styles.sectionSubtitle}>
              Accédez rapidement à vos espaces.
            </Text>
          </View>

          <View style={styles.countBadge}>
            <Text style={styles.sectionCount}>
              {menuItems.length}
            </Text>
          </View>
        </View>

        {/* MENU ITEMS */}
        <View style={styles.menuList}>
          {menuItems.map((item, index) => (
            <Link
              key={`${item.title}-${index}`}
              href={item.route}
              asChild
            >
              <Pressable
                style={({ pressed }) => [
                  styles.card,
                  pressed && styles.cardPressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel={`Ouvrir ${item.title}`}
              >
                {/* ICON */}
                <View
                  style={[
                    styles.iconBox,
                    {
                      backgroundColor: isDark
                        ? item.darkColor
                        : item.color,
                    },
                  ]}
                >
                  <Ionicons
                    name={item.icon}
                    size={23}
                    color={colors.text}
                  />
                </View>

                {/* TEXT */}
                <View style={styles.cardText}>
                  <Text style={styles.cardTitle}>
                    {item.title}
                  </Text>

                  <Text style={styles.cardDescription}>
                    {item.description}
                  </Text>
                </View>

                {/* CHEVRON */}
                <View style={styles.chevronBox}>
                  <Ionicons
                    name="chevron-forward"
                    size={18}
                    color={colors.primary}
                  />
                </View>
              </Pressable>
            </Link>
          ))}
        </View>

        {/* OFFLINE INFORMATION */}
        <View style={styles.info}>
          <View style={styles.infoHeader}>
            <View style={styles.infoIcon}>
              <Ionicons
                name="shield-checkmark-outline"
                size={20}
                color={colors.success}
              />
            </View>

            <Text style={styles.infoTitle}>
              Protection de vos données
            </Text>
          </View>

          <Text style={styles.infoText}>
            Vos données sont enregistrées localement sur votre appareil.
            L'application fonctionne sans connexion internet.
          </Text>

          <View style={styles.infoDivider} />

          <View style={styles.offlineStatus}>
            <View style={styles.statusDot} />

            <Text style={styles.offlineText}>
              Mode hors connexion activé
            </Text>
          </View>
        </View>

        {/* FOOTER */}
        <Text style={styles.footer}>
          Application de gestion • Version 1.0
        </Text>
      </ScrollView>
    </View>
  );
}

// ======================================================
// STYLES DYNAMIQUES LIGHT / DARK
// ======================================================

function createStyles(colors: any, isDark: boolean) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },

    content: {
      paddingHorizontal: 20,
      paddingTop: 45,
      paddingBottom: 35,
    },

    // HEADER
    header: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      marginBottom: 32,
    },

    headerText: {
      flex: 1,
      paddingRight: 12,
    },

    eyebrow: {
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 1.3,
      color: colors.primary,
      marginBottom: 7,
    },

    title: {
      fontSize: 29,
      fontWeight: '900',
      color: colors.text,
    },

    subtitle: {
      color: colors.textSecondary,
      marginTop: 6,
      fontSize: 14,
    },

    backButton: {
      width: 43,
      height: 43,
      borderRadius: 13,
      backgroundColor: colors.card,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: colors.border,
      flexShrink: 0,
    },

    buttonPressed: {
      opacity: 0.65,
      transform: [{ scale: 0.96 }],
    },

    // SECTION
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 15,
    },

    sectionTitle: {
      fontSize: 18,
      fontWeight: '800',
      color: colors.text,
    },

    sectionSubtitle: {
      fontSize: 13,
      color: colors.textSecondary,
      marginTop: 5,
    },

    countBadge: {
      minWidth: 32,
      height: 32,
      paddingHorizontal: 8,
      borderRadius: 10,
      backgroundColor: isDark ? '#3A321C' : '#FFF0BD',
      alignItems: 'center',
      justifyContent: 'center',
    },

    sectionCount: {
      fontSize: 13,
      fontWeight: '900',
      color: isDark ? '#F4C542' : '#795A00',
    },

    // MENU LIST
    menuList: {
      gap: 11,
      width: '100%',
    },

    // CARD
    card: {
      width: '100%',
      minHeight: 76,
      backgroundColor: colors.card,
      borderRadius: 14,
      paddingHorizontal: 14,
      paddingVertical: 15,
      flexDirection: 'row',
      alignItems: 'center',
      position: 'relative',
      borderWidth: 1,
      borderColor: colors.border,
    },

    cardPressed: {
      opacity: 0.7,
      transform: [{ scale: 0.985 }],
    },

    // ICON
    iconBox: {
      width: 45,
      height: 45,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },

    // TEXT
    cardText: {
      flex: 1,
      minWidth: 0,
      marginLeft: 13,
      marginRight: 48,
    },

    cardTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.text,
    },

    cardDescription: {
      fontSize: 13,
      color: colors.textSecondary,
      marginTop: 5,
      lineHeight: 18,
    },

    // CHEVRON
    chevronBox: {
      position: 'absolute',
      right: 14,
      top: 0,
      bottom: 0,
      width: 32,
      alignItems: 'center',
      justifyContent: 'center',
    },

    // OFFLINE INFORMATION
    info: {
      backgroundColor: isDark ? '#14291D' : '#EAF5ED',
      padding: 16,
      borderRadius: 14,
      marginTop: 22,
      borderWidth: isDark ? 1 : 0,
      borderColor: isDark ? '#28543A' : 'transparent',
    },

    infoHeader: {
      flexDirection: 'row',
      alignItems: 'center',
    },

    infoIcon: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: colors.card,
      alignItems: 'center',
      justifyContent: 'center',
    },

    infoTitle: {
      fontSize: 15,
      fontWeight: '800',
      color: colors.success,
      marginLeft: 10,
      flex: 1,
    },

    infoText: {
      fontSize: 13,
      color: isDark ? '#B7D9C2' : '#28613D',
      lineHeight: 20,
      marginTop: 11,
    },

    infoDivider: {
      height: 1,
      backgroundColor: isDark ? '#28543A' : '#D1E8D8',
      marginVertical: 12,
    },

    offlineStatus: {
      flexDirection: 'row',
      alignItems: 'center',
    },

    statusDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.success,
      marginRight: 8,
    },

    offlineText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.success,
    },

    // FOOTER
    footer: {
      textAlign: 'center',
      color: colors.textSecondary,
      fontSize: 12,
      marginTop: 25,
    },
  });
}

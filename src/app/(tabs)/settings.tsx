
/**
 * LIFE'S ART NOTES
 * SETTINGS SCREEN
 * File: app/(tabs)/settings.tsx
 *
 * Features:
 * - Dark Mode / Light Mode
 * - ThemeContext
 * - Sauvegarde SQLite JSON
 * - Restauration SQLite JSON
 * - Validation avant restauration
 * - Dernière sauvegarde
 * - Offline 100%
 * - Interface épurée sans icônes inutiles
 */

import React, {
  useCallback,
  useEffect,
  useState,
} from 'react';

import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  StatusBar,
  TouchableOpacity,
  Switch,
  SafeAreaView,
  Platform,
  Alert,
  ActivityIndicator,
} from 'react-native';

import AsyncStorage from '@react-native-async-storage/async-storage';

import { useTheme } from '../../contexts/ThemeContext';

import {
  exportDatabaseBackup,
  pickBackupFile,
  restoreDatabaseBackup,
} from '../../services/backup.service';

// ======================================================
// CONSTANTS
// ======================================================

const LAST_BACKUP_KEY = '@life_art_notes_last_backup';

// ======================================================
// SCREEN
// ======================================================

export default function SettingsScreen() {
  const { mode, isDark, colors, setMode } = useTheme();

  const [isBackingUp, setIsBackingUp] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [lastBackup, setLastBackup] = useState<string | null>(null);

  const isBusy = isBackingUp || isRestoring;

  const styles = createStyles(colors, isDark);

  // ====================================================
  // LOAD LAST BACKUP
  // ====================================================

  const loadLastBackup = useCallback(async () => {
    try {
      const value = await AsyncStorage.getItem(LAST_BACKUP_KEY);
      setLastBackup(value);
    } catch (error) {
      console.error(
        'Erreur lecture dernière sauvegarde:',
        error,
      );
    }
  }, []);

  useEffect(() => {
    loadLastBackup();
  }, [loadLastBackup]);

  // ====================================================
  // THEME
  // ====================================================

  const handleThemeChange = async (value: boolean) => {
    try {
      await setMode(value ? 'dark' : 'light');
    } catch (error) {
      Alert.alert(
        'Erreur',
        'Impossible de modifier le thème.',
      );
    }
  };

  // ====================================================
  // BACKUP
  // ====================================================

  const handleBackup = async () => {
    if (isBusy) return;

    setIsBackingUp(true);

    try {
      const result = await exportDatabaseBackup();

      await AsyncStorage.setItem(
        LAST_BACKUP_KEY,
        result.createdAt,
      );

      setLastBackup(result.createdAt);

      Alert.alert(
        'Sauvegarde prête',
        `Votre sauvegarde JSON a été générée.\n\n` +
          `Enregistrements : ${result.totalRecords}\n\n` +
          `Vous pouvez maintenant enregistrer le fichier sur votre téléphone, votre ordinateur ou une clé USB.`,
        [{ text: 'OK' }],
      );
    } catch (error) {
      Alert.alert(
        'Erreur de sauvegarde',
        error instanceof Error
          ? error.message
          : 'Une erreur est survenue.',
      );
    } finally {
      setIsBackingUp(false);
    }
  };

  // ====================================================
  // RESTORE
  // ====================================================

  const handleRestore = async () => {
    if (isBusy) return;

    try {
      const fileUri = await pickBackupFile();

      if (!fileUri) {
        return;
      }

      Alert.alert(
        'Confirmer la restauration',
        'ATTENTION : cette opération va remplacer les données actuellement présentes dans LIFE’S ART NOTES par celles du fichier sélectionné.\n\n' +
          'Assurez-vous d’avoir effectué une sauvegarde récente avant de continuer.\n\n' +
          'Voulez-vous vraiment continuer ?',
        [
          {
            text: 'Annuler',
            style: 'cancel',
          },
          {
            text: 'Restaurer',
            style: 'destructive',
            onPress: async () => {
              setIsRestoring(true);

              try {
                const result =
                  await restoreDatabaseBackup(fileUri);

                Alert.alert(
                  'Restauration terminée',
                  `Les données ont été restaurées avec succès.\n\n` +
                    `Enregistrements restaurés : ${result.totalRecords}\n\n` +
                    `Date du backup : ${formatDate(result.createdAt)}\n\n` +
                    `Vous pouvez maintenant revenir à l’accueil.`,
                  [{ text: 'OK' }],
                );

                await loadLastBackup();
              } catch (error) {
                Alert.alert(
                  'Erreur de restauration',
                  error instanceof Error
                    ? error.message
                    : 'La restauration a échoué.',
                );
              } finally {
                setIsRestoring(false);
              }
            },
          },
        ],
      );
    } catch (error) {
      Alert.alert(
        'Erreur',
        error instanceof Error
          ? error.message
          : 'Impossible de sélectionner le fichier.',
      );
    }
  };

  // ====================================================
  // UI
  // ====================================================

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
       
      />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* HEADER */}

        <View style={styles.header}>
          <Text style={styles.headerTitle}>
            Paramètres
          </Text>

          <Text style={styles.headerSubtitle}>
            Personnalisez votre application
          </Text>
        </View>

        {/* APPARENCE */}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            APPARENCE
          </Text>

          <View style={styles.card}>
            {/* MODE SWITCH */}

            <View style={styles.settingRow}>
              <View style={styles.settingInfo}>
                <Text style={styles.settingTitle}>
                  Mode sombre
                </Text>

                <Text style={styles.settingDescription}>
                  {isDark
                    ? 'Le thème sombre est activé'
                    : 'Le thème clair est activé'}
                </Text>
              </View>

              <Switch
                value={isDark}
                onValueChange={handleThemeChange}
                trackColor={{
                  false: '#D1D5DB',
                  true: colors.primary,
                }}
                thumbColor="#FFFFFF"
                ios_backgroundColor="#D1D5DB"
              />
            </View>

            <View style={styles.divider} />

            {/* THEME PREVIEW */}

            <Text style={styles.themeSectionLabel}>
              Choisir un thème
            </Text>

            <View style={styles.themePreview}>
              {/* LIGHT */}

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setMode('light')}
                style={[
                  styles.themeOption,
                  mode === 'light' && styles.themeOptionActive,
                ]}
              >
                <View style={styles.lightPreview}>
                  <View style={styles.previewHeaderLight} />
                  <View style={styles.previewLineLight} />
                  <View style={styles.previewLineShortLight} />
                </View>

                <Text
                  style={[
                    styles.themeLabel,
                    mode === 'light' && styles.themeLabelActive,
                  ]}
                >
                  Clair
                </Text>

                {mode === 'light' && (
                  <Text style={styles.selectedLabel}>
                    Activé
                  </Text>
                )}
              </TouchableOpacity>

              {/* DARK */}

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setMode('dark')}
                style={[
                  styles.themeOption,
                  mode === 'dark' && styles.themeOptionActive,
                ]}
              >
                <View style={styles.darkPreview}>
                  <View style={styles.previewHeaderDark} />
                  <View style={styles.previewLineDark} />
                  <View style={styles.previewLineShortDark} />
                </View>

                <Text
                  style={[
                    styles.themeLabel,
                    mode === 'dark' && styles.themeLabelActive,
                  ]}
                >
                  Sombre
                </Text>

                {mode === 'dark' && (
                  <Text style={styles.selectedLabel}>
                    Activé
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* SAUVEGARDE ET RESTAURATION */}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            SAUVEGARDE ET RESTAURATION
          </Text>

          <View style={styles.card}>
            {/* INTRO */}

            <View style={styles.backupIntro}>
              <Text style={styles.settingTitle}>
                Protection de vos données
              </Text>

              <Text style={styles.settingDescription}>
                Sauvegardez et restaurez toutes vos données localement, sans connexion Internet.
              </Text>
            </View>

            {/* LAST BACKUP */}

            <View style={styles.lastBackup}>
              <Text style={styles.lastBackupLabel}>
                Dernière sauvegarde effectuée
              </Text>

              <Text style={styles.lastBackupDate}>
                {lastBackup
                  ? formatDate(lastBackup)
                  : 'Aucune sauvegarde enregistrée'}
              </Text>
            </View>

            <View style={styles.divider} />

            {/* EXPORT */}

            <TouchableOpacity
              activeOpacity={0.8}
              disabled={isBusy}
              onPress={handleBackup}
              style={[
                styles.backupButton,
                styles.exportButton,
                isBusy && styles.disabledButton,
              ]}
            >
              {isBackingUp ? (
                <ActivityIndicator
                  color="#FFFFFF"
                  size="small"
                />
              ) : (
                <Text style={styles.actionButtonTitle}>
                  Sauvegarder mes données
                </Text>
              )}

              {isBackingUp && (
                <Text style={styles.actionButtonLoading}>
                  Création de la sauvegarde...
                </Text>
              )}

              {!isBackingUp && (
                <Text style={styles.actionButtonSubtitle}>
                  Exporter toutes les données en JSON
                </Text>
              )}
            </TouchableOpacity>

            {/* IMPORT */}

            <TouchableOpacity
              activeOpacity={0.8}
              disabled={isBusy}
              onPress={handleRestore}
              style={[
                styles.backupButton,
                styles.restoreButton,
                isBusy && styles.disabledButton,
              ]}
            >
              {isRestoring ? (
                <ActivityIndicator
                  color={colors.primary}
                  size="small"
                />
              ) : (
                <Text style={styles.restoreButtonTitle}>
                  Restaurer mes données
                </Text>
              )}

              {isRestoring && (
                <Text style={styles.restoreLoading}>
                  Restauration en cours...
                </Text>
              )}

              {!isRestoring && (
                <Text style={styles.restoreButtonSubtitle}>
                  Importer une sauvegarde JSON
                </Text>
              )}
            </TouchableOpacity>

            {/* SECURITY NOTE */}

            <View style={styles.warningBox}>
              <Text style={styles.warningTitle}>
                Attention
              </Text>

              <Text style={styles.warningText}>
                La restauration remplace les données actuelles. Vérifiez toujours le fichier avant de confirmer.
              </Text>
            </View>
          </View>
        </View>

        {/* APPLICATION */}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            APPLICATION
          </Text>

          <View style={styles.card}>
            <View style={styles.infoRow}>
              <View style={styles.settingInfo}>
                <Text style={styles.settingTitle}>
                  À propos
                </Text>

                <Text style={styles.settingDescription}>
                  LIFE'S ART NOTES
                </Text>
              </View>

              <Text style={styles.version}>
                v1.0.0
              </Text>
            </View>
          </View>
        </View>

        {/* FOOTER */}

        <View style={styles.footer}>
          <Text style={styles.footerTitle}>
            LIFE'S ART NOTES
          </Text>

          <Text style={styles.footerText}>
            Gestion simplifiée, au quotidien.
          </Text>

          <Text style={styles.footerOffline}>
            Fonctionnement hors ligne
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// ======================================================
// DATE FORMAT
// ======================================================

function formatDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// ======================================================
// STYLES
// ======================================================

const createStyles = (colors: any, isDark: boolean) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.background,
    },

    container: {
      flex: 1,
      backgroundColor: colors.background,
    },

    content: {
      paddingHorizontal: 20,
      paddingTop: Platform.OS === 'android' ? 30 : 18,
      paddingBottom: 40,
    },

    // HEADER

    header: {
      marginBottom: 30,
      paddingTop: 8,
    },

    headerTitle: {
      fontSize: 27,
      fontWeight: '900',
      color: colors.text,
    },

    headerSubtitle: {
      fontSize: 13,
      color: colors.textSecondary,
      marginTop: 6,
    },

    // SECTION

    section: {
      marginBottom: 27,
    },

    sectionTitle: {
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 1.2,
      color: colors.textSecondary,
      marginBottom: 12,
      marginLeft: 3,
    },

    card: {
      backgroundColor: colors.card,
      borderRadius: 18,
      padding: 17,
      borderWidth: 1,
      borderColor: colors.border,
    },

    settingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 48,
    },

    infoRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },

    settingInfo: {
      flex: 1,
    },

    settingTitle: {
      fontSize: 14,
      fontWeight: '800',
      color: colors.text,
    },

    settingDescription: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 5,
      lineHeight: 18,
    },

    divider: {
      height: 1,
      backgroundColor: colors.border,
      marginVertical: 17,
    },

    // THEME

    themeSectionLabel: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.textSecondary,
      marginBottom: 12,
    },

    themePreview: {
      flexDirection: 'row',
      gap: 12,
    },

    themeOption: {
      flex: 1,
      borderWidth: 1.5,
      borderColor: colors.border,
      borderRadius: 13,
      padding: 9,
      alignItems: 'center',
    },

    themeOptionActive: {
      borderColor: colors.primary,
      backgroundColor: isDark ? '#252525' : '#FFFCF1',
    },

    lightPreview: {
      width: '100%',
      height: 76,
      backgroundColor: '#F5F6FA',
      borderRadius: 8,
      padding: 10,
      justifyContent: 'center',
    },

    darkPreview: {
      width: '100%',
      height: 76,
      backgroundColor: '#000000',
      borderRadius: 8,
      padding: 10,
      justifyContent: 'center',
    },

    previewHeaderLight: {
      width: '55%',
      height: 7,
      borderRadius: 4,
      backgroundColor: '#D4D4D8',
      marginBottom: 8,
    },

    previewLineLight: {
      width: '85%',
      height: 5,
      borderRadius: 4,
      backgroundColor: '#E4E4E7',
      marginBottom: 6,
    },

    previewLineShortLight: {
      width: '55%',
      height: 5,
      borderRadius: 4,
      backgroundColor: '#E4E4E7',
    },

    previewHeaderDark: {
      width: '55%',
      height: 7,
      borderRadius: 4,
      backgroundColor: '#525252',
      marginBottom: 8,
    },

    previewLineDark: {
      width: '85%',
      height: 5,
      borderRadius: 4,
      backgroundColor: '#404040',
      marginBottom: 6,
    },

    previewLineShortDark: {
      width: '55%',
      height: 5,
      borderRadius: 4,
      backgroundColor: '#404040',
    },

    themeLabel: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.text,
      marginTop: 11,
    },

    themeLabelActive: {
      color: colors.primary,
    },

    selectedLabel: {
      fontSize: 10,
      fontWeight: '800',
      color: colors.primary,
      marginTop: 4,
    },

    // BACKUP INTRO

    backupIntro: {
      marginBottom: 17,
    },

    // LAST BACKUP

    lastBackup: {
      backgroundColor: isDark ? '#202020' : '#F7F7F7',
      padding: 14,
      borderRadius: 12,
    },

    lastBackupLabel: {
      fontSize: 11,
      color: colors.textSecondary,
      fontWeight: '600',
    },

    lastBackupDate: {
      fontSize: 13,
      fontWeight: '800',
      color: colors.text,
      marginTop: 6,
    },

    // BUTTONS

    backupButton: {
      minHeight: 65,
      borderRadius: 13,
      paddingHorizontal: 15,
      paddingVertical: 13,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 11,
    },

    exportButton: {
      backgroundColor: colors.primary,
    },

    restoreButton: {
      backgroundColor: isDark ? '#252525' : '#FFF8DF',
      borderWidth: 1,
      borderColor: colors.border,
    },

    actionButtonTitle: {
      fontSize: 14,
      fontWeight: '800',
      color: '#FFFFFF',
    },

    actionButtonSubtitle: {
      fontSize: 11,
      color: '#FFFFFF',
      opacity: 0.9,
      marginTop: 5,
    },

    actionButtonLoading: {
      fontSize: 12,
      fontWeight: '700',
      color: '#FFFFFF',
      marginTop: 7,
    },

    restoreButtonTitle: {
      fontSize: 14,
      fontWeight: '800',
      color: colors.text,
    },

    restoreButtonSubtitle: {
      fontSize: 11,
      color: colors.textSecondary,
      marginTop: 5,
    },

    restoreLoading: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.textSecondary,
      marginTop: 7,
    },

    disabledButton: {
      opacity: 0.55,
    },

    // WARNING

    warningBox: {
      backgroundColor: isDark ? '#302717' : '#FFF7E6',
      padding: 13,
      borderRadius: 11,
      marginTop: 5,
    },

    warningTitle: {
      fontSize: 12,
      fontWeight: '800',
      color: isDark ? '#FCD58B' : '#92400E',
      marginBottom: 5,
    },

    warningText: {
      fontSize: 11,
      lineHeight: 17,
      color: isDark ? '#FCD58B' : '#92400E',
    },

    // APPLICATION

    version: {
      fontSize: 12,
      fontWeight: '800',
      color: colors.textSecondary,
    },

    // FOOTER

    footer: {
      alignItems: 'center',
      marginTop: 12,
      paddingTop: 15,
    },

    footerTitle: {
      fontSize: 12,
      fontWeight: '900',
      letterSpacing: 1.5,
      color: colors.text,
    },

    footerText: {
      fontSize: 11,
      color: colors.textSecondary,
      marginTop: 6,
    },

    footerOffline: {
      fontSize: 10,
      fontWeight: '700',
      color: colors.success,
      marginTop: 7,
    },
  });

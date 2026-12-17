
import React, { useState } from 'react';
import {
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { AppButton } from '../../components/AppButton';
import { backupService } from './backup.service';

export default function BackupScreen() {
  const [loadingBackup, setLoadingBackup] = useState(false);
  const [loadingRestore, setLoadingRestore] = useState(false);

  async function handleBackup() {
    try {
      setLoadingBackup(true);

      const fileUri = await backupService.shareBackup();

      Alert.alert(
        'Backup réussi',
        `Ny sauvegarde dia vita.\n\nFichier : ${fileUri}`
      );
    } catch (error) {
      Alert.alert(
        'Erreur backup',
        error instanceof Error ? error.message : 'Tsy vita ny backup.'
      );
    } finally {
      setLoadingBackup(false);
    }
  }

  function handleRestore() {
    Alert.alert(
      'Attention : restauration',
      'Hosoloina amin’ny données ao amin’ilay backup ny données rehetra ao amin’ny application. Ataovy azo antoka fa efa manana backup vaovao ianao.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Continuer',
          style: 'destructive',
          onPress: async () => {
            try {
              setLoadingRestore(true);

              const restored = await backupService.restoreFromFile();

              if (restored) {
                Alert.alert(
                  'Restauration réussie',
                  'Naverina tao amin’ny application ny données. Mety ilaina ny mamerina manokatra ny écran.'
                );
              }
            } catch (error) {
              Alert.alert(
                'Erreur restauration',
                error instanceof Error ? error.message : 'Tsy vita ny restauration.'
              );
            } finally {
              setLoadingRestore(false);
            }
          },
        },
      ]
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Sauvegarde & restauration</Text>
        <Text style={styles.subtitle}>
          Arovy ny données rehetra ao amin’ny LifeArtNotes.
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.icon}>💾</Text>
        <Text style={styles.cardTitle}>Sauvegarder mes données</Text>
        <Text style={styles.description}>
          Mamorona fichier JSON misy ny clients, notes, dépenses,
          recettes, feedback, recouvrement ary opérations bancaires.
        </Text>

        <AppButton
          title={loadingBackup ? 'Préparation...' : 'Créer une sauvegarde'}
          onPress={handleBackup}
          disabled={loadingBackup || loadingRestore}
        />
      </View>

      <View style={styles.card}>
        <Text style={styles.icon}>📂</Text>
        <Text style={styles.cardTitle}>Restaurer une sauvegarde</Text>
        <Text style={styles.description}>
          Misafidiana fichier backup JSON efa natao teo aloha
          mba hamerenana ny données.
        </Text>

        <AppButton
          title={loadingRestore ? 'Restauration...' : 'Choisir un backup'}
          onPress={handleRestore}
          disabled={loadingBackup || loadingRestore}
        />
      </View>

      <Text style={styles.warning}>
        Important : tehirizo amin’ny toerana hafa koa ny fichier backup,
        ohatra amin’ny ordinateur na disque externe.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: '#F7F7F7' },
  header: { marginBottom: 20 },
  title: { fontSize: 23, fontWeight: '800', color: '#222' },
  subtitle: { color: '#666', marginTop: 6, lineHeight: 20 },
  card: {
    backgroundColor: '#FFF',
    borderRadius: 14,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#EEE',
  },
  icon: { fontSize: 30, marginBottom: 10 },
  cardTitle: { fontSize: 17, fontWeight: '700', color: '#222' },
  description: { color: '#666', lineHeight: 21, marginVertical: 12 },
  warning: {
    color: '#805D00',
    backgroundColor: '#FFF4CC',
    padding: 12,
    borderRadius: 10,
    lineHeight: 20,
  },
});

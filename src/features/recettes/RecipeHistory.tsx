
import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';

import { recettesService } from './recettes.service';
import type { Recette, RecipeModification } from '../../types';

type Props = {
  recette: Recette;
};

export default function RecipeHistory({ recette }: Props) {
  const [history, setHistory] = useState<RecipeModification[]>([]);

  useEffect(() => {
    recettesService.getHistory(recette.id)
      .then(setHistory)
      .catch(() => Alert.alert('Erreur', 'Tsy afaka namaky historique.'));
  }, [recette.id]);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Historique : {recette.name}</Text>

      {history.length === 0 ? (
        <Text style={styles.empty}>Mbola tsy misy modification voatahiry.</Text>
      ) : (
        history.map((item) => (
          <View key={item.id} style={styles.card}>
            <Text style={styles.date}>{item.modification_date}</Text>
            <Text style={styles.name}>{item.ingredient_name}</Text>

            <Text style={styles.detail}>
              Talohan'izay : {item.old_quantity ?? '-'} {item.old_unit ?? ''}
            </Text>
            <Text style={styles.detail}>
              Ankehitriny : {item.new_quantity ?? '-'} {item.new_unit ?? ''}
            </Text>

            {!!item.modification_description && (
              <Text style={styles.detail}>{item.modification_description}</Text>
            )}
            {!!item.reason && (
              <Text style={styles.reason}>Antony : {item.reason}</Text>
            )}
            {!!item.observation && (
              <Text style={styles.detail}>Fanamarihana : {item.observation}</Text>
            )}
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16 },
  title: { fontSize: 20, fontWeight: '700', marginBottom: 16, color: '#222' },
  card: {
    padding: 14, borderRadius: 12, backgroundColor: '#FFF',
    borderWidth: 1, borderColor: '#EEE', marginBottom: 10,
  },
  date: { color: '#946C00', fontWeight: '700' },
  name: { fontSize: 16, fontWeight: '700', marginTop: 6, color: '#222' },
  detail: { color: '#555', marginTop: 5 },
  reason: { color: '#333', marginTop: 6, fontWeight: '600' },
  empty: { color: '#777', textAlign: 'center', marginTop: 20 },
});

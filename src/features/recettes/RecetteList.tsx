
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import { recettesService } from './recettes.service';
import type { Recette } from '../../types';

type Props = {
  onAdd: () => void;
  onEdit: (recette: Recette) => void;
  onHistory: (recette: Recette) => void;
};

export default function RecetteList({ onAdd, onEdit, onHistory }: Props) {
  const [items, setItems] = useState<Recette[]>([]);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setItems(await recettesService.getAll(search));
  }, [search]);

  useEffect(() => {
    load().catch(() => Alert.alert('Erreur', 'Tsy afaka namaky recettes.'));
  }, [load]);

  function remove(item: Recette) {
    Alert.alert('Supprimer', `Hofafana ve ny recette "${item.name}" ?`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          try {
            await recettesService.delete(item.id);
            await load();
          } catch {
            Alert.alert('Erreur', 'Tsy afaka mamafa recette.');
          }
        },
      },
    ]);
  }

  return (
    <View style={styles.container}>
      <TextInput
        style={styles.search}
        value={search}
        onChangeText={setSearch}
        placeholder="Rechercher une recette..."
      />

      <TouchableOpacity style={styles.add} onPress={onAdd}>
        <Text style={styles.addText}>+ Nouvelle recette</Text>
      </TouchableOpacity>

      <FlatList
        data={items}
        keyExtractor={(item) => String(item.id)}
        ListEmptyComponent={<Text style={styles.empty}>Aucune recette.</Text>}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.name}>{item.name}</Text>
            {!!item.category && <Text style={styles.category}>{item.category}</Text>}
            <Text style={styles.detail}>
              {item.ingredients?.length ?? 0} ingrédient(s)
            </Text>

            <View style={styles.actions}>
              <TouchableOpacity onPress={() => onEdit(item)}>
                <Text style={styles.action}>Modifier</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => onHistory(item)}>
                <Text style={styles.action}>Historique</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => remove(item)}>
                <Text style={styles.delete}>Supprimer</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  search: {
    borderWidth: 1, borderColor: '#DDD', borderRadius: 10,
    padding: 12, marginBottom: 10,
  },
  add: {
    backgroundColor: '#F4C542', padding: 14,
    borderRadius: 10, alignItems: 'center', marginBottom: 12,
  },
  addText: { fontWeight: '700', color: '#222' },
  card: {
    padding: 14, backgroundColor: '#FFF',
    borderRadius: 12, marginBottom: 10,
    borderWidth: 1, borderColor: '#EEE',
  },
  name: { fontSize: 16, fontWeight: '700', color: '#222' },
  category: { color: '#946C00', marginTop: 4 },
  detail: { color: '#777', marginTop: 6 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 18, marginTop: 14 },
  action: { color: '#946C00', fontWeight: '700' },
  delete: { color: '#C62828', fontWeight: '700' },
  empty: { textAlign: 'center', marginTop: 30, color: '#777' },
});

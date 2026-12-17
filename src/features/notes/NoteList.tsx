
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

import { notesService } from './notes.service';
import type { Note } from '../../types';

type Props = {
  onAdd: () => void;
  onEdit: (note: Note) => void;
};

export default function NoteList({ onAdd, onEdit }: Props) {
  const [items, setItems] = useState<Note[]>([]);
  const [search, setSearch] = useState('');
  const [expenseTotal, setExpenseTotal] = useState(0);

  const load = useCallback(async () => {
    const [data, total] = await Promise.all([
      notesService.getAll(search),
      notesService.getExpenseTotal(),
    ]);
    setItems(data);
    setExpenseTotal(total);
  }, [search]);

  useEffect(() => {
    load().catch(() => Alert.alert('Erreur', 'Tsy afaka namaky notes.'));
  }, [load]);

  function remove(item: Note) {
    Alert.alert('Supprimer', `Hofafana ve ny "${item.title}" ?`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          try {
            await notesService.delete(item.id);
            await load();
          } catch {
            Alert.alert('Erreur', 'Tsy afaka mamafa note.');
          }
        },
      },
    ]);
  }

  return (
    <View style={styles.container}>
      <Text style={styles.total}>
        Total dépenses : {expenseTotal.toLocaleString('fr-FR')} Ar
      </Text>

      <TextInput
        style={styles.search}
        placeholder="Rechercher une note..."
        value={search}
        onChangeText={setSearch}
      />

      <TouchableOpacity style={styles.add} onPress={onAdd}>
        <Text style={styles.addText}>+ Nouvelle note</Text>
      </TouchableOpacity>

      <FlatList
        data={items}
        keyExtractor={(item) => String(item.id)}
        ListEmptyComponent={<Text style={styles.empty}>Aucune note.</Text>}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.name}>{item.title}</Text>
            <Text style={styles.detail}>{item.note_date} • {item.category}</Text>
            {!!item.description && <Text style={styles.description}>{item.description}</Text>}
            {item.amount != null && (
              <Text style={styles.amount}>
                {Number(item.amount).toLocaleString('fr-FR')} Ar
              </Text>
            )}
            <View style={styles.actions}>
              <TouchableOpacity onPress={() => onEdit(item)}>
                <Text style={styles.edit}>Modifier</Text>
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
  total: {
    fontWeight: '700',
    fontSize: 16,
    marginBottom: 12,
    color: '#222',
  },
  search: {
    borderWidth: 1,
    borderColor: '#DDD',
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
  },
  add: {
    backgroundColor: '#F4C542',
    padding: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 12,
  },
  addText: { fontWeight: '700', color: '#222' },
  card: {
    backgroundColor: '#FFF',
    padding: 14,
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#EEE',
  },
  name: { fontWeight: '700', fontSize: 16, color: '#222' },
  detail: { color: '#777', marginTop: 4 },
  description: { color: '#444', marginTop: 8 },
  amount: { color: '#946C00', fontWeight: '700', marginTop: 8 },
  actions: { flexDirection: 'row', gap: 24, marginTop: 14 },
  edit: { color: '#946C00', fontWeight: '700' },
  delete: { color: '#C62828', fontWeight: '700' },
  empty: { textAlign: 'center', marginTop: 30, color: '#777' },
});

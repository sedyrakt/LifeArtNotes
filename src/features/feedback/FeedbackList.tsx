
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

import { feedbackService } from './feedback.service';
import type { ClientFeedback, FeedbackStatus } from '../../types';

type Props = {
  onAdd: () => void;
  onEdit: (item: ClientFeedback) => void;
};

const statusLabels: Record<FeedbackStatus, string> = {
  pending: 'En attente',
  in_progress: 'En cours',
  completed: 'Terminé',
};

export default function FeedbackList({ onAdd, onEdit }: Props) {
  const [items, setItems] = useState<ClientFeedback[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');

  const load = useCallback(async () => {
    setItems(await feedbackService.getAll(search, filter || undefined));
  }, [search, filter]);

  useEffect(() => {
    load().catch(() => Alert.alert('Erreur', 'Tsy afaka namaky feedback.'));
  }, [load]);

  function remove(item: ClientFeedback) {
    Alert.alert('Supprimer', 'Hofafana ve ity feedback ity ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          try {
            await feedbackService.delete(item.id);
            await load();
          } catch {
            Alert.alert('Erreur', 'Tsy afaka mamafa feedback.');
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
        placeholder="Recherche client, produit..."
      />

      <View style={styles.filters}>
        <Filter label="Tous" active={!filter} onPress={() => setFilter('')} />
        <Filter label="En attente" active={filter === 'pending'} onPress={() => setFilter('pending')} />
        <Filter label="En cours" active={filter === 'in_progress'} onPress={() => setFilter('in_progress')} />
        <Filter label="Terminé" active={filter === 'completed'} onPress={() => setFilter('completed')} />
      </View>

      <TouchableOpacity style={styles.add} onPress={onAdd}>
        <Text style={styles.addText}>+ Nouveau feedback</Text>
      </TouchableOpacity>

      <FlatList
        data={items}
        keyExtractor={(item) => String(item.id)}
        ListEmptyComponent={<Text style={styles.empty}>Aucun feedback.</Text>}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.name}>{item.client_name}</Text>
            {!!item.product_name && <Text style={styles.detail}>{item.product_name}</Text>}
            <Text style={styles.date}>{item.feedback_date}</Text>
            {!!item.feedback && <Text style={styles.detail}>{item.feedback}</Text>}
            <Text style={styles.status}>
              {statusLabels[item.status]}
            </Text>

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

function Filter({ label, active, onPress }: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[styles.filter, active && styles.filterActive]}
    >
      <Text style={active ? styles.filterTextActive : styles.filterText}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  search: {
    borderWidth: 1, borderColor: '#DDD', borderRadius: 10,
    padding: 12, marginBottom: 10,
  },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
  filter: { backgroundColor: '#EEE', borderRadius: 8, padding: 8 },
  filterActive: { backgroundColor: '#F4C542' },
  filterText: { color: '#444', fontSize: 12 },
  filterTextActive: { color: '#222', fontWeight: '700', fontSize: 12 },
  add: {
    backgroundColor: '#F4C542', padding: 14,
    borderRadius: 10, alignItems: 'center', marginBottom: 12,
  },
  addText: { color: '#222', fontWeight: '700' },
  card: {
    padding: 14, backgroundColor: '#FFF', borderRadius: 12,
    marginBottom: 10, borderWidth: 1, borderColor: '#EEE',
  },
  name: { fontSize: 16, fontWeight: '700', color: '#222' },
  detail: { color: '#555', marginTop: 6 },
  date: { color: '#946C00', marginTop: 4 },
  status: { fontWeight: '700', color: '#946C00', marginTop: 8 },
  actions: { flexDirection: 'row', gap: 24, marginTop: 14 },
  edit: { color: '#946C00', fontWeight: '700' },
  delete: { color: '#C62828', fontWeight: '700' },
  empty: { textAlign: 'center', marginTop: 30, color: '#777' },
});

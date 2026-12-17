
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

import { clientsService } from './clients.service';
import type { Client } from '../../types';

type Props = {
  onAdd: () => void;
  onEdit: (client: Client) => void;
};

export default function ClientList({ onAdd, onEdit }: Props) {
  const [clients, setClients] = useState<Client[]>([]);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    const data = await clientsService.getAll(search);
    setClients(data);
  }, [search]);

  useEffect(() => {
    load().catch(() => Alert.alert('Erreur', 'Tsy afaka namaky ny clients.'));
  }, [load]);

  function confirmDelete(client: Client) {
    Alert.alert(
      'Supprimer',
      `Hofafana ve i ${client.name} ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            try {
              await clientsService.delete(client.id);
              await load();
            } catch {
              Alert.alert('Erreur', 'Tsy afaka mamafa client.');
            }
          },
        },
      ]
    );
  }

  return (
    <View style={styles.container}>
      <TextInput
        style={styles.search}
        value={search}
        onChangeText={setSearch}
        placeholder="Recherche client..."
      />

      <TouchableOpacity style={styles.addButton} onPress={onAdd}>
        <Text style={styles.addText}>+ Ajouter un client</Text>
      </TouchableOpacity>

      <FlatList
        data={clients}
        keyExtractor={(item) => String(item.id)}
        ListEmptyComponent={
          <Text style={styles.empty}>Aucun client trouvé.</Text>
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.name}>{item.name}</Text>
            {!!item.phone && <Text style={styles.detail}>{item.phone}</Text>}
            {!!item.email && <Text style={styles.detail}>{item.email}</Text>}

            <View style={styles.actions}>
              <TouchableOpacity onPress={() => onEdit(item)}>
                <Text style={styles.edit}>Modifier</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => confirmDelete(item)}>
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
    borderWidth: 1,
    borderColor: '#DDD',
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
    color: '#222',
  },
  addButton: {
    backgroundColor: '#F4C542',
    padding: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 12,
  },
  addText: { fontWeight: '700', color: '#222' },
  card: {
    padding: 14,
    backgroundColor: '#FFF',
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#EEE',
  },
  name: { fontSize: 16, fontWeight: '700', color: '#222' },
  detail: { color: '#666', marginTop: 4 },
  actions: {
    flexDirection: 'row',
    gap: 24,
    marginTop: 14,
  },
  edit: { color: '#946C00', fontWeight: '700' },
  delete: { color: '#C62828', fontWeight: '700' },
  empty: { textAlign: 'center', marginTop: 30, color: '#777' },
});

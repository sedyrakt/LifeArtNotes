
import React, { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  Text,
  TextInput,
  View,
  StyleSheet,
  Alert,
  RefreshControl,
} from 'react-native';

import { COLORS } from '../../constants/colors';
import { recouvrementService } from './recouvrement.service';
import type { Recouvrement } from '../../types';

interface Props {
  onEdit?: (item: Recouvrement) => void;
  refreshKey?: number;
}

export default function RecouvrementList({
  onEdit,
  refreshKey = 0,
}: Props) {
  const [items, setItems] = useState<Recouvrement[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);

      const [data, sum] = await Promise.all([
        recouvrementService.getAll({ search }),
        recouvrementService.getTotal(),
      ]);

      setItems(data);
      setTotal(sum);
    } catch {
      Alert.alert('Erreur', 'Impossible de charger les recouvrements.');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadData();
  }, [loadData, refreshKey]);

  function confirmDelete(item: Recouvrement) {
    Alert.alert(
      'Supprimer',
      `Supprimer le recouvrement de ${item.client_name} ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            try {
              await recouvrementService.delete(item.id);
              await loadData();
            } catch {
              Alert.alert('Erreur', 'Suppression impossible.');
            }
          },
        },
      ],
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.totalCard}>
        <Text style={styles.totalLabel}>Total des recouvrements</Text>
        <Text style={styles.totalValue}>
          {total.toLocaleString('fr-FR')} Ar
        </Text>
      </View>

      <TextInput
        style={styles.search}
        value={search}
        onChangeText={setSearch}
        placeholder="Rechercher un client ou document..."
      />

      <FlatList
        data={items}
        keyExtractor={(item) => String(item.id)}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={loadData} />
        }
        ListEmptyComponent={
          <Text style={styles.empty}>Aucun recouvrement trouvé.</Text>
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.row}>
              <Text style={styles.client}>{item.client_name}</Text>
              <Text style={styles.amount}>
                {item.amount.toLocaleString('fr-FR')} Ar
              </Text>
            </View>

            <Text style={styles.detail}>
              Date : {item.operation_date}
            </Text>

            <Text style={styles.detail}>
              Paiement : {item.payment_method}
            </Text>

            {!!item.document_number && (
              <Text style={styles.detail}>
                Document : {item.document_number}
              </Text>
            )}

            <View style={styles.actions}>
              <Text
                onPress={() => onEdit?.(item)}
                style={styles.edit}
              >
                Modifier
              </Text>

              <Text
                onPress={() => confirmDelete(item)}
                style={styles.delete}
              >
                Supprimer
              </Text>
            </View>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 15,
  },
  totalCard: {
    backgroundColor: COLORS.secondary,
    borderRadius: 14,
    padding: 18,
    marginBottom: 15,
  },
  totalLabel: {
    color: COLORS.white,
    fontSize: 13,
  },
  totalValue: {
    color: COLORS.primary,
    fontSize: 24,
    fontWeight: 'bold',
    marginTop: 7,
  },
  search: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  card: {
    backgroundColor: COLORS.surface,
    padding: 15,
    borderRadius: 12,
    marginBottom: 11,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  client: {
    fontWeight: 'bold',
    fontSize: 16,
    color: COLORS.text,
    flex: 1,
  },
  amount: {
    fontWeight: 'bold',
    color: COLORS.success,
  },
  detail: {
    color: COLORS.textSecondary,
    marginTop: 6,
    fontSize: 13,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 20,
    marginTop: 14,
  },
  edit: {
    color: COLORS.info,
    fontWeight: 'bold',
  },
  delete: {
    color: COLORS.danger,
    fontWeight: 'bold',
  },
  empty: {
    textAlign: 'center',
    color: COLORS.textSecondary,
    padding: 30,
  },
});


import React, { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  Text,
  View,
  StyleSheet,
  Alert,
  RefreshControl,
} from 'react-native';

import { COLORS } from '../../constants/colors';
import { banqueService } from './banque.service';
import type { BanqueOperation } from '../../types';

interface Props {
  onEdit?: (item: BanqueOperation) => void;
  refreshKey?: number;
}

export default function BanqueList({
  onEdit,
  refreshKey = 0,
}: Props) {
  const [items, setItems] = useState<BanqueOperation[]>([]);
  const [balance, setBalance] = useState(0);
  const [summary, setSummary] = useState({
    totalCredit: 0,
    totalWithdrawal: 0,
    currentBalance: 0,
  });
  const [loading, setLoading] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);

      const [data, currentBalance, stats] = await Promise.all([
        banqueService.getAll(),
        banqueService.getCurrentBalance(),
        banqueService.getSummary(),
      ]);

      setItems(data);
      setBalance(currentBalance);
      setSummary(stats);
    } catch {
      Alert.alert('Erreur', 'Impossible de charger les opérations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData, refreshKey]);

  function confirmDelete(item: BanqueOperation) {
    Alert.alert(
      'Supprimer',
      'Voulez-vous supprimer cette opération bancaire ?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            try {
              await banqueService.delete(item.id);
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
      <View style={styles.balanceCard}>
        <Text style={styles.balanceLabel}>Solde actuel</Text>
        <Text style={styles.balanceValue}>
          {balance.toLocaleString('fr-FR')} Ar
        </Text>
      </View>

      <View style={styles.stats}>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Total crédit</Text>
          <Text style={styles.credit}>
            {summary.totalCredit.toLocaleString('fr-FR')} Ar
          </Text>
        </View>

        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Total retrait</Text>
          <Text style={styles.withdrawal}>
            {summary.totalWithdrawal.toLocaleString('fr-FR')} Ar
          </Text>
        </View>
      </View>

      <FlatList
        data={items}
        keyExtractor={(item) => String(item.id)}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={loadData} />
        }
        ListEmptyComponent={
          <Text style={styles.empty}>Aucune opération bancaire.</Text>
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.date}>{item.operation_date}</Text>

            <View style={styles.line}>
              <Text style={styles.label}>Solde initial</Text>
              <Text style={styles.value}>
                {item.initial_balance.toLocaleString('fr-FR')} Ar
              </Text>
            </View>

            <View style={styles.line}>
              <Text style={styles.label}>Crédit</Text>
              <Text style={styles.credit}>
                + {item.credit_amount.toLocaleString('fr-FR')} Ar
              </Text>
            </View>

            <View style={styles.line}>
              <Text style={styles.label}>Retrait</Text>
              <Text style={styles.withdrawal}>
                - {item.withdrawal_amount.toLocaleString('fr-FR')} Ar
              </Text>
            </View>

            <View style={styles.separator} />

            <View style={styles.line}>
              <Text style={styles.balanceLabel}>Reste</Text>
              <Text style={styles.balanceItem}>
                {item.remaining_balance.toLocaleString('fr-FR')} Ar
              </Text>
            </View>

            {!!item.observation && (
              <Text style={styles.observation}>
                {item.observation}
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
  balanceCard: {
    backgroundColor: COLORS.secondary,
    borderRadius: 14,
    padding: 20,
  },
  balanceLabel: {
    color: COLORS.white,
    fontWeight: '600',
  },
  balanceValue: {
    color: COLORS.primary,
    fontSize: 26,
    fontWeight: 'bold',
    marginTop: 8,
  },
  stats: {
    flexDirection: 'row',
    gap: 10,
    marginVertical: 13,
  },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  statLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
  },
  credit: {
    color: COLORS.success,
    fontWeight: 'bold',
    marginTop: 5,
  },
  withdrawal: {
    color: COLORS.danger,
    fontWeight: 'bold',
    marginTop: 5,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  date: {
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 12,
  },
  line: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 5,
  },
  label: {
    color: COLORS.textSecondary,
  },
  value: {
    color: COLORS.text,
  },
  separator: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 9,
  },
  balanceItem: {
    color: COLORS.secondary,
    fontWeight: 'bold',
  },
  observation: {
    color: COLORS.textSecondary,
    marginTop: 10,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 20,
    marginTop: 15,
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

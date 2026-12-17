
import React, { useState } from 'react';
import {
  ScrollView,
  Text,
  TextInput,
  StyleSheet,
  Alert,
} from 'react-native';

import { COLORS } from '../../constants/colors';
import { banqueService } from './banque.service';
import type {
  BanqueOperation,
  BanqueOperationInput,
} from '../../types';

interface Props {
  initialData?: BanqueOperation;
  isFirstOperation?: boolean;
  onSuccess: () => void;
  onCancel?: () => void;
}

export default function BanqueForm({
  initialData,
  isFirstOperation = false,
  onSuccess,
  onCancel,
}: Props) {
  const [date, setDate] = useState(
    initialData?.operation_date ??
      new Date().toISOString().slice(0, 10),
  );

  const [initialBalance, setInitialBalance] = useState(
    String(initialData?.initial_balance ?? 0),
  );

  const [credit, setCredit] = useState(
    String(initialData?.credit_amount ?? ''),
  );

  const [withdrawal, setWithdrawal] = useState(
    String(initialData?.withdrawal_amount ?? ''),
  );

  const [observation, setObservation] = useState(
    initialData?.observation ?? '',
  );

  const [saving, setSaving] = useState(false);

  async function handleSubmit() {
    const input: BanqueOperationInput = {
      operation_date: date,
      initial_balance: isFirstOperation
        ? Number(initialBalance.replace(',', '.'))
        : undefined,
      credit_amount: Number(credit.replace(',', '.') || 0),
      withdrawal_amount: Number(withdrawal.replace(',', '.') || 0),
      observation: observation.trim() || undefined,
    };

    try {
      setSaving(true);

      if (initialData) {
        await banqueService.update(initialData.id, input);
      } else {
        await banqueService.create(input);
      }

      Alert.alert('Succès', 'Opération bancaire enregistrée.');
      onSuccess();
    } catch (error) {
      Alert.alert(
        'Erreur',
        error instanceof Error ? error.message : 'Erreur inconnue.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>
        {initialData ? 'Modifier l’opération' : 'Nouvelle opération'}
      </Text>

      {isFirstOperation && !initialData && (
        <>
          <Text style={styles.label}>Solde de départ (Ar)</Text>
          <TextInput
            style={styles.input}
            value={initialBalance}
            onChangeText={setInitialBalance}
            keyboardType="decimal-pad"
          />
        </>
      )}

      <Text style={styles.label}>Date de l’opération *</Text>
      <TextInput
        style={styles.input}
        value={date}
        onChangeText={setDate}
        placeholder="AAAA-MM-JJ"
      />

      <Text style={styles.label}>Montant crédit (Ar)</Text>
      <TextInput
        style={styles.input}
        value={credit}
        onChangeText={setCredit}
        keyboardType="decimal-pad"
        placeholder="0"
      />

      <Text style={styles.label}>Montant retrait (Ar)</Text>
      <TextInput
        style={styles.input}
        value={withdrawal}
        onChangeText={setWithdrawal}
        keyboardType="decimal-pad"
        placeholder="0"
      />

      <Text style={styles.label}>Observation</Text>
      <TextInput
        style={[styles.input, styles.textArea]}
        value={observation}
        onChangeText={setObservation}
        multiline
        placeholder="Observation..."
      />

      <Text
        onPress={saving ? undefined : handleSubmit}
        style={styles.submit}
      >
        {saving ? 'Enregistrement...' : 'Enregistrer'}
      </Text>

      {onCancel && (
        <Text onPress={onCancel} style={styles.cancel}>
          Annuler
        </Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 18,
    paddingBottom: 40,
  },
  title: {
    fontSize: 21,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 20,
  },
  label: {
    fontWeight: '600',
    color: COLORS.text,
    marginTop: 14,
    marginBottom: 7,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    backgroundColor: COLORS.surface,
    padding: 13,
    color: COLORS.text,
  },
  textArea: {
    minHeight: 90,
    textAlignVertical: 'top',
  },
  submit: {
    backgroundColor: COLORS.primary,
    color: COLORS.secondary,
    textAlign: 'center',
    padding: 15,
    borderRadius: 10,
    fontWeight: 'bold',
    marginTop: 25,
    overflow: 'hidden',
  },
  cancel: {
    textAlign: 'center',
    marginTop: 15,
    color: COLORS.textSecondary,
  },
});


import React, { useState } from 'react';
import {
  ScrollView,
  Text,
  TextInput,
  View,
  StyleSheet,
  Alert,
} from 'react-native';

import { COLORS } from '../../constants/colors';
import { PAYMENT_METHODS } from '../../constants/app';
import { recouvrementService } from './recouvrement.service';
import type {
  Recouvrement,
  RecouvrementInput,
} from '../../types';

interface Props {
  initialData?: Recouvrement;
  onSuccess: () => void;
  onCancel?: () => void;
}

export default function RecouvrementForm({
  initialData,
  onSuccess,
  onCancel,
}: Props) {
  const [clientName, setClientName] = useState(
    initialData?.client_name ?? '',
  );

  const [documentNumber, setDocumentNumber] = useState(
    initialData?.document_number ?? '',
  );

  const [amount, setAmount] = useState(
    initialData ? String(initialData.amount) : '',
  );

  const [date, setDate] = useState(
    initialData?.operation_date ??
      new Date().toISOString().slice(0, 10),
  );

  const [method, setMethod] = useState<
    'especes' | 'cheque' | 'mvola'
  >(initialData?.payment_method ?? 'especes');

  const [chequeNumber, setChequeNumber] = useState(
    initialData?.cheque_number ?? '',
  );

  const [mvolaReference, setMvolaReference] = useState(
    initialData?.mvola_reference ?? '',
  );

  const [observation, setObservation] = useState(
    initialData?.observation ?? '',
  );

  const [saving, setSaving] = useState(false);

  async function handleSubmit() {
    const input: RecouvrementInput = {
      client_id: initialData?.client_id ?? null,
      client_name: clientName.trim(),
      document_number: documentNumber.trim() || undefined,
      amount: Number(amount.replace(',', '.')),
      operation_date: date,
      payment_method: method,
      cheque_number: chequeNumber.trim() || undefined,
      mvola_reference: mvolaReference.trim() || undefined,
      observation: observation.trim() || undefined,
    };

    try {
      setSaving(true);

      if (initialData) {
        await recouvrementService.update(initialData.id, input);
      } else {
        await recouvrementService.create(input);
      }

      Alert.alert('Succès', 'Enregistrement effectué.');
      onSuccess();
    } catch (error) {
      Alert.alert(
        'Erreur',
        error instanceof Error ? error.message : 'Une erreur est survenue.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>
        {initialData ? 'Modifier le recouvrement' : 'Nouveau recouvrement'}
      </Text>

      <Text style={styles.label}>Nom du client *</Text>
      <TextInput
        style={styles.input}
        value={clientName}
        onChangeText={setClientName}
        placeholder="Nom du client"
      />

      <Text style={styles.label}>Numéro du document</Text>
      <TextInput
        style={styles.input}
        value={documentNumber}
        onChangeText={setDocumentNumber}
        placeholder="Référence du document"
      />

      <Text style={styles.label}>Montant (Ar) *</Text>
      <TextInput
        style={styles.input}
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
        placeholder="Ex : 150000"
      />

      <Text style={styles.label}>Date *</Text>
      <TextInput
        style={styles.input}
        value={date}
        onChangeText={setDate}
        placeholder="AAAA-MM-JJ"
      />

      <Text style={styles.label}>Mode de paiement *</Text>

      <View style={styles.methods}>
        {PAYMENT_METHODS.map((item) => (
          <Text
            key={item.value}
            onPress={() => setMethod(item.value)}
            style={[
              styles.method,
              method === item.value && styles.methodActive,
            ]}
          >
            {item.label}
          </Text>
        ))}
      </View>

      {method === 'cheque' && (
        <>
          <Text style={styles.label}>Numéro du chèque *</Text>
          <TextInput
            style={styles.input}
            value={chequeNumber}
            onChangeText={setChequeNumber}
            placeholder="Numéro du chèque"
          />
        </>
      )}

      {method === 'mvola' && (
        <>
          <Text style={styles.label}>Référence Mvola *</Text>
          <TextInput
            style={styles.input}
            value={mvolaReference}
            onChangeText={setMvolaReference}
            placeholder="Référence de transaction"
          />
        </>
      )}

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
        style={[styles.submit, saving && styles.disabled]}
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
    marginBottom: 22,
  },
  label: {
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 7,
    marginTop: 13,
  },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 13,
    color: COLORS.text,
  },
  textArea: {
    minHeight: 90,
    textAlignVertical: 'top',
  },
  methods: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  method: {
    padding: 11,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 9,
    overflow: 'hidden',
    color: COLORS.text,
  },
  methodActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primaryDark,
    fontWeight: 'bold',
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
  disabled: {
    opacity: 0.5,
  },
  cancel: {
    textAlign: 'center',
    color: COLORS.textSecondary,
    marginTop: 15,
  },
});

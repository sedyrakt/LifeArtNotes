
import React, { useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import { AppButton } from '../../components/AppButton';
import { feedbackService } from './feedback.service';
import type {
  ClientFeedback,
  ClientFeedbackInput,
  FeedbackStatus,
} from '../../types';

type Props = {
  feedbackItem?: ClientFeedback | null;
  onSaved: () => void;
  onCancel?: () => void;
};

const statusOptions: { label: string; value: FeedbackStatus }[] = [
  { label: 'En attente', value: 'pending' },
  { label: 'En cours', value: 'in_progress' },
  { label: 'Terminé', value: 'completed' },
];

export default function FeedbackForm({
  feedbackItem,
  onSaved,
  onCancel,
}: Props) {
  const [clientName, setClientName] = useState('');
  const [productName, setProductName] = useState('');
  const [feedback, setFeedback] = useState('');
  const [problem, setProblem] = useState('');
  const [suggestion, setSuggestion] = useState('');
  const [action, setAction] = useState('');
  const [observation, setObservation] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [status, setStatus] = useState<FeedbackStatus>('pending');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!feedbackItem) return;

    setClientName(feedbackItem.client_name ?? '');
    setProductName(feedbackItem.product_name ?? '');
    setFeedback(feedbackItem.feedback ?? '');
    setProblem(feedbackItem.identified_problem ?? '');
    setSuggestion(feedbackItem.improvement_suggestion ?? '');
    setAction(feedbackItem.action_to_take ?? '');
    setObservation(feedbackItem.observation ?? '');
    setDate(feedbackItem.feedback_date ?? new Date().toISOString().slice(0, 10));
    setStatus(feedbackItem.status ?? 'pending');
  }, [feedbackItem]);

  async function save() {
    const input: ClientFeedbackInput = {
      client_id: feedbackItem?.client_id ?? null,
      feedback_date: date,
      client_name: clientName,
      product_name: productName,
      feedback,
      identified_problem: problem,
      improvement_suggestion: suggestion,
      action_to_take: action,
      status,
      observation,
    };

    try {
      setSaving(true);

      if (feedbackItem) {
        await feedbackService.update(feedbackItem.id, input);
      } else {
        await feedbackService.create(input);
      }

      Alert.alert('Succès', 'Feedback enregistré.');
      onSaved();
    } catch (error) {
      Alert.alert('Erreur', error instanceof Error ? error.message : 'Erreur.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>
        {feedbackItem ? 'Modifier le feedback' : 'Nouveau feedback / prospection'}
      </Text>

      <Field label="Nom du client *" value={clientName} onChangeText={setClientName} />
      <Field label="Produit concerné" value={productName} onChangeText={setProductName} />
      <Field label="Date (AAAA-MM-JJ)" value={date} onChangeText={setDate} />

      <Field label="Retour du client" value={feedback} onChangeText={setFeedback} multiline />
      <Field label="Problème identifié" value={problem} onChangeText={setProblem} multiline />
      <Field label="Suggestion d'amélioration" value={suggestion} onChangeText={setSuggestion} multiline />
      <Field label="Action à entreprendre" value={action} onChangeText={setAction} multiline />
      <Field label="Observation" value={observation} onChangeText={setObservation} multiline />

      <Text style={styles.label}>Statut</Text>
      <View style={styles.statusRow}>
        {statusOptions.map((item) => (
          <TouchableOpacity
            key={item.value}
            style={[styles.status, status === item.value && styles.statusSelected]}
            onPress={() => setStatus(item.value)}
          >
            <Text style={status === item.value ? styles.statusSelectedText : styles.statusText}>
              {item.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <AppButton title={saving ? 'Enregistrement...' : 'Enregistrer'} onPress={save} disabled={saving} />
      {onCancel && <AppButton title="Annuler" onPress={onCancel} />}
    </ScrollView>
  );
}

function Field(props: any) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{props.label}</Text>
      <TextInput
        {...props}
        style={[styles.input, props.multiline && styles.multiline]}
        placeholder={props.label}
        multiline={props.multiline}
        textAlignVertical={props.multiline ? 'top' : 'center'}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12 },
  title: { fontSize: 21, fontWeight: '700', color: '#222', marginBottom: 8 },
  field: { gap: 6 },
  label: { fontWeight: '600', color: '#333' },
  input: {
    minHeight: 46, borderWidth: 1, borderColor: '#DDD',
    borderRadius: 10, paddingHorizontal: 12, color: '#222',
    backgroundColor: '#FFF',
  },
  multiline: { minHeight: 85, paddingTop: 12 },
  statusRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  status: { padding: 10, borderRadius: 9, backgroundColor: '#EEE' },
  statusSelected: { backgroundColor: '#F4C542' },
  statusText: { color: '#333' },
  statusSelectedText: { color: '#222', fontWeight: '700' },
});

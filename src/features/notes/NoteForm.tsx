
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
import { notesService } from './notes.service';
import type { Note, NoteCategory, NoteInput } from '../../types';

type Props = {
  note?: Note | null;
  onSaved: () => void;
  onCancel?: () => void;
};

const choices: { label: string; value: NoteCategory }[] = [
  { label: 'Général', value: 'general' },
  { label: 'Dépense', value: 'expense' },
  { label: 'Achat', value: 'purchase' },
  { label: 'Rappel', value: 'reminder' },
  { label: 'Autre', value: 'other' },
];

export default function NoteForm({ note, onSaved, onCancel }: Props) {
  const [title, setTitle] = useState('');
  const [noteDate, setNoteDate] = useState(new Date().toISOString().slice(0, 10));
  const [category, setCategory] = useState<NoteCategory>('general');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [observation, setObservation] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!note) return;
    setTitle(note.title ?? '');
    setNoteDate(note.note_date ?? new Date().toISOString().slice(0, 10));
    setCategory(note.category);
    setDescription(note.description ?? '');
    setAmount(note.amount == null ? '' : String(note.amount));
    setObservation(note.observation ?? '');
  }, [note]);

  async function save() {
    const parsedAmount = amount.trim() ? Number(amount.replace(',', '.')) : null;

    if (amount.trim() && (!Number.isFinite(parsedAmount))) {
      Alert.alert('Erreur', 'Montant invalide.');
      return;
    }

    const input: NoteInput = {
      title,
      note_date: noteDate,
      category,
      description,
      amount: parsedAmount,
      observation,
    };

    try {
      setSaving(true);
      if (note) await notesService.update(note.id, input);
      else await notesService.create(input);

      Alert.alert('Succès', 'Note enregistrée.');
      onSaved();
    } catch (error) {
      Alert.alert('Erreur', error instanceof Error ? error.message : 'Erreur.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>{note ? 'Modifier la note' : 'Nouvelle note'}</Text>

      <Text style={styles.label}>Titre *</Text>
      <TextInput style={styles.input} value={title} onChangeText={setTitle} />

      <Text style={styles.label}>Date (AAAA-MM-JJ)</Text>
      <TextInput style={styles.input} value={noteDate} onChangeText={setNoteDate} />

      <Text style={styles.label}>Catégorie</Text>
      <View style={styles.choices}>
        {choices.map((item) => (
          <TouchableOpacity
            key={item.value}
            onPress={() => setCategory(item.value)}
            style={[styles.choice, category === item.value && styles.selected]}
          >
            <Text style={category === item.value ? styles.selectedText : styles.choiceText}>
              {item.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.label}>Description</Text>
      <TextInput
        style={[styles.input, styles.multiline]}
        value={description}
        onChangeText={setDescription}
        multiline
      />

      <Text style={styles.label}>Montant (Ar)</Text>
      <TextInput
        style={styles.input}
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
        placeholder="0"
      />

      <Text style={styles.label}>Observation</Text>
      <TextInput
        style={[styles.input, styles.multiline]}
        value={observation}
        onChangeText={setObservation}
        multiline
      />

      <AppButton title={saving ? 'Enregistrement...' : 'Enregistrer'} onPress={save} disabled={saving} />
      {onCancel && <AppButton title="Annuler" onPress={onCancel} />}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 10 },
  title: { fontSize: 22, fontWeight: '700', color: '#222', marginBottom: 8 },
  label: { fontWeight: '600', color: '#333', marginTop: 4 },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: '#DDD',
    borderRadius: 10,
    paddingHorizontal: 12,
    color: '#222',
    backgroundColor: '#FFF',
  },
  multiline: { minHeight: 90, paddingTop: 12, textAlignVertical: 'top' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { padding: 10, borderRadius: 9, backgroundColor: '#EEE' },
  selected: { backgroundColor: '#F4C542' },
  choiceText: { color: '#333' },
  selectedText: { color: '#222', fontWeight: '700' },
});

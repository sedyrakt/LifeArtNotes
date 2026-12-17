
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
import { recettesService } from './recettes.service';
import type { Ingredient, Recette, RecetteInput } from '../../types';

type Props = {
  recette?: Recette | null;
  onSaved: () => void;
  onCancel?: () => void;
};

export default function RecetteForm({ recette, onSaved, onCancel }: Props) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [preparation, setPreparation] = useState('');
  const [observation, setObservation] = useState('');
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [ingredientName, setIngredientName] = useState('');
  const [ingredientQuantity, setIngredientQuantity] = useState('');
  const [ingredientUnit, setIngredientUnit] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!recette) return;

    setName(recette.name ?? '');
    setCategory(recette.category ?? '');
    setDescription(recette.description ?? '');
    setPreparation(recette.preparation ?? '');
    setObservation(recette.observation ?? '');
    setIngredients(Array.isArray(recette.ingredients) ? recette.ingredients : []);
  }, [recette]);

  function addIngredient() {
    if (!ingredientName.trim()) {
      Alert.alert('Information', 'Ampidiro aloha ny anaran’ny ingrédient.');
      return;
    }

    setIngredients((current) => [
      ...current,
      {
        name: ingredientName.trim(),
        quantity: ingredientQuantity.trim(),
        unit: ingredientUnit.trim(),
      } as Ingredient,
    ]);

    setIngredientName('');
    setIngredientQuantity('');
    setIngredientUnit('');
  }

  function removeIngredient(index: number) {
    setIngredients((current) => current.filter((_, i) => i !== index));
  }

  async function save() {
    const input: RecetteInput = {
      name,
      category,
      description,
      preparation,
      observation,
      ingredients,
      is_active: recette?.is_active ?? true,
    };

    try {
      setSaving(true);

      if (recette) await recettesService.update(recette.id, input);
      else await recettesService.create(input);

      Alert.alert('Succès', 'Recette enregistrée.');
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
        {recette ? 'Modifier la recette' : 'Nouvelle recette'}
      </Text>

      <Text style={styles.label}>Nom de la recette *</Text>
      <TextInput style={styles.input} value={name} onChangeText={setName} />

      <Text style={styles.label}>Catégorie</Text>
      <TextInput style={styles.input} value={category} onChangeText={setCategory} />

      <Text style={styles.label}>Description</Text>
      <TextInput
        style={[styles.input, styles.multiline]}
        value={description}
        onChangeText={setDescription}
        multiline
      />

      <Text style={styles.section}>Ingrédients</Text>

      {ingredients.map((item, index) => (
        <View key={`${item.name}-${index}`} style={styles.ingredient}>
          <View style={{ flex: 1 }}>
            <Text style={styles.ingredientName}>{item.name}</Text>
            <Text style={styles.muted}>
              {item.quantity ?? ''} {item.unit ?? ''}
            </Text>
          </View>
          <TouchableOpacity onPress={() => removeIngredient(index)}>
            <Text style={styles.remove}>Retirer</Text>
          </TouchableOpacity>
        </View>
      ))}

      <TextInput
        style={styles.input}
        placeholder="Nom de l’ingrédient"
        value={ingredientName}
        onChangeText={setIngredientName}
      />
      <View style={styles.row}>
        <TextInput
          style={[styles.input, { flex: 1 }]}
          placeholder="Quantité"
          value={ingredientQuantity}
          onChangeText={setIngredientQuantity}
        />
        <TextInput
          style={[styles.input, { flex: 1 }]}
          placeholder="Unité (g, kg, L...)"
          value={ingredientUnit}
          onChangeText={setIngredientUnit}
        />
      </View>

      <AppButton title="+ Ajouter ingrédient" onPress={addIngredient} />

      <Text style={styles.label}>Préparation</Text>
      <TextInput
        style={[styles.input, styles.multiline]}
        value={preparation}
        onChangeText={setPreparation}
        multiline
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
  section: { fontSize: 18, fontWeight: '700', color: '#222', marginTop: 8 },
  label: { fontWeight: '600', color: '#333' },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: '#DDD',
    borderRadius: 10,
    paddingHorizontal: 12,
    backgroundColor: '#FFF',
    color: '#222',
  },
  multiline: { minHeight: 90, paddingTop: 12, textAlignVertical: 'top' },
  ingredient: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#F7F7F7',
    borderRadius: 10,
  },
  ingredientName: { fontWeight: '700', color: '#222' },
  muted: { color: '#777', marginTop: 3 },
  remove: { color: '#C62828', fontWeight: '700' },
  row: { flexDirection: 'row', gap: 8 },
});

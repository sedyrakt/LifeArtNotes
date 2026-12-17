import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  Pressable,
  TextInput,
  Modal,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import { Stack, useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../contexts/ThemeContext';

import {
  getRecettes,
  createRecette,
  updateRecette,
  deleteRecette,
  parseIngredients,
  RecetteRecord,
  RecetteInput,
  IngredientInput,
} from '../services';

const EMPTY_INGREDIENT: IngredientInput = { name: '', quantity: '', unit: '' };
const EMPTY_FORM: RecetteInput = {
  name: '',
  category: '',
  description: '',
  ingredients: [{ ...EMPTY_INGREDIENT }],
  preparation: '',
  observation: '',
};

const MONTHS = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
];
const WEEK_DAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

type RecipeDateRecord = RecetteRecord & {
  created_at?: string | null;
  createdAt?: string | null;
  date_creation?: string | null;
  dateCreated?: string | null;
};

function getCreationDate(item: RecetteRecord): Date | null {
  const record = item as RecipeDateRecord;
  const raw = record.created_at ?? record.createdAt ??
    record.date_creation ?? record.dateCreated;
  if (!raw) return null;

  // Lecture en heure locale pour éviter les décalages de date liés à SQLite.
  const value = String(raw).trim();
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return Number.isNaN(date.getTime()) ? null : date;
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? null
    : new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
}

function formatCreationDate(item: RecetteRecord): string | null {
  const date = getCreationDate(item);
  if (!date) return null;
  return date.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function dateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function sameDate(a: Date, b: Date): boolean {
  return dateKey(a) === dateKey(b);
}

function monthTitle(date: Date): string {
  return `${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

function buildCalendarDays(month: Date): Array<Date | null> {
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const firstWeekday = (new Date(year, monthIndex, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells: Array<Date | null> = Array(firstWeekday).fill(null);
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push(new Date(year, monthIndex, day));
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export default function RecettesScreen() {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const [items, setItems] = useState<RecetteRecord[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [calendarVisible, setCalendarVisible] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(new Date());

  const [modalVisible, setModalVisible] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState<RecetteRecord | null>(null);
  const [form, setForm] = useState<RecetteInput>({
    ...EMPTY_FORM,
    ingredients: [{ ...EMPTY_INGREDIENT }],
  });

  const handleGoBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/dashboard');
  };

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const result = await getRecettes(search);
      setItems(result);
    } catch (error) {
      console.error('Erreur chargement recettes:', error);
      Alert.alert('Erreur', 'Impossible de charger les recettes.');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useFocusEffect(useCallback(() => { loadData(); }, [loadData]));

  const filteredItems = useMemo(() => {
    if (!selectedDate) return items;
    return items.filter((item) => {
      const created = getCreationDate(item);
      return created !== null && sameDate(created, selectedDate);
    });
  }, [items, selectedDate]);

  const openCalendar = () => {
    setCalendarMonth(selectedDate ? new Date(selectedDate) : new Date());
    setCalendarVisible(true);
  };

  const chooseDate = (date: Date) => {
    setSelectedDate(new Date(date.getFullYear(), date.getMonth(), date.getDate()));
    setCalendarVisible(false);
  };

  const chooseToday = () => {
    const today = new Date();
    setSelectedDate(new Date(today.getFullYear(), today.getMonth(), today.getDate()));
    setCalendarVisible(false);
  };

  const resetDateFilter = () => {
    setSelectedDate(null);
    setCalendarVisible(false);
  };

  const changeMonth = (amount: number) => {
    setCalendarMonth((previous) =>
      new Date(previous.getFullYear(), previous.getMonth() + amount, 1),
    );
  };

  const updateField = (
    field: keyof RecetteInput,
    value: string | IngredientInput[],
  ) => {
    setForm((previous) => ({ ...previous, [field]: value }));
  };

  const updateIngredient = (
    index: number,
    field: keyof IngredientInput,
    value: string,
  ) => {
    setForm((previous) => ({
      ...previous,
      ingredients: previous.ingredients.map((ingredient, i) =>
        i === index ? { ...ingredient, [field]: value } : ingredient,
      ),
    }));
  };

  const addIngredient = () => {
    setForm((previous) => ({
      ...previous,
      ingredients: [...previous.ingredients, { ...EMPTY_INGREDIENT }],
    }));
  };

  const removeIngredient = (index: number) => {
    setForm((previous) => ({
      ...previous,
      ingredients: previous.ingredients.filter((_, i) => i !== index),
    }));
  };

  const openAddModal = () => {
    setEditingRecipe(null);
    setForm({ ...EMPTY_FORM, ingredients: [{ ...EMPTY_INGREDIENT }] });
    setModalVisible(true);
  };

  const openEditModal = (item: RecetteRecord) => {
    const ingredients = parseIngredients(item.ingredients);
    setEditingRecipe(item);
    setForm({
      name: item.name ?? '',
      category: item.category ?? '',
      description: item.description ?? '',
      ingredients: ingredients.length > 0
        ? ingredients.map((ingredient) => ({
            name: ingredient.name ?? '',
            quantity: ingredient.quantity ?? '',
            unit: ingredient.unit ?? '',
          }))
        : [{ ...EMPTY_INGREDIENT }],
      preparation: item.preparation ?? '',
      observation: item.observation ?? '',
    });
    setModalVisible(true);
  };

  const resetForm = () => {
    setEditingRecipe(null);
    setForm({ ...EMPTY_FORM, ingredients: [{ ...EMPTY_INGREDIENT }] });
  };

  const closeModal = () => {
    if (saving) return;
    setModalVisible(false);
    resetForm();
  };

  const handleSave = async () => {
    if (!form.name?.trim()) {
      Alert.alert('Champ obligatoire', 'Veuillez saisir le nom de la recette.');
      return;
    }

    const validIngredients = form.ingredients.filter(
      (ingredient) =>
        ingredient.name.trim() || ingredient.quantity.trim() || ingredient.unit.trim(),
    );
    const incompleteIngredient = validIngredients.some(
      (ingredient) =>
        !ingredient.name.trim() || !ingredient.quantity.trim() || !ingredient.unit.trim(),
    );

    if (incompleteIngredient) {
      Alert.alert(
        'Ingrédient incomplet',
        'Veuillez compléter le nom, la quantité et l’unité de chaque ingrédient, ou supprimer la ligne vide.',
      );
      return;
    }

    try {
      setSaving(true);
      const input: RecetteInput = {
        name: form.name.trim(),
        category: form.category?.trim() ?? '',
        description: form.description?.trim() ?? '',
        ingredients: validIngredients,
        preparation: form.preparation?.trim() ?? '',
        observation: form.observation?.trim() ?? '',
      };

      if (editingRecipe) await updateRecette(editingRecipe.id, input);
      else await createRecette(input);

      setModalVisible(false);
      resetForm();
      await loadData();
      Alert.alert(
        'Succès',
        editingRecipe ? 'La recette a été modifiée.' : 'La recette a été enregistrée.',
      );
    } catch (error) {
      console.error('Erreur enregistrement recette:', error);
      Alert.alert(
        'Erreur',
        error instanceof Error ? error.message : 'Impossible d’enregistrer la recette.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (item: RecetteRecord) => {
    Alert.alert('Supprimer la recette', `Voulez-vous vraiment supprimer "${item.name}" ?`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteRecette(item.id);
            await loadData();
            Alert.alert('Succès', 'La recette a été supprimée.');
          } catch (error) {
            console.error('Erreur suppression:', error);
            Alert.alert('Erreur', 'Impossible de supprimer cette recette.');
          }
        },
      },
    ]);
  };

  const renderInput = (
    label: string,
    field: 'name' | 'category' | 'description' | 'preparation' | 'observation',
    placeholder: string,
    multiline = false,
  ) => (
    <View style={styles.inputGroup}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={form[field] ?? ''}
        onChangeText={(value) => updateField(field, value)}
        placeholder={placeholder}
        placeholderTextColor={colors.textSecondary}
        style={[styles.input, multiline && styles.multilineInput]}
        multiline={multiline}
        numberOfLines={multiline ? 4 : 1}
        textAlignVertical={multiline ? 'top' : 'center'}
      />
    </View>
  );

  const renderRecipe = ({ item }: { item: RecetteRecord }) => {
    const ingredients = parseIngredients(item.ingredients);
    const createdDate = formatCreationDate(item);

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.recipeInfo}>
            <Text style={styles.recipeName} numberOfLines={2}>{item.name}</Text>
            {!!item.category && (
              <View style={styles.categoryBadge}>
                <Text style={styles.category} numberOfLines={1}>{item.category}</Text>
              </View>
            )}
            {!!createdDate && (
              <View style={styles.creationDateRow}>
                <Ionicons name="calendar-outline" size={13} color={colors.textSecondary} />
                <Text style={styles.creationDateText}>Créée le {createdDate}</Text>
              </View>
            )}
          </View>

          <View style={styles.actions}>
            <Pressable
              onPress={() => openEditModal(item)}
              style={({ pressed }) => [styles.iconAction, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Modifier la recette"
              hitSlop={5}
            >
              <Ionicons name="create-outline" size={21} color={styles.actionIconColor.color} />
            </Pressable>
            <Pressable
              onPress={() => handleDelete(item)}
              style={({ pressed }) => [styles.iconDelete, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Supprimer la recette"
              hitSlop={5}
            >
              <Ionicons name="trash-outline" size={20} color={colors.danger} />
            </Pressable>
          </View>
        </View>

        {!!item.description && (
          <Text style={styles.description} numberOfLines={3}>{item.description}</Text>
        )}

        <View style={styles.ingredientsHeader}>
          <Text style={styles.sectionTitle}>INGRÉDIENTS</Text>
          <View style={styles.ingredientCount}>
            <Text style={styles.ingredientCountText}>{ingredients.length}</Text>
          </View>
        </View>

        {ingredients.length > 0 ? (
          <View style={styles.ingredientsList}>
            {ingredients.map((ingredient, index) => (
              <View
                key={`${item.id}-${index}`}
                style={[
                  styles.ingredientRow,
                  index !== ingredients.length - 1 && styles.ingredientDivider,
                ]}
              >
                <View style={styles.ingredientNameContainer}>
                  <View style={styles.ingredientDot} />
                  <Text style={styles.ingredientName} numberOfLines={1}>
                    {ingredient.name}
                  </Text>
                </View>
                <View style={styles.ingredientMeasureContainer}>
                  <View style={styles.ingredientMeasure}>
                    <Text style={styles.ingredientMeasureLabel}>Quantité</Text>
                    <Text style={styles.ingredientMeasureValue}>
                      {ingredient.quantity || '—'}
                    </Text>
                  </View>
                  <View style={styles.ingredientMeasure}>
                    <Text style={styles.ingredientMeasureLabel}>Unité</Text>
                    <Text style={styles.ingredientMeasureValue}>
                      {ingredient.unit || '—'}
                    </Text>
                  </View>
                </View>
              </View>
            ))}
          </View>
        ) : (
          <Text style={styles.emptyIngredient}>Aucun ingrédient renseigné.</Text>
        )}

        {!!item.preparation && (
          <View style={styles.extraSection}>
            <Text style={styles.extraTitle}>Préparation</Text>
            <Text style={styles.extraText}>{item.preparation}</Text>
          </View>
        )}
        {!!item.observation && (
          <View style={styles.observationBox}>
            <Text style={styles.extraTitle}>Observation</Text>
            <Text style={styles.extraText}>{item.observation}</Text>
          </View>
        )}
      </View>
    );
  };

  const calendarDays = useMemo(
    () => buildCalendarDays(calendarMonth),
    [calendarMonth],
  );
  const today = new Date();

  return (
    <View style={[
      styles.container,
      { paddingTop: insets.top + 12, paddingBottom: insets.bottom },
    ]}>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        translucent={false}
      />

      {/* HEADER */}
      <View style={styles.header}>
        <Pressable
          onPress={handleGoBack}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Retour"
          hitSlop={8}
        >
          <Ionicons name="arrow-back" size={25} color={colors.text} />
        </Pressable>

        <View style={styles.headerText}>
          <Text style={styles.eyebrow}>GESTION DE PRODUCTION</Text>
          <Text style={styles.title}>Recettes</Text>
          <Text style={styles.subtitle}>Vos fiches de préparation</Text>
        </View>

        <Pressable
          onPress={openAddModal}
          style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}
          accessibilityRole="button"
        >
          <Ionicons name="add-circle" size={21} color="#252525" />
          <Text style={styles.addButtonText}>Ajouter</Text>
        </Pressable>
      </View>

      {/* RECHERCHE + CALENDRIER */}
      <View style={styles.searchRow}>
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={22} color={colors.textSecondary} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Rechercher une recette..."
            placeholderTextColor={colors.textSecondary}
            style={styles.search}
            returnKeyType="search"
          />
          {!!search && (
            <Pressable
              onPress={() => setSearch('')}
              style={styles.clearSearch}
              hitSlop={8}
              accessibilityLabel="Effacer la recherche"
            >
              <Ionicons name="close-circle" size={22} color={colors.textSecondary} />
            </Pressable>
          )}
        </View>

        <Pressable
          onPress={openCalendar}
          style={({ pressed }) => [
            styles.calendarButton,
            selectedDate && styles.calendarButtonActive,
            pressed && styles.pressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Filtrer par date"
        >
          <Ionicons
            name="calendar-outline"
            size={23}
            color={selectedDate ? '#252525' : colors.primary}
          />
          {selectedDate && <View style={styles.calendarActiveDot} />}
        </Pressable>
      </View>

      {selectedDate && (
        <View style={styles.activeFilterRow}>
          <View style={styles.activeFilterBadge}>
            <Ionicons name="calendar" size={14} color={colors.primary} />
            <Text style={styles.activeFilterText}>
              {selectedDate.toLocaleDateString('fr-FR', {
                day: '2-digit', month: 'long', year: 'numeric',
              })}
            </Text>
            <Pressable
              onPress={resetDateFilter}
              hitSlop={8}
              style={styles.clearDateButton}
              accessibilityLabel="Effacer le filtre de date"
            >
              <Ionicons name="close-circle" size={17} color={colors.textSecondary} />
            </Pressable>
          </View>
        </View>
      )}

      {/* LISTE HEADING */}
      <View style={styles.listHeading}>
        <View>
          <Text style={styles.listHeadingTitle}>
            {selectedDate ? 'Recettes de cette date' : 'Toutes les recettes'}
          </Text>
          <Text style={styles.listHeadingSubtitle}>
            {selectedDate ? 'Résultats du filtre sélectionné' : 'Votre catalogue de préparation'}
          </Text>
        </View>
        <View style={styles.totalBadge}>
          <Text style={styles.totalText}>{filteredItems.length}</Text>
        </View>
      </View>

      {/* LISTE */}
      <FlatList
        data={filteredItems}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderRecipe}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={loadData}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} />
          ) : (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIcon}>
                <Ionicons
                  name={selectedDate ? 'calendar-outline' : 'restaurant'}
                  size={40}
                  color={colors.primary}
                />
              </View>
              <Text style={styles.emptyTitle}>
                {selectedDate ? 'Aucune recette à cette date' : 'Aucune recette'}
              </Text>
              <Text style={styles.emptyHint}>
                {selectedDate
                  ? 'Aucune recette ne correspond à la date sélectionnée. Essayez une autre date ou réinitialisez le filtre.'
                  : 'Ajoutez votre première fiche de préparation pour commencer votre catalogue.'}
              </Text>
              {selectedDate ? (
                <Pressable
                  onPress={resetDateFilter}
                  style={({ pressed }) => [styles.emptyAddButton, pressed && styles.pressed]}
                >
                  <Ionicons name="refresh" size={20} color="#252525" />
                  <Text style={styles.emptyAddText}>Réinitialiser le filtre</Text>
                </Pressable>
              ) : (
                <Pressable
                  onPress={openAddModal}
                  style={({ pressed }) => [styles.emptyAddButton, pressed && styles.pressed]}
                >
                  <Ionicons name="add-circle" size={22} color="#252525" />
                  <Text style={styles.emptyAddText}>Ajouter une recette</Text>
                </Pressable>
              )}
            </View>
          )
        }
      />

      {/* MODAL CALENDRIER */}
      <Modal
        visible={calendarVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setCalendarVisible(false)}
        statusBarTranslucent
      >
        <Pressable style={styles.calendarOverlay} onPress={() => setCalendarVisible(false)}>
          <Pressable style={styles.calendarModal} onPress={() => {}}>
            <View style={styles.calendarModalHeader}>
              <View style={styles.calendarHeaderIcon}>
                <Ionicons name="calendar" size={21} color={colors.primary} />
              </View>
              <View style={styles.calendarHeaderText}>
                <Text style={styles.calendarModalTitle}>Choisir une date</Text>
                <Text style={styles.calendarModalSubtitle}>
                  Le filtre s’applique automatiquement
                </Text>
              </View>
              <Pressable
                onPress={() => setCalendarVisible(false)}
                style={styles.calendarCloseButton}
                hitSlop={8}
              >
                <Ionicons name="close" size={22} color={colors.text} />
              </Pressable>
            </View>

            <View style={styles.monthNavigation}>
              <Pressable onPress={() => changeMonth(-1)} style={styles.monthArrow} hitSlop={8}>
                <Ionicons name="chevron-back" size={22} color={colors.text} />
              </Pressable>
              <Text style={styles.monthTitle}>{monthTitle(calendarMonth)}</Text>
              <Pressable onPress={() => changeMonth(1)} style={styles.monthArrow} hitSlop={8}>
                <Ionicons name="chevron-forward" size={22} color={colors.text} />
              </Pressable>
            </View>

            <View style={styles.weekHeader}>
              {WEEK_DAYS.map((day) => (
                <Text key={day} style={styles.weekDay}>{day}</Text>
              ))}
            </View>

            <View style={styles.calendarGrid}>
              {calendarDays.map((day, index) => {
                if (!day) return <View key={`empty-${index}`} style={styles.calendarDayCell} />;
                const isSelected = !!selectedDate && sameDate(day, selectedDate);
                const isToday = sameDate(day, today);
                return (
                  <Pressable
                    key={dateKey(day)}
                    onPress={() => chooseDate(day)}
                    style={[
                      styles.calendarDayCell,
                      isSelected && styles.calendarDaySelected,
                      !isSelected && isToday && styles.calendarDayToday,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={day.toLocaleDateString('fr-FR')}
                  >
                    <Text style={[
                      styles.calendarDayText,
                      isSelected && styles.calendarDaySelectedText,
                      !isSelected && isToday && styles.calendarDayTodayText,
                    ]}>
                      {day.getDate()}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.calendarFooter}>
              <Pressable onPress={resetDateFilter} style={styles.calendarResetButton}>
                <Ionicons name="refresh-outline" size={17} color={colors.textSecondary} />
                <Text style={styles.calendarResetText}>Réinitialiser</Text>
              </Pressable>
              <Pressable onPress={chooseToday} style={styles.calendarTodayButton}>
                <Ionicons name="today-outline" size={17} color="#252525" />
                <Text style={styles.calendarTodayText}>Aujourd’hui</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* MODAL FORMULAIRE */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={closeModal}
        statusBarTranslucent
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={[
            styles.modalContent,
            { paddingBottom: Math.max(insets.bottom, 12) },
          ]}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <View style={styles.modalHeadingText}>
                <Text style={styles.modalTitle}>
                  {editingRecipe ? 'Modifier la recette' : 'Nouvelle recette'}
                </Text>
                <Text style={styles.modalSubtitle}>Informations et ingrédients</Text>
              </View>
              <Pressable
                onPress={closeModal}
                disabled={saving}
                style={styles.closeButton}
                accessibilityRole="button"
                accessibilityLabel="Fermer"
              >
                <Ionicons name="close" size={25} color={colors.text} />
              </Pressable>
            </View>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.formContent}
            >
              {renderInput('Nom de la recette', 'name', 'Nom de la recette')}
              {renderInput('Catégorie', 'category', 'Categorie')}
              {renderInput('Description', 'description', 'Description de la recette...', true)}

              <View style={styles.ingredientHeader}>
                <View>
                  <Text style={styles.ingredientTitle}>Ingrédients</Text>
                  <Text style={styles.ingredientSubtitle}>Nom, quantité et unité</Text>
                </View>
                <Pressable onPress={addIngredient} style={styles.addIngredientButton}>
                  <Ionicons name="add-circle" size={20} color="#252525" />
                  <Text style={styles.addIngredientText}>Ajouter</Text>
                </Pressable>
              </View>

              {form.ingredients.map((ingredient, index) => (
                <View key={index} style={styles.ingredientFormCard}>
                  <View style={styles.ingredientFormHeader}>
                    <View style={styles.ingredientNumber}>
                      <Text style={styles.ingredientNumberText}>{index + 1}</Text>
                    </View>
                    <Text style={styles.ingredientFormTitle}>Ingrédient {index + 1}</Text>
                    <View style={{ flex: 1 }} />
                    {form.ingredients.length > 1 && (
                      <Pressable
                        onPress={() => removeIngredient(index)}
                        style={styles.removeIngredientButton}
                      >
                        <Ionicons name="trash-outline" size={18} color={colors.danger} />
                        <Text style={styles.removeIngredientText}>Supprimer</Text>
                      </Pressable>
                    )}
                  </View>
                  <TextInput
                    value={ingredient.name}
                    onChangeText={(value) => updateIngredient(index, 'name', value)}
                    placeholder="Nom de l'ingrédient"
                    placeholderTextColor={colors.textSecondary}
                    style={styles.ingredientInput}
                  />
                  <View style={styles.ingredientFields}>
                    <TextInput
                      value={ingredient.quantity}
                      onChangeText={(value) => updateIngredient(index, 'quantity', value)}
                      placeholder="Quantité"
                      placeholderTextColor={colors.textSecondary}
                      style={[styles.ingredientInput, styles.quantityInput]}
                    />
                    <TextInput
                      value={ingredient.unit}
                      onChangeText={(value) => updateIngredient(index, 'unit', value)}
                      placeholder="Unité (kg, g, L...)"
                      placeholderTextColor={colors.textSecondary}
                      style={[styles.ingredientInput, styles.unitInput]}
                    />
                  </View>
                </View>
              ))}

              {renderInput('Préparation', 'preparation', 'Décrire les étapes de préparation...', true)}
              {renderInput('Observation', 'observation', 'Ajouter une observation...', true)}

              <View style={styles.formActions}>
                <Pressable onPress={closeModal} disabled={saving} style={styles.cancelButton}>
                  <Ionicons name="close-circle-outline" size={20} color={colors.text} />
                  <Text style={styles.cancelText}>Annuler</Text>
                </Pressable>
                <Pressable
                  onPress={handleSave}
                  disabled={saving}
                  style={[styles.saveButton, saving && styles.disabledButton]}
                >
                  {saving ? (
                    <ActivityIndicator color="#252525" />
                  ) : (
                    <>
                      <Ionicons name="checkmark-circle" size={21} color="#252525" />
                      <Text style={styles.saveText}>
                        {editingRecipe ? 'Enregistrer les modifications' : 'Enregistrer'}
                      </Text>
                    </>
                  )}
                </Pressable>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

function createStyles(colors: any, isDark: boolean) {
  const palette = {
    category: isDark ? '#F4D56B' : '#96700F',
    editBackground: isDark ? '#25354A' : '#EDF4FC',
    editText: isDark ? '#79B5FF' : '#3676C8',
    deleteBackground: isDark ? '#3A2528' : '#FFF1F0',
    badgeBackground: isDark ? '#35332B' : '#F1EDDF',
    ingredientBackground: isDark ? '#20252D' : '#F8F9FB',
    ingredientDivider: isDark ? '#363B44' : '#E9ECF0',
    ingredientCountBackground: isDark ? '#38372F' : '#F2EFE5',
    observationBackground: isDark ? '#252A32' : '#F8F7F3',
    closeBackground: isDark ? '#30343C' : '#F0F1F3',
    inputBackground: isDark ? '#20252D' : '#F8F9FB',
    cancelBackground: isDark ? '#30343C' : '#EEF0F3',
    cardShadow: isDark ? '#000000' : '#667085',
    calendarSurface: isDark ? '#242A33' : '#FFFFFF',
    calendarMuted: isDark ? '#343B46' : '#F2F4F7',
  };

  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
      paddingHorizontal: 18,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 18,
    },
    backButton: {
      width: 46,
      height: 46,
      borderRadius: 15,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 13,
    },
    headerText: { flex: 1, minWidth: 0 },
    eyebrow: {
      fontSize: 10.5,
      fontWeight: '900',
      letterSpacing: 1.2,
      color: colors.primary,
      marginBottom: 4,
    },
    title: {
      fontSize: 28.5,
      fontWeight: '900',
      color: colors.text,
      letterSpacing: -0.7,
    },
    subtitle: { fontSize: 13.5, color: colors.textSecondary, marginTop: 3 },
    addButton: {
      minHeight: 45,
      paddingHorizontal: 13,
      backgroundColor: colors.primary,
      borderRadius: 13,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      marginLeft: 8,
      gap: 5,
    },
    addButtonText: { fontSize: 13.5, fontWeight: '900', color: '#252525' },
    pressed: { opacity: 0.7, transform: [{ scale: 0.97 }] },

    searchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      marginBottom: 14,
    },
    searchContainer: {
      flex: 1,
      height: 55,
      backgroundColor: colors.card,
      borderRadius: 15,
      paddingHorizontal: 15,
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.border,
    },
    search: {
      flex: 1,
      height: '100%',
      color: colors.text,
      fontSize: 15.5,
      marginLeft: 11,
    },
    clearSearch: { padding: 4 },
    calendarButton: {
      width: 55,
      height: 55,
      borderRadius: 15,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    calendarButtonActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    calendarActiveDot: {
      position: 'absolute',
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: '#252525',
      top: 9,
      right: 9,
    },
    activeFilterRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: -3,
      marginBottom: 13,
    },
    activeFilterBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      paddingHorizontal: 11,
      paddingVertical: 7,
      borderRadius: 10,
      backgroundColor: palette.badgeBackground,
    },
    activeFilterText: {
      color: colors.text,
      fontSize: 12.5,
      fontWeight: '800',
    },
    clearDateButton: { marginLeft: 2 },

    listHeading: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 14,
    },
    listHeadingTitle: { fontSize: 18.5, fontWeight: '900', color: colors.text },
    listHeadingSubtitle: { fontSize: 12.5, color: colors.textSecondary, marginTop: 4 },
    totalBadge: {
      minWidth: 40,
      height: 36,
      paddingHorizontal: 10,
      borderRadius: 10,
      backgroundColor: palette.badgeBackground,
      alignItems: 'center',
      justifyContent: 'center',
    },
    totalText: { fontSize: 14.5, fontWeight: '900', color: colors.text },
    listContent: { paddingBottom: 30, flexGrow: 1 },

    card: {
      backgroundColor: colors.card,
      borderRadius: 18,
      padding: 17,
      marginBottom: 14,
      borderWidth: 1,
      borderColor: colors.border,
      elevation: isDark ? 0 : 2,
      shadowColor: palette.cardShadow,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: isDark ? 0 : 0.07,
      shadowRadius: 8,
    },
    cardHeader: { flexDirection: 'row', alignItems: 'center' },
    recipeInfo: { flex: 1, minWidth: 0, paddingRight: 10 },
    recipeName: {
      fontSize: 18.5,
      fontWeight: '900',
      color: colors.text,
      letterSpacing: -0.3,
      lineHeight: 25,
    },
    categoryBadge: {
      alignSelf: 'flex-start',
      backgroundColor: palette.badgeBackground,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 8,
      marginTop: 7,
    },
    category: { color: palette.category, fontWeight: '800', fontSize: 12.5 },
    creationDateRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 8 },
    creationDateText: { fontSize: 11.5, fontWeight: '600', color: colors.textSecondary },
    actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    iconAction: {
      width: 39, height: 39, borderRadius: 12,
      backgroundColor: palette.editBackground,
      alignItems: 'center', justifyContent: 'center',
    },
    actionIconColor: { color: palette.editText },
    iconDelete: {
      width: 39, height: 39, borderRadius: 12,
      backgroundColor: palette.deleteBackground,
      alignItems: 'center', justifyContent: 'center',
    },
    description: {
      fontSize: 14.5, color: colors.textSecondary,
      lineHeight: 23, marginTop: 14,
    },
    ingredientsHeader: {
      flexDirection: 'row', alignItems: 'center',
      marginTop: 17, marginBottom: 11, paddingTop: 14,
      borderTopWidth: 1, borderTopColor: colors.border,
    },
    sectionTitle: {
      fontSize: 12.5, fontWeight: '900',
      letterSpacing: 0.8, color: colors.textSecondary,
    },
    ingredientCount: {
      minWidth: 29, height: 27, borderRadius: 8,
      backgroundColor: palette.ingredientCountBackground,
      alignItems: 'center', justifyContent: 'center',
      marginLeft: 9, paddingHorizontal: 7,
    },
    ingredientCountText: { fontSize: 12.5, fontWeight: '900', color: colors.text },
    ingredientsList: {
      backgroundColor: palette.ingredientBackground,
      borderRadius: 12, paddingHorizontal: 13,
    },
    ingredientRow: {
      flexDirection: 'row', alignItems: 'center',
      justifyContent: 'space-between', minHeight: 42, paddingVertical: 8,
    },
    ingredientDivider: {
      borderBottomWidth: 1, borderBottomColor: palette.ingredientDivider,
    },
    ingredientNameContainer: {
      flex: 1, flexDirection: 'row', alignItems: 'center', paddingRight: 8,
    },
    ingredientDot: {
      width: 6, height: 6, borderRadius: 3,
      backgroundColor: colors.primary, marginRight: 9,
    },
    ingredientName: { flex: 1, fontSize: 14.5, color: colors.text, fontWeight: '500' },
    ingredientMeasureContainer: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    ingredientMeasure: {
      minWidth: 64, alignItems: 'center', justifyContent: 'center',
      paddingHorizontal: 9, paddingVertical: 6, borderRadius: 9,
      backgroundColor: isDark ? '#303640' : '#FFFFFF',
      borderWidth: 1, borderColor: colors.border,
    },
    ingredientMeasureLabel: {
      fontSize: 9.5, fontWeight: '700', color: colors.textSecondary,
      marginBottom: 2, letterSpacing: 0.2,
    },
    ingredientMeasureValue: { fontSize: 13.5, fontWeight: '900', color: colors.text },
    emptyIngredient: { color: colors.textSecondary, fontSize: 13.5, paddingVertical: 10 },
    extraSection: { marginTop: 16 },
    extraTitle: { fontSize: 14.5, fontWeight: '900', color: colors.text, marginBottom: 7 },
    extraText: { fontSize: 14.5, lineHeight: 24, color: colors.textSecondary },
    observationBox: {
      marginTop: 13, padding: 14, borderRadius: 12,
      backgroundColor: palette.observationBackground,
    },

    emptyContainer: { alignItems: 'center', marginTop: 65, paddingHorizontal: 24 },
    emptyIcon: {
      width: 82, height: 82, borderRadius: 27,
      backgroundColor: palette.badgeBackground,
      alignItems: 'center', justifyContent: 'center', marginBottom: 17,
    },
    emptyTitle: { color: colors.text, fontSize: 20.5, fontWeight: '900', textAlign: 'center' },
    emptyHint: {
      color: colors.textSecondary, fontSize: 14.5,
      textAlign: 'center', marginTop: 8, lineHeight: 23,
    },
    emptyAddButton: {
      backgroundColor: colors.primary, paddingHorizontal: 18,
      paddingVertical: 13, borderRadius: 12, marginTop: 20,
      flexDirection: 'row', alignItems: 'center', gap: 7,
    },
    emptyAddText: { fontSize: 14.5, fontWeight: '900', color: '#252525' },

    calendarOverlay: {
      flex: 1, backgroundColor: 'rgba(0,0,0,0.52)',
      justifyContent: 'center', alignItems: 'center', padding: 20,
    },
    calendarModal: {
      width: '100%', maxWidth: 390,
      backgroundColor: colors.background, borderRadius: 22,
      padding: 18, borderWidth: 1, borderColor: colors.border,
      elevation: 12,
    },
    calendarModalHeader: {
      flexDirection: 'row', alignItems: 'center',
      paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: colors.border,
    },
    calendarHeaderIcon: {
      width: 43, height: 43, borderRadius: 13,
      backgroundColor: palette.badgeBackground,
      alignItems: 'center', justifyContent: 'center', marginRight: 11,
    },
    calendarHeaderText: { flex: 1 },
    calendarModalTitle: { color: colors.text, fontSize: 17.5, fontWeight: '900' },
    calendarModalSubtitle: { color: colors.textSecondary, fontSize: 11.5, marginTop: 3 },
    calendarCloseButton: {
      width: 36, height: 36, borderRadius: 11,
      backgroundColor: palette.closeBackground,
      alignItems: 'center', justifyContent: 'center',
    },
    monthNavigation: {
      flexDirection: 'row', alignItems: 'center',
      justifyContent: 'space-between', marginTop: 15, marginBottom: 13,
    },
    monthArrow: {
      width: 36, height: 36, borderRadius: 10,
      backgroundColor: palette.calendarMuted,
      alignItems: 'center', justifyContent: 'center',
    },
    monthTitle: { color: colors.text, fontSize: 16, fontWeight: '900' },
    weekHeader: { flexDirection: 'row', marginBottom: 7 },
    weekDay: {
      width: `${100 / 7}%`, textAlign: 'center',
      color: colors.textSecondary, fontSize: 11.5, fontWeight: '800',
    },
    calendarGrid: { flexDirection: 'row', flexWrap: 'wrap' },
    calendarDayCell: {
      width: `${100 / 7}%`, aspectRatio: 1,
      alignItems: 'center', justifyContent: 'center',
      borderRadius: 12, marginVertical: 1,
    },
    calendarDaySelected: { backgroundColor: colors.primary },
    calendarDayToday: { borderWidth: 1.5, borderColor: colors.primary },
    calendarDayText: { color: colors.text, fontSize: 13.5, fontWeight: '600' },
    calendarDaySelectedText: { color: '#252525', fontWeight: '900' },
    calendarDayTodayText: { color: colors.primary, fontWeight: '900' },
    calendarFooter: {
      flexDirection: 'row', justifyContent: 'space-between',
      alignItems: 'center', borderTopWidth: 1,
      borderTopColor: colors.border, marginTop: 13, paddingTop: 14,
    },
    calendarResetButton: {
      flexDirection: 'row', alignItems: 'center', gap: 6,
      paddingHorizontal: 10, paddingVertical: 10,
    },
    calendarResetText: { color: colors.textSecondary, fontSize: 13, fontWeight: '800' },
    calendarTodayButton: {
      flexDirection: 'row', alignItems: 'center', gap: 6,
      backgroundColor: colors.primary, borderRadius: 10,
      paddingHorizontal: 13, paddingVertical: 10,
    },
    calendarTodayText: { color: '#252525', fontSize: 13, fontWeight: '900' },

    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.52)', justifyContent: 'flex-end' },
    modalContent: {
      backgroundColor: colors.background,
      borderTopLeftRadius: 25, borderTopRightRadius: 25,
      maxHeight: '94%', paddingTop: 10, overflow: 'hidden',
    },
    modalHandle: {
      width: 42, height: 5, borderRadius: 5,
      backgroundColor: colors.border, alignSelf: 'center', marginBottom: 14,
    },
    modalHeader: {
      flexDirection: 'row', alignItems: 'center',
      paddingHorizontal: 19, paddingBottom: 16,
      borderBottomWidth: 1, borderBottomColor: colors.border,
    },
    modalHeadingText: { flex: 1 },
    modalTitle: { fontSize: 19.5, fontWeight: '900', color: colors.text },
    modalSubtitle: { fontSize: 13.5, color: colors.textSecondary, marginTop: 4 },
    closeButton: {
      width: 41, height: 41, borderRadius: 12,
      backgroundColor: palette.closeBackground,
      alignItems: 'center', justifyContent: 'center',
    },
    formContent: { paddingHorizontal: 19, paddingTop: 17, paddingBottom: 30 },
    inputGroup: { marginBottom: 16 },
    label: { fontSize: 14.5, fontWeight: '800', color: colors.text, marginBottom: 8 },
    input: {
      backgroundColor: colors.card, borderWidth: 1,
      borderColor: colors.border, borderRadius: 12,
      paddingHorizontal: 14, paddingVertical: 12,
      fontSize: 15.5, color: colors.text, minHeight: 52,
    },
    multilineInput: { minHeight: 95, paddingTop: 13 },
    ingredientHeader: {
      flexDirection: 'row', alignItems: 'center',
      justifyContent: 'space-between', marginTop: 6, marginBottom: 13,
    },
    ingredientTitle: { fontSize: 18.5, fontWeight: '900', color: colors.text },
    ingredientSubtitle: { fontSize: 13.5, color: colors.textSecondary, marginTop: 4 },
    addIngredientButton: {
      backgroundColor: colors.primary, paddingHorizontal: 12,
      paddingVertical: 10, borderRadius: 10,
      flexDirection: 'row', alignItems: 'center', gap: 5,
    },
    addIngredientText: { fontSize: 13.5, fontWeight: '900', color: '#252525' },
    ingredientFormCard: {
      backgroundColor: colors.card, padding: 13, borderRadius: 14,
      borderWidth: 1, borderColor: colors.border, marginBottom: 11,
    },
    ingredientFormHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 11 },
    ingredientNumber: {
      width: 29, height: 29, borderRadius: 8,
      backgroundColor: palette.badgeBackground,
      alignItems: 'center', justifyContent: 'center', marginRight: 9,
    },
    ingredientNumberText: { fontSize: 12.5, fontWeight: '900', color: colors.text },
    ingredientFormTitle: { fontSize: 14.5, fontWeight: '900', color: colors.text },
    removeIngredientButton: {
      flexDirection: 'row', alignItems: 'center', gap: 5, padding: 5,
    },
    removeIngredientText: { color: colors.danger, fontSize: 12.5, fontWeight: '800' },
    ingredientInput: {
      backgroundColor: palette.inputBackground, borderWidth: 1,
      borderColor: colors.border, borderRadius: 11,
      paddingHorizontal: 12, paddingVertical: 11,
      fontSize: 14.5, color: colors.text, minHeight: 49,
    },
    ingredientFields: { flexDirection: 'row', gap: 8, marginTop: 9 },
    quantityInput: { flex: 1 },
    unitInput: { flex: 1 },
    formActions: { flexDirection: 'row', marginTop: 12, gap: 10 },
    cancelButton: {
      flex: 0.8, minHeight: 51, borderRadius: 12,
      backgroundColor: palette.cancelBackground,
      alignItems: 'center', justifyContent: 'center',
      flexDirection: 'row', gap: 5,
    },
    cancelText: { fontSize: 14.5, fontWeight: '800', color: colors.text },
    saveButton: {
      flex: 1.7, minHeight: 51, paddingHorizontal: 10,
      borderRadius: 12, backgroundColor: colors.primary,
      flexDirection: 'row', alignItems: 'center',
      justifyContent: 'center', gap: 7,
    },
    saveText: {
      fontSize: 13.5, fontWeight: '900', color: '#252525', textAlign: 'center',
    },
    disabledButton: { opacity: 0.6 },
  });
}

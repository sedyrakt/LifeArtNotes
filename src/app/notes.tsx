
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
import { Stack, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import {
  getNotes,
  createNote,
  updateNote,
  deleteNote,
  NoteRecord,
  NoteInput,
} from '../services';

import { useTheme } from '../contexts/ThemeContext';

// ======================================================
// CONSTANTS
// ======================================================

const CATEGORIES = [
  { value: 'general', label: 'Général', icon: 'document-text-outline' as const },
  { value: 'expense', label: 'Dépense', icon: 'wallet-outline' as const },
  { value: 'purchase', label: 'Achat', icon: 'cart-outline' as const },
  { value: 'reminder', label: 'Rappel', icon: 'alarm-outline' as const },
  { value: 'other', label: 'Autre', icon: 'ellipsis-horizontal-circle-outline' as const },
];

const today = () => new Date().toISOString().slice(0, 10);

const EMPTY_FORM: NoteInput = {
  title: '',
  note_date: today(),
  category: 'general',
  description: '',
  amount: undefined,
  observation: '',
};

function money(value?: number | null) {
  if (value == null) return '';
  return `${Number(value).toLocaleString('fr-FR')} Ar`;
}

function categoryLabel(category: string) {
  return CATEGORIES.find((item) => item.value === category)?.label ?? category;
}

// ======================================================
// SCREEN
// ======================================================

export default function NotesScreen() {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [items, setItems] = useState<NoteRecord[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [modalVisible, setModalVisible] = useState(false);
  const [editingNote, setEditingNote] = useState<NoteRecord | null>(null);
  const [form, setForm] = useState<NoteInput>({ ...EMPTY_FORM });

  // ====================================================
  // LOAD DATA
  // ====================================================

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const result = await getNotes(search);
      setItems(result);
    } catch (error) {
      console.error('Erreur chargement notes:', error);
      Alert.alert('Erreur', 'Impossible de charger les notes.');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  // ====================================================
  // FORM
  // ====================================================

  const updateField = (
    field: keyof NoteInput,
    value: string | number | undefined,
  ) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const openAddModal = () => {
    setEditingNote(null);
    setForm({ ...EMPTY_FORM, note_date: today() });
    setModalVisible(true);
  };

  const openEditModal = (note: NoteRecord) => {
    setEditingNote(note);

    setForm({
      title: note.title ?? '',
      note_date: note.note_date ?? today(),
      category: note.category ?? 'general',
      description: note.description ?? '',
      amount: note.amount == null ? undefined : Number(note.amount),
      observation: note.observation ?? '',
    });

    setModalVisible(true);
  };

  const closeModal = () => {
    if (saving) return;

    setModalVisible(false);
    setEditingNote(null);
    setForm({ ...EMPTY_FORM, note_date: today() });
  };

  // ====================================================
  // SAVE
  // ====================================================

  const handleSave = async () => {
    if (!form.title.trim()) {
      Alert.alert('Champ obligatoire', 'Veuillez saisir le titre.');
      return;
    }

    if (!form.note_date.trim()) {
      Alert.alert('Champ obligatoire', 'Veuillez saisir la date.');
      return;
    }

    const parsedAmount =
      form.amount === undefined || form.amount === null
        ? undefined
        : Number(form.amount);

    if (
      parsedAmount !== undefined &&
      (!Number.isFinite(parsedAmount) || parsedAmount < 0)
    ) {
      Alert.alert('Montant invalide', 'Veuillez saisir un montant valide.');
      return;
    }

    const input: NoteInput = {
      ...form,
      title: form.title.trim(),
      note_date: form.note_date.trim(),
      description: form.description?.trim() ?? '',
      observation: form.observation?.trim() ?? '',
      amount: parsedAmount,
    };

    try {
      setSaving(true);

      if (editingNote) {
        await updateNote(editingNote.id, input);
      } else {
        await createNote(input);
      }

      setModalVisible(false);
      setEditingNote(null);
      setForm({ ...EMPTY_FORM, note_date: today() });

      await loadData();

      Alert.alert(
        'Succès',
        editingNote
          ? 'La note a été modifiée.'
          : 'La note a été enregistrée.',
      );
    } catch (error) {
      console.error('Erreur sauvegarde note:', error);

      Alert.alert(
        'Erreur',
        error instanceof Error
          ? error.message
          : 'Impossible d’enregistrer la note.',
      );
    } finally {
      setSaving(false);
    }
  };

  // ====================================================
  // DELETE
  // ====================================================

  const handleDelete = (note: NoteRecord) => {
    Alert.alert(
      'Supprimer cette note',
      `Voulez-vous vraiment supprimer « ${note.title} » ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteNote(note.id);
              await loadData();
              Alert.alert('Succès', 'La note a été supprimée.');
            } catch (error) {
              console.error('Erreur suppression note:', error);
              Alert.alert('Erreur', 'Impossible de supprimer cette note.');
            }
          },
        },
      ],
    );
  };

  // ====================================================
  // INPUT COMPONENT
  // ====================================================

  const renderInput = (
    label: string,
    field: 'title' | 'note_date' | 'description' | 'observation',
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
        autoCapitalize="sentences"
      />
    </View>
  );

  // ====================================================
  // NOTE ITEM
  // ====================================================

  const renderNote = ({ item }: { item: NoteRecord }) => {
    const categoryIcon =
      item.category === 'expense'
        ? 'wallet-outline'
        : item.category === 'purchase'
          ? 'cart-outline'
          : item.category === 'reminder'
            ? 'alarm-outline'
            : 'document-text-outline';

    return (
      <View style={styles.card}>
        <View style={styles.noteHeader}>
          <View style={styles.noteIcon}>
            <Ionicons
              name={categoryIcon}
              size={22}
              color={colors.text}
            />
          </View>

          <View style={styles.noteMain}>
            <Text style={styles.name}>{item.title}</Text>

            <Text style={styles.date}>
              <Ionicons
                name="calendar-outline"
                size={12}
                color={colors.textSecondary}
              />{' '}
              {item.note_date}
            </Text>
          </View>

          <View style={styles.actions}>
            <Pressable
              onPress={() => openEditModal(item)}
              style={styles.actionButton}
            >
              <Ionicons
                name="create-outline"
                size={19}
                color={colors.primary}
              />
            </Pressable>

            <Pressable
              onPress={() => handleDelete(item)}
              style={styles.actionButton}
            >
              <Ionicons
                name="trash-outline"
                size={19}
                color={colors.danger}
              />
            </Pressable>
          </View>
        </View>

        <View style={styles.categoryBadge}>
          <Text style={styles.categoryText}>
            {categoryLabel(item.category)}
          </Text>
        </View>

        {!!item.description && (
          <Text style={styles.description}>{item.description}</Text>
        )}

        {item.amount != null && (
          <View style={styles.amountContainer}>
            <Text style={styles.amountLabel}>Montant</Text>
            <Text style={styles.amount}>{money(item.amount)}</Text>
          </View>
        )}

        {!!item.observation && (
          <View style={styles.observationBox}>
            <Text style={styles.observationLabel}>Observation</Text>
            <Text style={styles.observationText}>
              {item.observation}
            </Text>
          </View>
        )}
      </View>
    );
  };

  // ====================================================
  // RENDER
  // ====================================================

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: 'Notes & Dépenses' }} />

      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={colors.background}
      />

      {/* HEADER */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Notes & Dépenses</Text>
          <Text style={styles.subtitle}>
            Vos notes et mouvements de dépenses
          </Text>
        </View>

        <Pressable onPress={openAddModal} style={styles.addButton}>
          <Ionicons name="add" size={23} color="#252525" />
          <Text style={styles.addButtonText}>Ajouter</Text>
        </Pressable>
      </View>

      {/* SEARCH */}
      <View style={styles.searchContainer}>
        <Ionicons
          name="search-outline"
          size={20}
          color={colors.textSecondary}
        />

        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Rechercher une note..."
          placeholderTextColor={colors.textSecondary}
          style={styles.search}
        />

        {!!search && (
          <Pressable onPress={() => setSearch('')}>
            <Ionicons
              name="close-circle"
              size={19}
              color={colors.textSecondary}
            />
          </Pressable>
        )}
      </View>

      {/* COUNTER */}
      <View style={styles.counter}>
        <View style={styles.counterIcon}>
          <Ionicons
            name="document-text-outline"
            size={21}
            color="#252525"
          />
        </View>

        <View>
          <Text style={styles.counterNumber}>{items.length}</Text>
          <Text style={styles.counterLabel}>Notes affichées</Text>
        </View>
      </View>

      {/* LIST */}
      <FlatList
        data={items}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderNote}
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
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator
              size="large"
              color={colors.primary}
              style={{ marginTop: 40 }}
            />
          ) : (
            <View style={styles.emptyContainer}>
              <Ionicons
                name="document-text-outline"
                size={55}
                color={colors.textSecondary}
              />

              <Text style={styles.empty}>
                Aucune note enregistrée.
              </Text>

              <Text style={styles.emptyHint}>
                Appuyez sur Ajouter pour créer votre première note.
              </Text>
            </View>
          )
        }
      />

      {/* FORM MODAL */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={closeModal}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>
                  {editingNote ? 'Modifier la note' : 'Nouvelle note'}
                </Text>

                <Text style={styles.modalSubtitle}>
                  Complétez les informations ci-dessous
                </Text>
              </View>

              <Pressable
                onPress={closeModal}
                disabled={saving}
                style={styles.closeButton}
              >
                <Ionicons
                  name="close"
                  size={23}
                  color={colors.text}
                />
              </Pressable>
            </View>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.formContent}
            >
              {renderInput(
                'Titre *',
                'title',
                'Ex : Achat de matières premières',
              )}

              {renderInput(
                'Date *',
                'note_date',
                'AAAA-MM-JJ',
              )}

              {/* CATEGORY */}
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Catégorie *</Text>

                <View style={styles.categoryOptions}>
                  {CATEGORIES.map((category) => {
                    const selected = form.category === category.value;

                    return (
                      <Pressable
                        key={category.value}
                        onPress={() =>
                          updateField('category', category.value)
                        }
                        style={[
                          styles.categoryOption,
                          selected && styles.categoryOptionSelected,
                        ]}
                      >
                        <Ionicons
                          name={category.icon}
                          size={17}
                          color={
                            selected ? '#252525' : colors.textSecondary
                          }
                        />

                        <Text
                          style={[
                            styles.categoryOptionText,
                            selected && styles.categoryOptionTextSelected,
                          ]}
                        >
                          {category.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* AMOUNT */}
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Montant (Ar)</Text>

                <TextInput
                  value={
                    form.amount == null ? '' : String(form.amount)
                  }
                  onChangeText={(value) => {
                    const normalized = value.replace(',', '.');

                    if (normalized === '') {
                      updateField('amount', undefined);
                    } else if (/^\d*\.?\d*$/.test(normalized)) {
                      updateField('amount', Number(normalized));
                    }
                  }}
                  placeholder="Ex : 150000"
                  placeholderTextColor={colors.textSecondary}
                  keyboardType="decimal-pad"
                  style={styles.input}
                />
              </View>

              {renderInput(
                'Description',
                'description',
                'Détails de la note...',
                true,
              )}

              {renderInput(
                'Observation',
                'observation',
                'Ajouter une observation...',
                true,
              )}

              {/* ACTIONS */}
              <View style={styles.formActions}>
                <Pressable
                  onPress={closeModal}
                  disabled={saving}
                  style={styles.cancelButton}
                >
                  <Text style={styles.cancelText}>Annuler</Text>
                </Pressable>

                <Pressable
                  onPress={handleSave}
                  disabled={saving}
                  style={[
                    styles.saveButton,
                    saving && styles.disabledButton,
                  ]}
                >
                  {saving ? (
                    <ActivityIndicator color="#252525" />
                  ) : (
                    <>
                      <Ionicons
                        name="checkmark-circle-outline"
                        size={20}
                        color="#252525"
                      />

                      <Text style={styles.saveText}>
                        {editingNote ? 'Modifier' : 'Enregistrer'}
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

// ======================================================
// DYNAMIC THEME STYLES
// ======================================================

function createStyles(colors: ReturnType<typeof useTheme>['colors']) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
      paddingHorizontal: 20,
      paddingTop: 45,
    },

    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 20,
    },

    title: {
      fontSize: 22,
      fontWeight: '900',
      color: colors.text,
    },

    subtitle: {
      color: colors.textSecondary,
      marginTop: 5,
      fontSize: 12,
    },

    addButton: {
      backgroundColor: colors.primary,
      paddingHorizontal: 13,
      paddingVertical: 11,
      borderRadius: 13,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },

    addButtonText: {
      fontWeight: '800',
      fontSize: 12,
      color: '#252525',
    },

    searchContainer: {
      height: 48,
      backgroundColor: colors.card,
      borderRadius: 13,
      paddingHorizontal: 13,
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 14,
    },

    search: {
      flex: 1,
      marginLeft: 9,
      color: colors.text,
      fontSize: 13,
    },

    counter: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.card,
      padding: 12,
      borderRadius: 14,
      marginBottom: 14,
      borderWidth: 1,
      borderColor: colors.border,
    },

    counterIcon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 11,
    },

    counterNumber: {
      fontSize: 17,
      fontWeight: '900',
      color: colors.text,
    },

    counterLabel: {
      fontSize: 11,
      color: colors.textSecondary,
      marginTop: 2,
    },

    listContent: {
      paddingBottom: 30,
      flexGrow: 1,
    },

    card: {
      backgroundColor: colors.card,
      borderRadius: 16,
      padding: 16,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: colors.border,
      elevation: 2,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.04,
      shadowRadius: 5,
    },

    noteHeader: {
      flexDirection: 'row',
      alignItems: 'center',
    },

    noteIcon: {
      width: 43,
      height: 43,
      borderRadius: 13,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },

    noteMain: {
      flex: 1,
      marginLeft: 11,
    },

    name: {
      color: colors.text,
      fontSize: 14,
      fontWeight: '900',
    },

    date: {
      color: colors.textSecondary,
      fontSize: 11,
      marginTop: 5,
    },

    actions: {
      flexDirection: 'row',
      alignItems: 'center',
    },

    actionButton: {
      width: 33,
      height: 33,
      borderRadius: 10,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
      marginLeft: 5,
    },

    categoryBadge: {
      alignSelf: 'flex-start',
      backgroundColor: colors.surface,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 8,
      marginTop: 12,
    },

    categoryText: {
      color: colors.primary,
      fontSize: 10,
      fontWeight: '800',
    },

    description: {
      color: colors.text,
      fontSize: 13,
      marginTop: 11,
      lineHeight: 19,
    },

    amountContainer: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      backgroundColor: colors.surface,
      padding: 11,
      borderRadius: 10,
      marginTop: 12,
    },

    amountLabel: {
      fontSize: 11,
      color: colors.textSecondary,
      fontWeight: '700',
    },

    amount: {
      color: colors.danger,
      fontWeight: '900',
      fontSize: 15,
    },

    observationBox: {
      backgroundColor: colors.surface,
      padding: 11,
      borderRadius: 10,
      marginTop: 11,
    },

    observationLabel: {
      fontSize: 11,
      fontWeight: '800',
      color: colors.text,
      marginBottom: 4,
    },

    observationText: {
      color: colors.textSecondary,
      fontSize: 12,
      lineHeight: 18,
    },

    emptyContainer: {
      alignItems: 'center',
      marginTop: 45,
      paddingHorizontal: 20,
    },

    empty: {
      textAlign: 'center',
      color: colors.text,
      fontSize: 15,
      fontWeight: '800',
      marginTop: 13,
    },

    emptyHint: {
      textAlign: 'center',
      color: colors.textSecondary,
      fontSize: 12,
      marginTop: 7,
      lineHeight: 18,
    },

    // MODAL
    modalOverlay: {
      flex: 1,
      backgroundColor: colors.overlay,
      justifyContent: 'flex-end',
    },

    modalContent: {
      backgroundColor: colors.background,
      borderTopLeftRadius: 25,
      borderTopRightRadius: 25,
      maxHeight: '92%',
      paddingTop: 20,
    },

    modalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 20,
      paddingBottom: 16,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },

    modalTitle: {
      fontSize: 19,
      fontWeight: '900',
      color: colors.text,
    },

    modalSubtitle: {
      fontSize: 11,
      color: colors.textSecondary,
      marginTop: 5,
    },

    closeButton: {
      width: 37,
      height: 37,
      borderRadius: 12,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },

    formContent: {
      paddingHorizontal: 20,
      paddingTop: 16,
      paddingBottom: 30,
    },

    inputGroup: {
      marginBottom: 15,
    },

    label: {
      fontSize: 12,
      fontWeight: '800',
      color: colors.text,
      marginBottom: 7,
    },

    input: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 13,
      paddingVertical: 12,
      fontSize: 13,
      color: colors.text,
      minHeight: 46,
    },

    multilineInput: {
      minHeight: 90,
      paddingTop: 12,
    },

    categoryOptions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },

    categoryOption: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      paddingHorizontal: 10,
      paddingVertical: 10,
    },

    categoryOptionSelected: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },

    categoryOptionText: {
      fontSize: 11,
      color: colors.textSecondary,
      fontWeight: '600',
    },

    categoryOptionTextSelected: {
      color: '#252525',
      fontWeight: '900',
    },

    formActions: {
      flexDirection: 'row',
      marginTop: 12,
      gap: 10,
    },

    cancelButton: {
      flex: 1,
      height: 49,
      borderRadius: 13,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },

    cancelText: {
      fontSize: 13,
      fontWeight: '800',
      color: colors.text,
    },

    saveButton: {
      flex: 1.5,
      height: 49,
      borderRadius: 13,
      backgroundColor: colors.primary,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },

    saveText: {
      fontSize: 13,
      fontWeight: '900',
      color: '#252525',
    },

    disabledButton: {
      opacity: 0.6,
    },
  });
}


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

import {
  getFeedbacks,
  createFeedback,
  updateFeedback,
  updateFeedbackStatus,
  deleteFeedback,
  getClients,
  FeedbackRecord,
  FeedbackInput,
  FeedbackStatus,
  ClientRecord,
} from '../services';

import { useTheme } from '../contexts/ThemeContext';

// ======================================================
// TYPES
// ======================================================

type StatusOption = {
  value: FeedbackStatus;
  label: string;
  color: string;
  background: string;
};

const BASE_STATUS_OPTIONS: StatusOption[] = [
  {
    value: 'pending',
    label: 'En attente',
    color: '#987000',
    background: '#FFF4D4',
  },
  {
    value: 'in_progress',
    label: 'En cours',
    color: '#2765B0',
    background: '#E7F0FF',
  },
  {
    value: 'completed',
    label: 'Terminé',
    color: '#218653',
    background: '#E5F5EC',
  },
];

// ======================================================
// DATE
// ======================================================

const today = () => {
  const date = new Date();

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
};

const formatDate = (value?: string | null) => {
  if (!value) return today();

  const parts = value.split('-');

  if (parts.length !== 3) return value;

  return `${parts[2]}/${parts[1]}/${parts[0]}`;
};

// ======================================================
// EMPTY FORM
// ======================================================

const EMPTY_FORM: FeedbackInput = {
  client_id: null,
  feedback_date: today(),
  client_name: '',
  product_name: '',
  feedback: '',
  identified_problem: '',
  improvement_suggestion: '',
  action_to_take: '',
  status: 'pending',
  observation: '',
};

// ======================================================
// STATUS
// ======================================================

function statusInfo(
  status?: string,
  isDark = false
): StatusOption {
  const option =
    BASE_STATUS_OPTIONS.find(item => item.value === status) ??
    BASE_STATUS_OPTIONS[0];

  if (!isDark) return option;

  const darkBackgrounds: Record<string, string> = {
    pending: '#3A321C',
    in_progress: '#1C304A',
    completed: '#193827',
  };

  return {
    ...option,
    background: darkBackgrounds[option.value] ?? '#292929',
  };
}

// ======================================================
// SCREEN
// ======================================================

export default function FeedbackScreen() {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const styles = useMemo(
    () => createStyles(colors, isDark),
    [colors, isDark]
  );

  const STATUS_OPTIONS = useMemo(
    () =>
      BASE_STATUS_OPTIONS.map(item => ({
        ...item,
        background: isDark
          ? {
              pending: '#3A321C',
              in_progress: '#1C304A',
              completed: '#193827',
            }[item.value] ?? '#292929'
          : item.background,
      })),
    [isDark]
  );

  const [items, setItems] = useState<FeedbackRecord[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [modalVisible, setModalVisible] = useState(false);

  const [editingFeedback, setEditingFeedback] =
    useState<FeedbackRecord | null>(null);

  const [form, setForm] = useState<FeedbackInput>({
    ...EMPTY_FORM,
  });

  // ====================================================
  // CLIENT SEARCH SELECT
  // ====================================================

  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [clientSearch, setClientSearch] = useState('');
  const [clientPickerVisible, setClientPickerVisible] =
    useState(false);
  const [clientsLoading, setClientsLoading] = useState(false);

  const loadClients = useCallback(async () => {
    try {
      setClientsLoading(true);

      const result = await getClients('');

      setClients(result);
    } catch (error) {
      console.error('Erreur chargement clients:', error);

      Alert.alert(
        'Erreur',
        'Impossible de charger la liste des clients.'
      );
    } finally {
      setClientsLoading(false);
    }
  }, []);

  const filteredClients = useMemo(() => {
    const term = clientSearch.trim().toLowerCase();

    if (!term) return clients;

    return clients.filter(client => {
      const name = String(client.name ?? '').toLowerCase();
      const phone = String(client.phone ?? '').toLowerCase();
      const email = String(client.email ?? '').toLowerCase();

      return (
        name.includes(term) ||
        phone.includes(term) ||
        email.includes(term)
      );
    });
  }, [clients, clientSearch]);

  const openClientPicker = () => {
    if (saving) return;

    setClientSearch('');
    setClientPickerVisible(true);

    if (clients.length === 0) {
      loadClients();
    }
  };

  const closeClientPicker = () => {
    setClientPickerVisible(false);
    setClientSearch('');
  };

  const selectClient = (client: ClientRecord) => {
    setForm(previous => ({
      ...previous,
      client_id: client.id,
      client_name: client.name,
    }));

    closeClientPicker();
  };

  const clearSelectedClient = () => {
    setForm(previous => ({
      ...previous,
      client_id: null,
      client_name: '',
    }));
  };

  // ====================================================
  // RETOUR
  // ====================================================

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)');
    }
  }, [router]);

  // ====================================================
  // CHARGEMENT FEEDBACKS
  // ====================================================

  const loadData = useCallback(async () => {
    try {
      setLoading(true);

      const result = await getFeedbacks(search);

      setItems(result);
    } catch (error) {
      console.error('Erreur chargement feedbacks:', error);

      Alert.alert(
        'Erreur',
        'Impossible de charger les feedbacks.'
      );
    } finally {
      setLoading(false);
    }
  }, [search]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  // ====================================================
  // MODIFICATION DES CHAMPS
  // ====================================================

  const updateField = (
    field: keyof FeedbackInput,
    value: string | number | null
  ) => {
    setForm(previous => ({
      ...previous,
      [field]: value,
    }));
  };

  // ====================================================
  // NOUVEAU FEEDBACK
  // ====================================================

  const openAddModal = () => {
    setEditingFeedback(null);

    setForm({
      ...EMPTY_FORM,
      feedback_date: today(),
      status: 'pending',
    });

    setModalVisible(true);
  };

  // ====================================================
  // MODIFICATION FEEDBACK
  // ====================================================

  const openEditModal = (item: FeedbackRecord) => {
    setEditingFeedback(item);

    setForm({
      client_id: item.client_id ?? null,
      feedback_date: item.feedback_date ?? today(),
      client_name: item.client_name ?? '',
      product_name: item.product_name ?? '',
      feedback: item.feedback ?? '',
      identified_problem: item.identified_problem ?? '',
      improvement_suggestion:
        item.improvement_suggestion ?? '',
      action_to_take: item.action_to_take ?? '',
      status: item.status ?? 'pending',
      observation: item.observation ?? '',
    });

    setModalVisible(true);
  };

  // ====================================================
  // FERMER LE FORMULAIRE
  // ====================================================

  const closeModal = () => {
    if (saving) return;

    setModalVisible(false);
    setEditingFeedback(null);

    setForm({
      ...EMPTY_FORM,
      feedback_date: today(),
    });
  };

  // ====================================================
  // ENREGISTRER
  // ====================================================

  const handleSave = async () => {
    if (!form.client_id || !form.client_name.trim()) {
      Alert.alert(
        'Client obligatoire',
        'Veuillez sélectionner un client enregistré dans la liste.'
      );
      return;
    }

    if (!form.feedback.trim()) {
      Alert.alert(
        'Champ obligatoire',
        'Veuillez saisir le retour client.'
      );
      return;
    }

    try {
      setSaving(true);

      const input: FeedbackInput = {
        ...form,

        client_id: form.client_id,
        client_name: form.client_name.trim(),
        product_name: form.product_name?.trim() ?? '',
        feedback: form.feedback.trim(),

        // Conservation des anciennes informations.
        identified_problem:
          form.identified_problem?.trim() ?? '',

        improvement_suggestion:
          form.improvement_suggestion?.trim() ?? '',

        action_to_take:
          form.action_to_take?.trim() ?? '',

        observation:
          form.observation?.trim() ?? '',

        // Date automatique.
        feedback_date:
          editingFeedback?.feedback_date ?? today(),

        status: form.status ?? 'pending',
      };

      if (editingFeedback) {
        await updateFeedback(editingFeedback.id, input);
      } else {
        await createFeedback(input);
      }

      const wasEditing = !!editingFeedback;

      setModalVisible(false);
      setEditingFeedback(null);

      setForm({
        ...EMPTY_FORM,
        feedback_date: today(),
      });

      await loadData();

      Alert.alert(
        'Succès',
        wasEditing
          ? 'Le feedback a été modifié.'
          : 'Le feedback a été enregistré.'
      );
    } catch (error) {
      console.error('Erreur enregistrement feedback:', error);

      Alert.alert(
        'Erreur',
        error instanceof Error
          ? error.message
          : 'Impossible d’enregistrer le feedback.'
      );
    } finally {
      setSaving(false);
    }
  };

  // ====================================================
  // CHANGEMENT RAPIDE DU STATUT
  // ====================================================

  const handleStatusChange = (
    item: FeedbackRecord,
    status: FeedbackStatus
  ) => {
    const selectedStatus = statusInfo(status);

    Alert.alert(
      'Modifier le statut',
      `Passer ce feedback à « ${selectedStatus.label} » ?`,
      [
        {
          text: 'Annuler',
          style: 'cancel',
        },
        {
          text: 'Confirmer',
          onPress: async () => {
            try {
              await updateFeedbackStatus(item.id, status);

              await loadData();
            } catch (error) {
              console.error('Erreur changement statut:', error);

              Alert.alert(
                'Erreur',
                'Impossible de modifier le statut.'
              );
            }
          },
        },
      ]
    );
  };

  // ====================================================
  // SUPPRESSION
  // ====================================================

  const handleDelete = (item: FeedbackRecord) => {
    Alert.alert(
      'Supprimer le feedback',
      `Voulez-vous vraiment supprimer le feedback de ${item.client_name} ?`,
      [
        {
          text: 'Annuler',
          style: 'cancel',
        },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteFeedback(item.id);
              await loadData();

              Alert.alert(
                'Succès',
                'Le feedback a été supprimé.'
              );
            } catch (error) {
              console.error('Erreur suppression:', error);

              Alert.alert(
                'Erreur',
                'Impossible de supprimer ce feedback.'
              );
            }
          },
        },
      ]
    );
  };

  // ====================================================
  // CHAMP INPUT
  // ====================================================

  const renderInput = (
    label: string,
    field: 'product_name' | 'feedback',
    placeholder: string,
    multiline = false,
    required = false
  ) => (
    <View style={styles.inputGroup}>
      <Text style={styles.label}>
        {label}
        {required ? ' *' : ''}
      </Text>

      <TextInput
        value={String(form[field] ?? '')}
        onChangeText={value => updateField(field, value)}
        placeholder={placeholder}
        placeholderTextColor={colors.textSecondary}
        style={[
          styles.input,
          multiline && styles.multilineInput,
        ]}
        multiline={multiline}
        numberOfLines={multiline ? 5 : 1}
        textAlignVertical={multiline ? 'top' : 'center'}
        autoCapitalize="sentences"
        editable={!saving}
      />
    </View>
  );

  // ====================================================
  // ANCIENNES INFORMATIONS
  // ====================================================

  const renderInfoBlock = (
    title: string,
    content?: string | null,
    variant: 'default' | 'action' = 'default'
  ) => {
    if (!content?.trim()) return null;

    return (
      <View
        style={[
          styles.infoBlock,
          variant === 'action' && styles.actionBlock,
        ]}
      >
        <Text
          style={[
            styles.infoTitle,
            variant === 'action' && styles.actionTitle,
          ]}
        >
          {title}
        </Text>

        <Text style={styles.detail}>
          {content}
        </Text>
      </View>
    );
  };

  // ====================================================
  // CARTE FEEDBACK
  // ====================================================

  const renderFeedback = ({
    item,
  }: {
    item: FeedbackRecord;
  }) => {
    const currentStatus = statusInfo(item.status, isDark);

    const initial =
      item.client_name?.trim().charAt(0).toUpperCase() || '?';

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {initial}
            </Text>
          </View>

          <View style={styles.clientInfo}>
            <Text style={styles.client} numberOfLines={1}>
              {item.client_name}
            </Text>

            <Text style={styles.date}>
              {formatDate(item.feedback_date)}
            </Text>
          </View>

          <View style={styles.actions}>
            <Pressable
              onPress={() => openEditModal(item)}
              style={styles.actionButton}
              accessibilityRole="button"
              accessibilityLabel={`Modifier le feedback de ${item.client_name}`}
            >
              <Ionicons
                name="create-outline"
                size={19}
                color="#3676C8"
              />
            </Pressable>

            <Pressable
              onPress={() => handleDelete(item)}
              style={styles.actionButton}
              accessibilityRole="button"
              accessibilityLabel={`Supprimer le feedback de ${item.client_name}`}
            >
              <Ionicons
                name="trash-outline"
                size={19}
                color={colors.danger}
              />
            </Pressable>
          </View>
        </View>

        {!!item.product_name && (
          <View style={styles.productContainer}>
            <Text style={styles.productLabel}>
              Produit concerné
            </Text>

            <Text style={styles.productText}>
              {item.product_name}
            </Text>
          </View>
        )}

        <View style={styles.separator} />

        <Text style={styles.sectionTitle}>
          Retour client
        </Text>

        <Text style={styles.feedbackText}>
          {item.feedback}
        </Text>

        {renderInfoBlock(
          'Problème identifié',
          item.identified_problem
        )}

        {renderInfoBlock(
          "Suggestion d'amélioration",
          item.improvement_suggestion
        )}

        {renderInfoBlock(
          'Action à prendre',
          item.action_to_take,
          'action'
        )}

        {renderInfoBlock(
          'Observation',
          item.observation
        )}

        <View style={styles.cardFooter}>
          <View
            style={[
              styles.statusBadge,
              {
                backgroundColor: currentStatus.background,
              },
            ]}
          >
            <View
              style={[
                styles.statusDot,
                {
                  backgroundColor: currentStatus.color,
                },
              ]}
            />

            <Text
              style={[
                styles.statusText,
                {
                  color: currentStatus.color,
                },
              ]}
            >
              {currentStatus.label}
            </Text>
          </View>

          <Pressable
            onPress={() => {
              Alert.alert(
                'Changer le statut',
                'Choisissez le nouveau statut :',
                [
                  ...STATUS_OPTIONS.map(status => ({
                    text: status.label,
                    onPress: () =>
                      handleStatusChange(item, status.value),
                  })),
                  {
                    text: 'Annuler',
                    style: 'cancel' as const,
                  },
                ]
              );
            }}
            style={styles.changeStatusButton}
          >
            <Text style={styles.changeStatus}>
              Modifier le statut
            </Text>
          </Pressable>
        </View>
      </View>
    );
  };

  // ====================================================
  // RENDER PRINCIPAL
  // ====================================================

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: insets.top + 12,
        },
      ]}
    >
      <Stack.Screen
        options={{
          title: 'Feedback & Prospection',
          headerShown: false,
        }}
      />

      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}

      />

      {/* HEADER */}
      <View style={styles.header}>
        <Pressable
          onPress={handleBack}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Retour"
          hitSlop={8}
        >
          <Ionicons
            name="arrow-back"
            size={23}
            color={colors.text}
          />
        </Pressable>

        <View style={styles.headerText}>
          <Text style={styles.eyebrow}>
            ESPACE CLIENTÈLE
          </Text>

          <Text style={styles.title}>
            Feedback & Prospection
          </Text>

          <Text style={styles.subtitle}>
            Suivi des retours et amélioration de vos services
          </Text>
        </View>

        <Pressable
          onPress={openAddModal}
          style={styles.addButton}
          accessibilityRole="button"
          accessibilityLabel="Ajouter un feedback"
        >
          <Ionicons
            name="add"
            size={22}
            color={colors.text}
          />

          <Text style={styles.addButtonText}>
            Ajouter
          </Text>
        </Pressable>
      </View>

      {/* RECHERCHE FEEDBACK */}
      <View style={styles.searchContainer}>
        <Ionicons
          name="search-outline"
          size={20}
          color={colors.textSecondary}
        />

        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Rechercher un client, produit..."
          placeholderTextColor={colors.textSecondary}
          style={styles.search}
          returnKeyType="search"
        />

        {!!search && (
          <Pressable
            onPress={() => setSearch('')}
            hitSlop={8}
          >
            <Ionicons
              name="close-circle"
              size={19}
              color={colors.textSecondary}
            />
          </Pressable>
        )}
      </View>

      {/* COMPTEUR */}
      <View style={styles.counter}>
        <View style={styles.counterMain}>
          <Text style={styles.counterLabel}>
            FEEDBACKS ENREGISTRÉS
          </Text>

          <Text style={styles.counterNumber}>
            {items.length}
          </Text>

          <Text style={styles.counterDescription}>
            {search.trim()
              ? 'Résultat(s) correspondant(s) à votre recherche'
              : 'Retours clients dans votre espace de gestion'}
          </Text>
        </View>

        <View style={styles.counterDecoration}>
          <Ionicons
            name="chatbubble-ellipses-outline"
            size={28}
            color={colors.text}
          />
        </View>
      </View>

      {/* TITRE LISTE */}
      <View style={styles.listHeading}>
        <View>
          <Text style={styles.listTitle}>
            Historique des retours
          </Text>

          <Text style={styles.listSubtitle}>
            Consultez et gérez les feedbacks
          </Text>
        </View>
      </View>

      {/* LISTE */}
      <FlatList
        data={items}
        keyExtractor={item => String(item.id)}
        renderItem={renderFeedback}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={loadData}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
        contentContainerStyle={[
          styles.listContent,
          {
            paddingBottom: Math.max(insets.bottom, 20) + 20,
          },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator
              size="large"
              color={colors.primary}
              style={{ marginTop: 45 }}
            />
          ) : (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIcon}>
                <Ionicons
                  name="chatbubble-ellipses-outline"
                  size={30}
                  color={colors.textSecondary}
                />
              </View>

              <Text style={styles.empty}>
                Aucun feedback enregistré
              </Text>

              <Text style={styles.emptyHint}>
                {search.trim()
                  ? 'Aucun résultat. Essayez une autre recherche.'
                  : 'Ajoutez un retour client pour commencer le suivi.'}
              </Text>

              {!search.trim() && (
                <Pressable
                  onPress={openAddModal}
                  style={styles.emptyAddButton}
                >
                  <Text style={styles.emptyAddText}>
                    Ajouter un feedback
                  </Text>
                </Pressable>
              )}
            </View>
          )
        }
      />

      {/* =================================================
          MODAL FORMULAIRE
      ================================================= */}

      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        statusBarTranslucent
        onRequestClose={closeModal}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View
            style={[
              styles.modalContent,
              {
                paddingBottom: Math.max(insets.bottom, 8),
              },
            ]}
          >
            <View style={styles.modalHeader}>
              <View style={styles.modalHeadingText}>
                <Text style={styles.modalTitle}>
                  {editingFeedback
                    ? 'Modifier le feedback'
                    : 'Nouveau feedback'}
                </Text>

                <Text style={styles.modalSubtitle}>
                  Saisissez les informations essentielles
                </Text>
              </View>

              <Pressable
                onPress={closeModal}
                disabled={saving}
                style={styles.closeButton}
              >
                <Ionicons
                  name="close"
                  size={22}
                  color={colors.text}
                />
              </Pressable>
            </View>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.formContent}
            >
              {/* DATE AUTOMATIQUE */}
              <View style={styles.dateInfo}>
                <Text style={styles.dateInfoLabel}>
                  DATE DU FEEDBACK
                </Text>

                <Text style={styles.dateInfoValue}>
                  {formatDate(
                    editingFeedback?.feedback_date ?? today()
                  )}
                </Text>
              </View>

              {/* CLIENT SEARCH SELECT */}
              <View style={styles.inputGroup}>
                <View style={styles.clientLabelRow}>
                  <Text style={styles.label}>
                    Client *
                  </Text>

                  {!!form.client_id && (
                    <Pressable
                      onPress={clearSelectedClient}
                      disabled={saving}
                      style={styles.clearClientButton}
                    >
                      <Ionicons
                        name="close-circle-outline"
                        size={15}
                        color={colors.danger}
                      />

                      <Text style={styles.clearClientText}>
                        Retirer
                      </Text>
                    </Pressable>
                  )}
                </View>

                <Pressable
                  onPress={openClientPicker}
                  disabled={saving}
                  style={[
                    styles.clientSelector,
                    !form.client_id && styles.clientSelectorEmpty,
                  ]}
                >
   

                  <View style={styles.clientSelectorInfo}>
                    {form.client_id ? (
                      <>
                        <Text
                          style={styles.selectedClientName}
                          numberOfLines={1}
                        >
                          {form.client_name}
                        </Text>

                        <Text style={styles.selectedClientHint}>
                          Client enregistré
                        </Text>
                      </>
                    ) : (
                      <>
                        <Text style={styles.clientPlaceholder}>
                          Sélectionner un client
                        </Text>

                        <Text style={styles.selectedClientHint}>
                          Rechercher dans la liste des clients
                        </Text>
                      </>
                    )}
                  </View>

                  <Ionicons
                    name="chevron-down"
                    size={20}
                    color={colors.textSecondary}
                  />
                </Pressable>

                <Text style={styles.clientHelp}>
                  Seuls les clients déjà enregistrés peuvent être sélectionnés.
                </Text>
              </View>

              {/* PRODUIT */}
              {renderInput(
                'Produit concerné',
                'product_name',
                'Ex : Gâteau au chocolat'
              )}

              {/* RETOUR CLIENT */}
              {renderInput(
                'Retour client',
                'feedback',
                'Que dit le client ?',
                true,
                true
              )}

              {/* STATUT */}
              <View style={styles.statusInfo}>
                <Text style={styles.statusInfoLabel}>
                  STATUT DU SUIVI
                </Text>

                <View
                  style={[
                    styles.statusBadge,
                    {
                      backgroundColor:
                        statusInfo(form.status, isDark).background,
                      alignSelf: 'flex-start',
                      marginTop: 9,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.statusDot,
                      {
                        backgroundColor:
                          statusInfo(form.status, isDark).color,
                      },
                    ]}
                  />

                  <Text
                    style={[
                      styles.statusText,
                      {
                        color: statusInfo(form.status, isDark).color,
                      },
                    ]}
                  >
                    {statusInfo(form.status, isDark).label}
                  </Text>
                </View>

                <Text style={styles.statusInfoHint}>
                  Le statut peut être modifié depuis la carte du feedback.
                </Text>
              </View>

              {/* BOUTONS */}
              <View style={styles.formActions}>
                <Pressable
                  onPress={closeModal}
                  disabled={saving}
                  style={styles.cancelButton}
                >
                  <Text style={styles.cancelText}>
                    Annuler
                  </Text>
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
                    <ActivityIndicator color={colors.text} />
                  ) : (
                    <Text style={styles.saveText}>
                      {editingFeedback
                        ? 'Enregistrer les modifications'
                        : 'Enregistrer'}
                    </Text>
                  )}
                </Pressable>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* =================================================
          MODAL RECHERCHE CLIENT
      ================================================= */}

      <Modal
        visible={clientPickerVisible}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={closeClientPicker}
      >
        <View style={styles.pickerOverlay}>
          <View
            style={[
              styles.pickerContent,
              {
                paddingBottom: Math.max(insets.bottom, 12),
              },
            ]}
          >
            {/* HEADER */}
            <View style={styles.pickerHeader}>
              <View style={styles.pickerHeading}>
                <Text style={styles.pickerTitle}>
                  Choisir un client
                </Text>

                <Text style={styles.pickerSubtitle}>
                  Sélectionnez un client enregistré
                </Text>
              </View>

              <Pressable
                onPress={closeClientPicker}
                style={styles.closeButton}
              >
                <Ionicons
                  name="close"
                  size={22}
                  color={colors.text}
                />
              </Pressable>
            </View>

            {/* RECHERCHE CLIENT */}
            <View style={styles.clientSearchContainer}>
              <Ionicons
                name="search-outline"
                size={20}
                color={colors.textSecondary}
              />

              <TextInput
                value={clientSearch}
                onChangeText={setClientSearch}
                placeholder="Nom, téléphone ou email..."
                placeholderTextColor={colors.textSecondary}
                style={styles.clientSearchInput}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="search"
              />

              {!!clientSearch && (
                <Pressable
                  onPress={() => setClientSearch('')}
                  hitSlop={8}
                >
                  <Ionicons
                    name="close-circle"
                    size={19}
                    color={colors.textSecondary}
                  />
                </Pressable>
              )}
            </View>

            {/* COMPTEUR CLIENTS */}
            <View style={styles.clientCountRow}>
              <Text style={styles.clientCountText}>
                {filteredClients.length} client(s)
              </Text>

              <Pressable
                onPress={loadClients}
                disabled={clientsLoading}
                style={styles.refreshClientsButton}
              >
                <Ionicons
                  name="refresh-outline"
                  size={15}
                  color={colors.primary}
                />

                <Text style={styles.refreshClientsText}>
                  Actualiser
                </Text>
              </Pressable>
            </View>

            {/* LISTE CLIENTS */}
            {clientsLoading && clients.length === 0 ? (
              <View style={styles.pickerLoading}>
                <ActivityIndicator
                  size="large"
                  color={colors.primary}
                />

                <Text style={styles.pickerLoadingText}>
                  Chargement des clients...
                </Text>
              </View>
            ) : (
              <FlatList
                data={filteredClients}
                keyExtractor={client => String(client.id)}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.clientListContent}
                renderItem={({ item: client }) => {
                  const selected =
                    form.client_id === client.id;

                  const initial =
                    client.name?.trim().charAt(0).toUpperCase() || '?';

                  return (
                    <Pressable
                      onPress={() => selectClient(client)}
                      style={[
                        styles.clientRow,
                        selected && styles.clientRowSelected,
                      ]}
                    >
                      <View style={styles.clientRowAvatar}>
                        <Text style={styles.clientRowAvatarText}>
                          {initial}
                        </Text>
                      </View>

                      <View style={styles.clientRowInfo}>
                        <Text
                          style={styles.clientRowName}
                          numberOfLines={1}
                        >
                          {client.name}
                        </Text>

                        {!!client.phone && (
                          <View style={styles.clientMetaRow}>
                            <Text
                              style={styles.clientMetaText}
                              numberOfLines={1}
                            >
                              {client.phone}
                            </Text>
                          </View>
                        )}

                        {!!client.email && (
                          <View style={styles.clientMetaRow}>
                            <Text
                              style={styles.clientMetaText}
                              numberOfLines={1}
                            >
                              {client.email}
                            </Text>
                          </View>
                        )}
                      </View>

                      {selected ? (
                        <Ionicons
                          name="checkmark-circle"
                          size={23}
                          color={colors.primary}
                        />
                      ) : (
                        <Ionicons
                          name="chevron-forward"
                          size={18}
                          color={colors.textSecondary}
                        />
                      )}
                    </Pressable>
                  );
                }}
                ListEmptyComponent={
                  <View style={styles.clientEmpty}>
                    <View style={styles.clientEmptyIcon}>
                      <Ionicons
                        name="people-outline"
                        size={29}
                        color={colors.textSecondary}
                      />
                    </View>

                    <Text style={styles.clientEmptyTitle}>
                      {clientSearch.trim()
                        ? 'Aucun client trouvé'
                        : 'Aucun client enregistré'}
                    </Text>

                    <Text style={styles.clientEmptyHint}>
                      {clientSearch.trim()
                        ? 'Essayez avec un autre nom, téléphone ou email.'
                        : 'Ajoutez d’abord un client dans le module Clients.'}
                    </Text>
                  </View>
                }
              />
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ======================================================
// DYNAMIC THEME STYLES
// ======================================================

function createStyles(colors: any, isDark: boolean) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
      paddingHorizontal: 20,
    },

    // HEADER
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 20,
    },

    backButton: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 10,
    },

    headerText: {
      flex: 1,
      marginRight: 8,
    },

    eyebrow: {
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 1.2,
      color: colors.primary,
      marginBottom: 6,
    },

    title: {
      fontSize: 19,
      fontWeight: '900',
      color: colors.text,
    },

    subtitle: {
      color: colors.textSecondary,
      marginTop: 6,
      fontSize: 11,
      lineHeight: 16,
    },

    addButton: {
      backgroundColor: colors.primary,
      paddingHorizontal: 11,
      paddingVertical: 12,
      borderRadius: 12,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 3,
    },

    addButtonText: {
      fontWeight: '800',
      fontSize: 12,
      color: colors.text,
    },

    // RECHERCHE FEEDBACK
    searchContainer: {
      height: 51,
      backgroundColor: colors.input,
      borderRadius: 13,
      paddingHorizontal: 15,
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 15,
    },

    search: {
      flex: 1,
      marginLeft: 10,
      color: colors.text,
      fontSize: 14,
    },

    // COMPTEUR
    counter: {
      backgroundColor: isDark ? '#302812' : '#FFF9E8',
      borderRadius: 16,
      padding: 17,
      marginBottom: 19,
      borderWidth: 1,
      borderColor: isDark ? '#67521A' : '#F1E2B5',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },

    counterMain: {
      flex: 1,
    },

    counterLabel: {
      fontSize: 10,
      fontWeight: '900',
      letterSpacing: 0.8,
      color: isDark ? '#F4C542' : '#8B711E',
    },

    counterNumber: {
      fontSize: 30,
      fontWeight: '900',
      color: colors.text,
      marginTop: 4,
    },

    counterDescription: {
      fontSize: 12,
      color: isDark ? '#D0C8B0' : '#777777',
      marginTop: 3,
      lineHeight: 17,
    },

    counterDecoration: {
      width: 52,
      height: 52,
      borderRadius: 15,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      marginLeft: 12,
    },

    // LISTE
    listHeading: {
      marginBottom: 12,
    },

    listTitle: {
      fontSize: 17,
      fontWeight: '900',
      color: colors.text,
    },

    listSubtitle: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 4,
    },

    listContent: {
      paddingBottom: 35,
      flexGrow: 1,
    },

    // CARTE
    card: {
      backgroundColor: colors.card,
      borderRadius: 16,
      padding: 16,
      marginBottom: 13,
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: isDark ? 0 : 0.035,
      shadowRadius: 5,
      elevation: isDark ? 0 : 2,
    },

    cardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
    },

    avatar: {
      width: 44,
      height: 44,
      borderRadius: 13,
      backgroundColor: isDark ? '#3A321C' : '#FFF2C8',
      alignItems: 'center',
      justifyContent: 'center',
    },

    avatarText: {
      fontSize: 19,
      fontWeight: '900',
      color: colors.text,
    },

    clientInfo: {
      flex: 1,
      marginLeft: 12,
    },

    client: {
      fontSize: 15,
      fontWeight: '900',
      color: colors.text,
    },

    date: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 5,
    },

    actions: {
      flexDirection: 'row',
      alignItems: 'center',
      marginLeft: 5,
    },

    actionButton: {
      width: 35,
      height: 35,
      borderRadius: 10,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
      marginLeft: 5,
    },

    // PRODUIT
    productContainer: {
      backgroundColor: colors.surface,
      padding: 11,
      borderRadius: 10,
      marginTop: 14,
    },

    productLabel: {
      color: colors.textSecondary,
      fontSize: 11,
      fontWeight: '700',
    },

    productText: {
      color: colors.text,
      fontSize: 13,
      fontWeight: '700',
      marginTop: 4,
    },

    separator: {
      height: 1,
      backgroundColor: colors.border,
      marginTop: 15,
      marginBottom: 3,
    },

    sectionTitle: {
      fontSize: 13,
      fontWeight: '900',
      color: colors.text,
      marginTop: 12,
      marginBottom: 5,
    },

    feedbackText: {
      color: colors.text,
      fontSize: 14,
      lineHeight: 21,
    },

    detail: {
      color: colors.textSecondary,
      fontSize: 13,
      lineHeight: 20,
      marginTop: 4,
    },

    infoBlock: {
      backgroundColor: colors.surface,
      borderRadius: 11,
      padding: 12,
      marginTop: 11,
    },

    infoTitle: {
      fontWeight: '800',
      color: colors.text,
      fontSize: 12,
    },

    actionBlock: {
      backgroundColor: isDark ? '#17263A' : '#EDF3FF',
    },

    actionTitle: {
      color: isDark ? '#8AB8FF' : '#2765B0',
    },

    // STATUT
    cardFooter: {
      borderTopWidth: 1,
      borderTopColor: colors.border,
      marginTop: 15,
      paddingTop: 13,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: 10,
    },

    statusBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 11,
      paddingVertical: 8,
      borderRadius: 9,
    },

    statusDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
      marginRight: 7,
    },

    statusText: {
      fontSize: 12,
      fontWeight: '800',
    },

    changeStatusButton: {
      paddingVertical: 7,
      paddingHorizontal: 5,
    },

    changeStatus: {
      color: isDark ? '#8AB8FF' : '#3676C8',
      fontSize: 12,
      fontWeight: '800',
    },

    // ÉTAT VIDE
    emptyContainer: {
      alignItems: 'center',
      marginTop: 45,
      paddingHorizontal: 20,
    },

    emptyIcon: {
      width: 66,
      height: 66,
      borderRadius: 20,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },

    empty: {
      textAlign: 'center',
      color: colors.text,
      fontSize: 16,
      fontWeight: '800',
      marginTop: 16,
    },

    emptyHint: {
      textAlign: 'center',
      color: colors.textSecondary,
      fontSize: 13,
      marginTop: 8,
      lineHeight: 20,
    },

    emptyAddButton: {
      backgroundColor: colors.primary,
      paddingHorizontal: 18,
      paddingVertical: 12,
      borderRadius: 11,
      marginTop: 17,
    },

    emptyAddText: {
      color: colors.text,
      fontWeight: '800',
      fontSize: 13,
    },

    // MODAL FORMULAIRE
    modalOverlay: {
      flex: 1,
      backgroundColor: colors.overlay,
      justifyContent: 'flex-end',
    },

    modalContent: {
      backgroundColor: colors.background,
      borderTopLeftRadius: 25,
      borderTopRightRadius: 25,
      maxHeight: '90%',
      paddingTop: 20,
      overflow: 'hidden',
    },

    modalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 20,
      paddingBottom: 17,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },

    modalHeadingText: {
      flex: 1,
      marginRight: 10,
    },

    modalTitle: {
      fontSize: 20,
      fontWeight: '900',
      color: colors.text,
    },

    modalSubtitle: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 5,
    },

    closeButton: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },

    formContent: {
      paddingHorizontal: 20,
      paddingTop: 17,
      paddingBottom: 30,
    },

    // DATE
    dateInfo: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      padding: 13,
      marginBottom: 20,
      borderWidth: 1,
      borderColor: colors.border,
    },

    dateInfoLabel: {
      fontSize: 10,
      fontWeight: '900',
      letterSpacing: 0.8,
      color: colors.textSecondary,
    },

    dateInfoValue: {
      fontSize: 15,
      fontWeight: '800',
      color: colors.text,
      marginTop: 5,
    },

    // INPUTS
    inputGroup: {
      marginBottom: 17,
    },

    label: {
      fontSize: 13,
      fontWeight: '800',
      color: colors.text,
      marginBottom: 8,
    },

    input: {
      backgroundColor: colors.input,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 13,
      fontSize: 14,
      color: colors.text,
      minHeight: 49,
    },

    multilineInput: {
      minHeight: 125,
      paddingTop: 13,
      lineHeight: 21,
    },

    // CLIENT SELECTOR
    clientLabelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },

    clientSelector: {
      minHeight: 68,
      borderRadius: 13,
      backgroundColor: colors.input,
      borderWidth: 1,
      borderColor: colors.primary,
      paddingHorizontal: 12,
      paddingVertical: 10,
      flexDirection: 'row',
      alignItems: 'center',
    },

    clientSelectorEmpty: {
      borderColor: colors.border,
      borderStyle: 'dashed',
    },

    clientSelectorIcon: {
      width: 42,
      height: 42,
      borderRadius: 12,
      backgroundColor: isDark ? '#3A321C' : '#FFF2C8',
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 11,
    },

    clientSelectorInfo: {
      flex: 1,
      marginRight: 8,
    },

    selectedClientName: {
      color: colors.text,
      fontSize: 14,
      fontWeight: '900',
    },

    selectedClientHint: {
      color: colors.textSecondary,
      fontSize: 11,
      marginTop: 4,
    },

    clientPlaceholder: {
      color: colors.textSecondary,
      fontSize: 14,
      fontWeight: '700',
    },

    clientHelp: {
      color: colors.textSecondary,
      fontSize: 11,
      lineHeight: 16,
      marginTop: 7,
    },

    clearClientButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingBottom: 8,
    },

    clearClientText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.danger,
    },

    // STATUT INFORMATION
    statusInfo: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      padding: 14,
      marginTop: 2,
      marginBottom: 15,
      borderWidth: 1,
      borderColor: colors.border,
    },

    statusInfoLabel: {
      fontSize: 10,
      fontWeight: '900',
      letterSpacing: 0.8,
      color: colors.textSecondary,
    },

    statusInfoHint: {
      fontSize: 11,
      lineHeight: 17,
      color: colors.textSecondary,
      marginTop: 9,
    },

    // ACTIONS FORMULAIRE
    formActions: {
      flexDirection: 'row',
      marginTop: 10,
      gap: 10,
    },

    cancelButton: {
      flex: 1,
      height: 51,
      borderRadius: 12,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: colors.border,
    },

    cancelText: {
      fontSize: 14,
      fontWeight: '800',
      color: colors.text,
    },

    saveButton: {
      flex: 1.7,
      minHeight: 51,
      paddingHorizontal: 10,
      borderRadius: 12,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },

    saveText: {
      fontSize: 13,
      fontWeight: '900',
      color: colors.text,
      textAlign: 'center',
    },

    disabledButton: {
      opacity: 0.6,
    },

    // MODAL CLIENT PICKER
    pickerOverlay: {
      flex: 1,
      backgroundColor: colors.overlay,
      justifyContent: 'flex-end',
    },

    pickerContent: {
      height: '82%',
      backgroundColor: colors.background,
      borderTopLeftRadius: 25,
      borderTopRightRadius: 25,
      paddingTop: 20,
      paddingHorizontal: 18,
      overflow: 'hidden',
    },

    pickerHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingBottom: 16,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },

    pickerHeading: {
      flex: 1,
      marginRight: 10,
    },

    pickerTitle: {
      color: colors.text,
      fontSize: 20,
      fontWeight: '900',
    },

    pickerSubtitle: {
      color: colors.textSecondary,
      fontSize: 12,
      marginTop: 5,
    },

    clientSearchContainer: {
      height: 50,
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.input,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 13,
      marginTop: 17,
    },

    clientSearchInput: {
      flex: 1,
      marginLeft: 9,
      color: colors.text,
      fontSize: 13,
      paddingVertical: 0,
    },

    clientCountRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 15,
      marginBottom: 10,
    },

    clientCountText: {
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: '700',
    },

    refreshClientsButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingVertical: 5,
      paddingHorizontal: 7,
    },

    refreshClientsText: {
      color: colors.primary,
      fontSize: 11,
      fontWeight: '800',
    },

    clientListContent: {
      paddingBottom: 20,
      flexGrow: 1,
    },

    clientRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 13,
      padding: 12,
      marginBottom: 9,
    },

    clientRowSelected: {
      borderColor: colors.primary,
      backgroundColor: isDark ? '#302812' : '#FFF9E8',
    },

    clientRowAvatar: {
      width: 43,
      height: 43,
      borderRadius: 13,
      backgroundColor: isDark ? '#3A321C' : '#FFF2C8',
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 11,
    },

    clientRowAvatarText: {
      color: colors.text,
      fontSize: 18,
      fontWeight: '900',
    },

    clientRowInfo: {
      flex: 1,
      marginRight: 8,
    },

    clientRowName: {
      color: colors.text,
      fontSize: 14,
      fontWeight: '900',
      marginBottom: 5,
    },

    clientMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 3,
      gap: 6,
    },

    clientMetaText: {
      color: colors.textSecondary,
      fontSize: 11,
      flex: 1,
    },

    pickerLoading: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },

    pickerLoadingText: {
      color: colors.textSecondary,
      fontSize: 13,
      marginTop: 12,
    },

    clientEmpty: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 25,
      paddingTop: 55,
    },

    clientEmptyIcon: {
      width: 65,
      height: 65,
      borderRadius: 20,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },

    clientEmptyTitle: {
      color: colors.text,
      fontSize: 15,
      fontWeight: '900',
      marginTop: 15,
      textAlign: 'center',
    },

    clientEmptyHint: {
      color: colors.textSecondary,
      fontSize: 12,
      lineHeight: 19,
      marginTop: 7,
      textAlign: 'center',
    },
  });
}

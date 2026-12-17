import React, {
  useCallback,
  useMemo,
  useState,
} from 'react';

import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  RefreshControl,
  Pressable,
  Modal,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
  StatusBar,
} from 'react-native';

import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  getClients,
  createClient,
  updateClient,
  deleteClient,
  ClientRecord,
  ClientInput,
} from '../../services';

import { useTheme } from '../../contexts/ThemeContext';

// ======================================================
// EMPTY FORM
// ======================================================

const EMPTY_FORM: ClientInput = {
  name: '',
  phone: '',
  email: '',
  address: '',
  information: '',
  recommendations: '',
  observation: '',
};

// ======================================================
// DATE HELPERS
// ======================================================

const pad = (value: number) =>
  String(value).padStart(2, '0');

const toDateString = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

const formatDate = (date: Date) =>
  `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;

const parseDate = (value?: string | null): Date | null => {
  if (!value) return null;

  const match = String(value).match(
    /^(\d{4})-(\d{2})-(\d{2})/,
  );

  if (match) {
    const date = new Date(
      Number(match[1]),
      Number(match[2]) - 1,
      Number(match[3]),
    );

    if (
      date.getFullYear() === Number(match[1]) &&
      date.getMonth() === Number(match[2]) - 1 &&
      date.getDate() === Number(match[3])
    ) {
      return date;
    }
  }

  const parsed = new Date(value);

  return Number.isNaN(parsed.getTime())
    ? null
    : new Date(
        parsed.getFullYear(),
        parsed.getMonth(),
        parsed.getDate(),
      );
};

const getClientDate = (client: ClientRecord): Date | null => {
  const record = client as ClientRecord & {
    created_at?: string;
    createdAt?: string;
    date_creation?: string;
    date?: string;
  };

  return parseDate(
    record.created_at ??
    record.createdAt ??
    record.date_creation ??
    record.date,
  );
};

const isSameDate = (date: Date | null, selected: string) => {
  return Boolean(date && selected && toDateString(date) === selected);
};

const MONTHS = [
  'Janvier',
  'Février',
  'Mars',
  'Avril',
  'Mai',
  'Juin',
  'Juillet',
  'Août',
  'Septembre',
  'Octobre',
  'Novembre',
  'Décembre',
];

const WEEK_DAYS = [
  'Lun',
  'Mar',
  'Mer',
  'Jeu',
  'Ven',
  'Sam',
  'Dim',
];

// ======================================================
// CLIENT SCREEN
// ======================================================

export default function ClientsScreen() {
  const { colors, isDark } = useTheme();

  // SAFE AREA
  const insets = useSafeAreaInsets();

  // ====================================================
  // THEME
  // ====================================================

  const C = useMemo(() => ({
    background: colors.background,
    surface: colors.surface,
    card: colors.card,
    primary: colors.primary,
    text: colors.text,
    muted: colors.textSecondary,
    border: colors.border,
    danger: colors.danger,
    green: colors.success,
    blue: '#3676C8',
    warning: colors.warning,
    inputBackground: colors.input,
    overlay: colors.overlay,

    lightYellow: isDark ? '#30280F' : '#FFF9E8',
    lightGreen: isDark ? '#14291D' : '#EAF5ED',
    lightBlue: isDark ? '#15243A' : '#EAF1FC',
    lightRed: isDark ? '#321919' : '#FCEEEE',

    extraBackground: isDark ? '#1C1C1C' : '#F8F7F3',
    divider: isDark ? '#292929' : '#F0F0F0',
    emptyBackground: isDark ? '#252525' : '#EEEEEA',
    yellowBorder: isDark ? '#65521B' : '#F1D77F',
    yellowText: isDark ? '#F4D77A' : '#927000',

    solidYellowBackground: isDark ? '#3B321D' : '#F8D96B',
    solidYellowBorder: isDark ? '#67521A' : '#D4A400',
    textOnYellow: isDark ? '#E3D8B7' : '#4A3E1F',
  }), [colors, isDark]);

  const styles = useMemo(
    () => createStyles(C),
    [C],
  );

  // ====================================================
  // STATES
  // ====================================================

  const [items, setItems] = useState<ClientRecord[]>([]);
  const [search, setSearch] = useState('');

  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [modalVisible, setModalVisible] = useState(false);

  const [editingClient, setEditingClient] =
    useState<ClientRecord | null>(null);

  const [form, setForm] = useState<ClientInput>({
    ...EMPTY_FORM,
  });

  // ====================================================
  // DATE FILTER STATES
  // ====================================================

  const [dateModalVisible, setDateModalVisible] = useState(false);
  const [selectedDate, setSelectedDate] = useState('');

  const [calendarMonth, setCalendarMonth] = useState(
    new Date().getMonth(),
  );

  const [calendarYear, setCalendarYear] = useState(
    new Date().getFullYear(),
  );

  // ====================================================
  // LOAD CLIENTS
  // ====================================================

  const loadData = useCallback(async () => {
    try {
      setLoading(true);

      const result = await getClients(search);

      setItems(result);
    } catch (error) {
      console.error('Erreur chargement clients:', error);

      Alert.alert(
        'Erreur',
        'Impossible de charger les clients.',
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  // ====================================================
  // REFRESH
  // ====================================================

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData();
  }, [loadData]);

  // ====================================================
  // FILTER CLIENTS
  // ====================================================

  const filteredItems = useMemo(() => {
    if (!selectedDate) return items;

    return items.filter(item =>
      isSameDate(getClientDate(item), selectedDate),
    );
  }, [items, selectedDate]);

  const totalClients = filteredItems.length;
  const hasDateFilter = Boolean(selectedDate);

  // ====================================================
  // OPEN DATE MODAL
  // ====================================================

  const openDateModal = () => {
    const reference = parseDate(selectedDate) ?? new Date();
    setCalendarMonth(reference.getMonth());
    setCalendarYear(reference.getFullYear());
    setDateModalVisible(true);
  };

  // ====================================================
  // CALENDAR DAYS
  // ====================================================

  const calendarDays = useMemo(() => {
    const firstDay = new Date(
      calendarYear,
      calendarMonth,
      1,
    ).getDay();

    const offset = (firstDay + 6) % 7;

    const daysInMonth = new Date(
      calendarYear,
      calendarMonth + 1,
      0,
    ).getDate();

    const result: (number | null)[] = [];

    for (let i = 0; i < offset; i++) result.push(null);
    for (let day = 1; day <= daysInMonth; day++) result.push(day);

    return result;
  }, [calendarMonth, calendarYear]);

  // ====================================================
  // CHANGE MONTH
  // ====================================================

  const changeMonth = (direction: number) => {
    const date = new Date(
      calendarYear,
      calendarMonth + direction,
      1,
    );

    setCalendarMonth(date.getMonth());
    setCalendarYear(date.getFullYear());
  };

  // ====================================================
  // SELECT DATE — APPLY IMMEDIATELY
  // ====================================================

  const selectCalendarDate = (day: number) => {
    const selected = new Date(calendarYear, calendarMonth, day);
    setSelectedDate(toDateString(selected));
    setDateModalVisible(false);
  };

  // ====================================================
  // TODAY — APPLY IMMEDIATELY
  // ====================================================

  const selectToday = () => {
    const today = new Date();
    setSelectedDate(toDateString(today));
    setCalendarMonth(today.getMonth());
    setCalendarYear(today.getFullYear());
    setDateModalVisible(false);
  };

  // ====================================================
  // RESET DATE FILTER
  // ====================================================

  const resetDateFilter = () => {
    setSelectedDate('');
    setDateModalVisible(false);
  };

  // ====================================================
  // FORM
  // ====================================================

  const updateField = (
    field: keyof ClientInput,
    value: string,
  ) => {
    setForm(previous => ({
      ...previous,
      [field]: value,
    }));
  };

  const openAddModal = () => {
    setEditingClient(null);
    setForm({ ...EMPTY_FORM });
    setModalVisible(true);
  };

  const openEditModal = (client: ClientRecord) => {
    setEditingClient(client);

    setForm({
      name: client.name ?? '',
      phone: client.phone ?? '',
      email: client.email ?? '',
      address: client.address ?? '',
      information: client.information ?? '',
      recommendations: client.recommendations ?? '',
      observation: client.observation ?? '',
    });

    setModalVisible(true);
  };

  const closeModal = () => {
    if (saving) return;

    setModalVisible(false);
    setEditingClient(null);
    setForm({ ...EMPTY_FORM });
  };

  // ====================================================
  // SAVE CLIENT
  // ====================================================

  const handleSave = async () => {
    if (!form.name.trim()) {
      Alert.alert(
        'Champ obligatoire',
        'Veuillez saisir le nom du client.',
      );
      return;
    }

    if (saving) return;

    try {
      setSaving(true);

   const data: ClientInput = {
  ...form,
  name: (form.name ?? '').trim(),
  phone: (form.phone ?? '').trim(),
  email: (form.email ?? '').trim(),
  address: (form.address ?? '').trim(),
  information: (form.information ?? '').trim(),
  recommendations: (form.recommendations ?? '').trim(),
  observation: (form.observation ?? '').trim(),
};

      const isEditing = Boolean(editingClient);

      if (editingClient) {
        await updateClient(editingClient.id, data);
      } else {
        await createClient(data);
      }

      setModalVisible(false);
      setEditingClient(null);
      setForm({ ...EMPTY_FORM });

      await loadData();

      Alert.alert(
        isEditing
          ? 'Modification réussie'
          : 'Enregistrement réussi',
        isEditing
          ? 'Les informations du client ont été mises à jour.'
          : 'Le nouveau client a été ajouté.',
      );
    } catch (error) {
      console.error('Erreur enregistrement client:', error);

      Alert.alert(
        'Erreur',
        error instanceof Error
          ? error.message
          : 'Impossible d’enregistrer le client.',
      );
    } finally {
      setSaving(false);
    }
  };

  // ====================================================
  // DELETE CLIENT
  // ====================================================

  const handleDelete = (client: ClientRecord) => {
    Alert.alert(
      'Supprimer le client',
      `Voulez-vous vraiment supprimer ${client.name} ?`,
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
              await deleteClient(client.id);
              await loadData();

              Alert.alert(
                'Suppression réussie',
                'Le client a été supprimé.',
              );
            } catch (error) {
              console.error(
                'Erreur suppression client:',
                error,
              );

              Alert.alert(
                'Erreur',
                'Impossible de supprimer ce client.',
              );
            }
          },
        },
      ],
    );
  };

  // ====================================================
  // FORM INPUT
  // ====================================================

  const renderInput = (
    label: string,
    field: keyof ClientInput,
    placeholder: string,
    multiline = false,
    keyboardType:
      | 'default'
      | 'phone-pad'
      | 'email-address' = 'default',
  ) => (
    <View style={styles.inputGroup}>
      <Text style={styles.label}>{label}</Text>

      <TextInput
        value={String(form[field] ?? '')}
        onChangeText={value => updateField(field, value)}
        placeholder={placeholder}
        placeholderTextColor={C.muted}
        style={[
          styles.input,
          multiline && styles.multilineInput,
        ]}
        multiline={multiline}
        numberOfLines={multiline ? 4 : 1}
        keyboardType={keyboardType}
        autoCapitalize={
          keyboardType === 'email-address'
            ? 'none'
            : 'sentences'
        }
        textAlignVertical={multiline ? 'top' : 'center'}
        editable={!saving}
      />
    </View>
  );

  // ====================================================
  // CLIENT CARD
  // ====================================================

  const renderClient = ({
    item,
  }: {
    item: ClientRecord;
  }) => {
    const firstLetter =
      item.name?.trim().charAt(0).toUpperCase() || '?';

    const clientDate = getClientDate(item);

    return (
      <View style={styles.clientCard}>
        <View style={styles.clientHeader}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {firstLetter}
            </Text>
          </View>

          <View style={styles.clientMain}>
            <Text style={styles.name} numberOfLines={2}>
              {item.name}
            </Text>

            <Text style={styles.clientCaption}>
              {clientDate
                ? `Enregistré le ${formatDate(clientDate)}`
                : 'Client enregistré'}
            </Text>
          </View>

          <View style={styles.actions}>
            <Pressable
              onPress={() => openEditModal(item)}
              style={styles.editButton}
              accessibilityRole="button"
              accessibilityLabel={`Modifier ${item.name}`}
            >
              <Ionicons
                name="create-outline"
                size={19}
                color={C.blue}
              />
            </Pressable>

            <Pressable
              onPress={() => handleDelete(item)}
              style={styles.deleteButton}
              accessibilityRole="button"
              accessibilityLabel={`Supprimer ${item.name}`}
            >
              <Ionicons
                name="trash-outline"
                size={19}
                color={C.danger}
              />
            </Pressable>
          </View>
        </View>

        {!!item.phone && (
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Téléphone</Text>
            <Text style={styles.detail}>{item.phone}</Text>
          </View>
        )}

        {!!item.email && (
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Email</Text>
            <Text style={styles.detail}>{item.email}</Text>
          </View>
        )}

        {!!item.address && (
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Adresse</Text>
            <Text style={styles.detail}>{item.address}</Text>
          </View>
        )}

        {!!item.information && (
          <View style={styles.extraInfo}>
            <Text style={styles.extraTitle}>Informations</Text>
            <Text style={styles.extraText}>
              {item.information}
            </Text>
          </View>
        )}

        {!!item.recommendations && (
          <View style={styles.extraInfo}>
            <Text style={styles.extraTitle}>Recommandations</Text>
            <Text style={styles.extraText}>
              {item.recommendations}
            </Text>
          </View>
        )}

        {!!item.observation && (
          <View style={styles.extraInfo}>
            <Text style={styles.extraTitle}>Observation</Text>
            <Text style={styles.extraText}>
              {item.observation}
            </Text>
          </View>
        )}
      </View>
    );
  };

  // ====================================================
  // MAIN RENDER
  // ====================================================

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
  
      />

      {/* HEADER */}

      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + 12,
          },
        ]}
      >
        <View style={styles.headerText}>
          <Text style={styles.eyebrow}>
            ESPACE DE GESTION
          </Text>

          <Text style={styles.title}>Clients</Text>

          <Text style={styles.subtitle}>
            Gestion de votre clientèle
          </Text>
        </View>

        <Pressable
          onPress={openAddModal}
          style={styles.addButton}
          accessibilityRole="button"
          accessibilityLabel="Ajouter un client"
        >
          <Ionicons name="add" size={22} color="#171717" />

          <Text style={styles.addButtonText}>
            Ajouter
          </Text>
        </Pressable>
      </View>

      {/* SEARCH + CALENDAR */}

      <View style={styles.searchRow}>
        <View style={styles.searchContainer}>
          <Ionicons
            name="search-outline"
            size={20}
            color={C.muted}
          />

          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Rechercher un client..."
            placeholderTextColor={C.muted}
            style={styles.search}
            returnKeyType="search"
          />

          {search.length > 0 && (
            <Pressable
              onPress={() => setSearch('')}
              hitSlop={10}
            >
              <Ionicons
                name="close-circle"
                size={19}
                color={C.muted}
              />
            </Pressable>
          )}

          <Pressable
            onPress={openDateModal}
            style={[
              styles.calendarIconButton,
              hasDateFilter && styles.calendarIconButtonActive,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Filtrer par date"
            hitSlop={6}
          >
            <Ionicons
              name="calendar-outline"
              size={20}
              color={hasDateFilter ? '#171717' : C.text}
            />

            {hasDateFilter && (
              <View style={styles.filterDot} />
            )}
          </Pressable>
        </View>
      </View>

      {/* ACTIVE DATE FILTER */}

      {hasDateFilter && (
        <View style={styles.activeDateRow}>
          <View style={styles.activeDateBadge}>
            <Ionicons
              name="calendar"
              size={13}
              color={C.yellowText}
            />

            <Text style={styles.activeDateText}>
              Date filtrée : {formatDate(parseDate(selectedDate)!)}
            </Text>

            <Pressable
              onPress={() => setSelectedDate('')}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Effacer le filtre de date"
            >
              <Ionicons
                name="close-circle"
                size={15}
                color={C.yellowText}
              />
            </Pressable>
          </View>
        </View>
      )}

      {/* STATISTICS */}

      <View style={styles.statsSection}>
        <View style={styles.sectionHeading}>
          <View>
            <Text style={styles.statsTitle}>
              Vue d’ensemble
            </Text>

            <Text style={styles.statsCaption}>
              {hasDateFilter
                ? 'Résultats selon la date sélectionnée'
                : search.trim()
                  ? 'Résultats de votre recherche'
                  : 'Résumé de la clientèle'}
            </Text>
          </View>
        </View>

        <View style={styles.totalStatCard}>
          <Text style={styles.totalStatLabel}>
            CLIENTS AFFICHÉS
          </Text>

          <Text style={styles.totalStatValue}>
            {totalClients}
          </Text>

          <Text style={styles.totalStatDescription}>
            {hasDateFilter || search.trim()
              ? 'Résultat des filtres actifs'
              : 'Total enregistré'}
          </Text>
        </View>
      </View>

      {/* CLIENT LIST */}

      <FlatList
        data={filteredItems}
        keyExtractor={item => String(item.id)}
        renderItem={renderClient}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[C.primary]}
            tintColor={C.primary}
          />
        }
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={styles.listHeading}>
            <View>
              <Text style={styles.listTitle}>
                Liste des clients
              </Text>

              <Text style={styles.listSubtitle}>
                {filteredItems.length} client(s)
              </Text>
            </View>
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator
              size="large"
              color={C.primary}
              style={styles.loader}
            />
          ) : (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyDecoration}>
                <Ionicons
                  name="people-outline"
                  size={36}
                  color={C.muted}
                />
              </View>

              <Text style={styles.empty}>
                Aucun client trouvé.
              </Text>

              <Text style={styles.emptyHint}>
                {hasDateFilter
                  ? 'Aucun client ne correspond à cette date.'
                  : search.trim()
                    ? 'Essayez avec un autre nom ou numéro de téléphone.'
                    : 'Ajoutez votre premier client avec le bouton Ajouter.'}
              </Text>
            </View>
          )
        }
      />

      {/* =================================================
          DATE FILTER MODAL
      ================================================= */}

      <Modal
        visible={dateModalVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setDateModalVisible(false)}
      >
        <View style={styles.calendarOverlay}>
          <View style={styles.calendarModal}>
            <View style={styles.calendarHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.calendarEyebrow}>
                  FILTRE PERSONNALISÉ
                </Text>

                <Text style={styles.calendarTitle}>
                  Choisir une date
                </Text>

                <Text style={styles.calendarSubtitle}>
                  La sélection applique automatiquement le filtre.
                </Text>
              </View>

              <Pressable
                onPress={() => setDateModalVisible(false)}
                style={styles.closeButton}
              >
                <Ionicons name="close" size={22} color={C.text} />
              </Pressable>
            </View>

            <View style={styles.monthNavigation}>
              <Pressable
                onPress={() => changeMonth(-1)}
                style={styles.monthArrow}
              >
                <Ionicons name="chevron-back" size={22} color={C.text} />
              </Pressable>

              <Text style={styles.monthTitle}>
                {MONTHS[calendarMonth]} {calendarYear}
              </Text>

              <Pressable
                onPress={() => changeMonth(1)}
                style={styles.monthArrow}
              >
                <Ionicons name="chevron-forward" size={22} color={C.text} />
              </Pressable>
            </View>

            <View style={styles.weekDays}>
              {WEEK_DAYS.map(day => (
                <View key={day} style={styles.weekDayCell}>
                  <Text style={styles.weekDayText}>{day}</Text>
                </View>
              ))}
            </View>

            <View style={styles.calendarGrid}>
              {calendarDays.map((day, index) => {
                if (day === null) {
                  return (
                    <View
                      key={`empty-${index}`}
                      style={styles.calendarDay}
                    />
                  );
                }

                const value = toDateString(
                  new Date(calendarYear, calendarMonth, day),
                );
                const isSelected = value === selectedDate;
                const isToday = value === toDateString(new Date());

                return (
                  <Pressable
                    key={value}
                    onPress={() => selectCalendarDate(day)}
                    style={[
                      styles.calendarDay,
                      isSelected && styles.selectedCalendarDay,
                      isToday && !isSelected && styles.todayCalendarDay,
                    ]}
                  >
                    <Text
                      style={[
                        styles.calendarDayText,
                        isSelected && styles.selectedCalendarDayText,
                        isToday && !isSelected && styles.todayCalendarDayText,
                      ]}
                    >
                      {day}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.calendarFooter}>
              <Pressable
                onPress={resetDateFilter}
                style={styles.calendarResetButton}
              >
                <Text style={styles.calendarResetText}>Réinitialiser</Text>
              </Pressable>

              <Pressable
                onPress={selectToday}
                style={styles.todayButton}
              >
                <Text style={styles.todayButtonText}>Aujourd'hui</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* =================================================
          CLIENT FORM MODAL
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
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderText}>
                <Text style={styles.modalTitle}>
                  {editingClient
                    ? 'Modifier le client'
                    : 'Nouveau client'}
                </Text>

                <Text style={styles.modalSubtitle}>
                  Complétez les informations du client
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
                  color={C.text}
                />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.formContent}
            >
              <View style={styles.requiredNotice}>
                <Text style={styles.requiredText}>
                  * Champs obligatoires
                </Text>
              </View>

              {renderInput(
                'Nom du client *',
                'name',
                'Nom du client',
              )}

              {renderInput(
                'Téléphone',
                'phone',
                'Téléphone',
                false,
                'phone-pad',
              )}

              {renderInput(
                'Adresse email',
                'email',
                'Adresse email',
                false,
                'email-address',
              )}

              {renderInput(
                'Adresse',
                'address',
                'Adresse du client',
              )}

              {renderInput(
                'Informations',
                'information',
                'Informations complémentaires...',
                true,
              )}

              {renderInput(
                'Recommandations',
                'recommendations',
                'Recommandations concernant le client...',
                true,
              )}

              {renderInput(
                'Observation',
                'observation',
                'Ajouter une observation...',
                true,
              )}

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
                    <ActivityIndicator color="#171717" />
                  ) : (
                    <Text style={styles.saveText}>
                      {editingClient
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
    </View>
  );
}

// ======================================================
// DYNAMIC STYLES — LIGHT / DARK THEME
// ======================================================

function createStyles(C: {
  background: string;
  surface: string;
  card: string;
  primary: string;
  text: string;
  muted: string;
  border: string;
  danger: string;
  green: string;
  blue: string;
  warning: string;
  inputBackground: string;
  overlay: string;
  lightYellow: string;
  lightGreen: string;
  lightBlue: string;
  lightRed: string;
  extraBackground: string;
  divider: string;
  emptyBackground: string;
  yellowBorder: string;
  yellowText: string;
  solidYellowBackground: string;
  solidYellowBorder: string;
  textOnYellow: string;
}) {
  return StyleSheet.create({
    // MAIN

    container: {
      flex: 1,
      backgroundColor: C.background,
      paddingHorizontal: 20,
    },

    // HEADER

    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 20,
    },

    headerText: {
      flex: 1,
    },

    eyebrow: {
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 1.3,
      color: C.primary,
      marginBottom: 5,
    },

    title: {
      fontSize: 26,
      fontWeight: '900',
      color: C.text,
    },

    subtitle: {
      color: C.muted,
      marginTop: 4,
      fontSize: 13,
    },

    addButton: {
      backgroundColor: C.primary,
      paddingHorizontal: 15,
      paddingVertical: 12,
      borderRadius: 13,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
      marginLeft: 10,
    },

    addButtonText: {
      fontWeight: '800',
      fontSize: 13,
      color: '#171717',
    },

    // SEARCH + CALENDAR

    searchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 12,
    },

    searchContainer: {
      flex: 1,
      height: 51,
      backgroundColor: C.inputBackground,
      borderRadius: 14,
      paddingHorizontal: 12,
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: C.border,
    },

    search: {
      flex: 1,
      marginLeft: 10,
      color: C.text,
      fontSize: 14,
      height: '100%',
    },

    calendarIconButton: {
      width: 34,
      height: 34,
      marginLeft: 6,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },

    calendarIconButtonActive: {
      backgroundColor: C.solidYellowBackground,
    },

    filterDot: {
      position: 'absolute',
      top: 7,
      right: 7,
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: C.danger,
      borderWidth: 1,
      borderColor: C.solidYellowBackground,
    },

    activeDateRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 12,
    },

    activeDateBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      backgroundColor: C.lightYellow,
      borderColor: C.yellowBorder,
      borderWidth: 1,
      borderRadius: 9,
      paddingHorizontal: 10,
      paddingVertical: 7,
    },

    activeDateText: {
      fontSize: 11,
      fontWeight: '800',
      color: C.yellowText,
    },

    // STATISTICS

    statsSection: {
      marginBottom: 15,
    },

    sectionHeading: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 11,
    },

    statsTitle: {
      fontSize: 20,
      fontWeight: '900',
      color: C.text,
    },

    statsCaption: {
      fontSize: 12,
      color: C.muted,
      marginTop: 4,
    },

    totalStatCard: {
      backgroundColor: C.solidYellowBackground,
      borderColor: C.solidYellowBorder,
      borderRadius: 16,
      paddingVertical: 18,
      paddingHorizontal: 18,
      borderWidth: 1,
      minHeight: 110,
      justifyContent: 'space-between',
      shadowColor: '#000',
      shadowOpacity: 0.08,
      shadowOffset: { width: 0, height: 3 },
      shadowRadius: 6,
      elevation: 3,
    },

    totalStatLabel: {
      fontSize: 12,
      fontWeight: '800',
      color: C.textOnYellow,
      letterSpacing: 1.1,
    },

    totalStatValue: {
      fontSize: 30,
      fontWeight: '900',
      color: C.text,
      marginTop: 8,
    },

    totalStatDescription: {
      fontSize: 12,
      color: C.textOnYellow,
      marginTop: 6,
    },

    // LIST

    listContent: {
      paddingBottom: 35,
      flexGrow: 1,
    },

    listHeading: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: 5,
      marginBottom: 13,
    },

    listTitle: {
      fontSize: 20,
      fontWeight: '900',
      color: C.text,
    },

    listSubtitle: {
      fontSize: 12,
      color: C.muted,
      marginTop: 4,
    },

    // CLIENT CARD

    clientCard: {
      backgroundColor: C.card,
      padding: 16,
      borderRadius: 16,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: C.border,
      elevation: 2,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.04,
      shadowRadius: 5,
    },

    clientHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 13,
    },

    avatar: {
      width: 45,
      height: 45,
      borderRadius: 13,
      backgroundColor: C.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },

    avatarText: {
      fontSize: 20,
      fontWeight: '900',
      color: '#171717',
    },

    clientMain: {
      flex: 1,
      marginLeft: 12,
      marginRight: 5,
    },

    name: {
      fontSize: 16,
      fontWeight: '800',
      color: C.text,
    },

    clientCaption: {
      fontSize: 12,
      color: C.muted,
      marginTop: 4,
    },

    actions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },

    editButton: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: C.lightBlue,
      alignItems: 'center',
      justifyContent: 'center',
    },

    deleteButton: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: C.lightRed,
      alignItems: 'center',
      justifyContent: 'center',
    },

    // DETAILS

    detailRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      paddingVertical: 6,
      borderTopWidth: 1,
      borderTopColor: C.divider,
    },

    detailLabel: {
      width: 88,
      fontSize: 12,
      fontWeight: '700',
      color: C.muted,
    },

    detail: {
      flex: 1,
      fontSize: 13,
      color: C.text,
      lineHeight: 16,
    },

    // EXTRA INFORMATION

    extraInfo: {
      backgroundColor: C.extraBackground,
      borderRadius: 11,
      padding: 12,
      marginTop: 10,
    },

    extraTitle: {
      fontSize: 12,
      fontWeight: '800',
      color: C.text,
      marginBottom: 5,
    },

    extraText: {
      fontSize: 12,
      color: C.muted,
      lineHeight: 19,
    },

    // EMPTY

    loader: {
      marginTop: 45,
    },

    emptyContainer: {
      alignItems: 'center',
      marginTop: 45,
      paddingHorizontal: 20,
    },

    emptyDecoration: {
      width: 75,
      height: 75,
      borderRadius: 22,
      backgroundColor: C.emptyBackground,
      alignItems: 'center',
      justifyContent: 'center',
    },

    empty: {
      textAlign: 'center',
      color: C.text,
      fontSize: 16,
      fontWeight: '800',
      marginTop: 15,
    },

    emptyHint: {
      textAlign: 'center',
      color: C.muted,
      fontSize: 13,
      marginTop: 7,
      lineHeight: 20,
    },

    // CALENDAR MODAL

    calendarOverlay: {
      flex: 1,
      backgroundColor: C.overlay,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 20,
    },

    calendarModal: {
      width: '100%',
      maxWidth: 400,
      backgroundColor: C.background,
      borderRadius: 22,
      padding: 18,
      borderWidth: 1,
      borderColor: C.border,
    },

    calendarHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 18,
    },

    calendarEyebrow: {
      fontSize: 10,
      fontWeight: '800',
      color: C.primary,
      letterSpacing: 1,
      marginBottom: 5,
    },

    calendarSubtitle: {
      fontSize: 12,
      color: C.muted,
      marginTop: 5,
      lineHeight: 17,
    },

    calendarTitle: {
      fontSize: 20,
      fontWeight: '900',
      color: C.text,
    },

    dateFieldsRow: {
      flexDirection: 'row',
      gap: 10,
      marginBottom: 20,
    },

    dateField: {
      flex: 1,
      padding: 12,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: C.border,
      backgroundColor: C.card,
    },

    dateFieldActive: {
      borderColor: C.solidYellowBorder,
      backgroundColor: C.lightYellow,
    },

    dateFieldLabel: {
      fontSize: 9,
      fontWeight: '800',
      color: C.muted,
      marginBottom: 7,
    },

    dateFieldValue: {
      fontSize: 12,
      fontWeight: '800',
      color: C.text,
    },

    monthNavigation: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 16,
    },

    monthArrow: {
      width: 38,
      height: 38,
      borderRadius: 11,
      backgroundColor: C.card,
      borderWidth: 1,
      borderColor: C.border,
      alignItems: 'center',
      justifyContent: 'center',
    },

    monthTitle: {
      fontSize: 16,
      fontWeight: '900',
      color: C.text,
    },

    weekDays: {
      flexDirection: 'row',
      marginBottom: 8,
    },

    weekDayCell: {
      width: '14.2857%',
      alignItems: 'center',
      paddingVertical: 7,
    },

    weekDayText: {
      fontSize: 11,
      fontWeight: '800',
      color: C.muted,
    },

    calendarGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
    },

    calendarDay: {
      width: '14.2857%',
      aspectRatio: 1,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 12,
    },

    calendarDayText: {
      fontSize: 14,
      fontWeight: '600',
      color: C.text,
    },

    selectedCalendarDay: {
      backgroundColor: C.primary,
    },

    selectedCalendarDayText: {
      color: '#171717',
      fontWeight: '900',
    },

    todayCalendarDay: {
      borderWidth: 1.5,
      borderColor: C.primary,
    },

    todayCalendarDayText: {
      fontWeight: '900',
      color: C.primary,
    },

    calendarFooter: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 17,
    },

    calendarResetButton: {
      flex: 1,
      height: 43,
      borderRadius: 11,
      backgroundColor: C.extraBackground,
      borderWidth: 1,
      borderColor: C.border,
      alignItems: 'center',
      justifyContent: 'center',
    },

    calendarResetText: {
      fontSize: 12,
      fontWeight: '800',
      color: C.danger,
    },

    todayButton: {
      flex: 1,
      height: 43,
      borderRadius: 11,
      backgroundColor: C.lightYellow,
      borderWidth: 1,
      borderColor: C.yellowBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },

    todayButtonText: {
      fontSize: 12,
      fontWeight: '800',
      color: C.yellowText,
    },

    applyDateButton: {
      height: 49,
      borderRadius: 12,
      backgroundColor: C.primary,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      marginTop: 12,
    },

    applyDateText: {
      fontSize: 13,
      fontWeight: '900',
      color: '#171717',
    },

    // FORM MODAL

    modalOverlay: {
      flex: 1,
      backgroundColor: C.overlay,
      justifyContent: 'flex-end',
    },

    modalContent: {
      backgroundColor: C.background,
      borderTopLeftRadius: 25,
      borderTopRightRadius: 25,
      maxHeight: '92%',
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
      borderBottomColor: C.border,
      backgroundColor: C.surface,
    },

    modalHeaderText: {
      flex: 1,
    },

    modalTitle: {
      fontSize: 20,
      fontWeight: '900',
      color: C.text,
    },

    modalSubtitle: {
      fontSize: 12,
      color: C.muted,
      marginTop: 5,
    },

    closeButton: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: C.extraBackground,
      alignItems: 'center',
      justifyContent: 'center',
      marginLeft: 10,
    },

    formContent: {
      paddingHorizontal: 20,
      paddingTop: 17,
      paddingBottom: 35,
    },

    // REQUIRED

    requiredNotice: {
      backgroundColor: C.lightYellow,
      padding: 12,
      borderRadius: 10,
      marginBottom: 18,
      borderWidth: 1,
      borderColor: C.yellowBorder,
    },

    requiredText: {
      color: C.yellowText,
      fontSize: 12,
      fontWeight: '700',
    },

    // INPUTS

    inputGroup: {
      marginBottom: 16,
    },

    label: {
      fontSize: 13,
      fontWeight: '800',
      color: C.text,
      marginBottom: 8,
    },

    input: {
      backgroundColor: C.inputBackground,
      borderWidth: 1,
      borderColor: C.border,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 13,
      fontSize: 14,
      color: C.text,
      minHeight: 49,
    },

    multilineInput: {
      minHeight: 95,
      paddingTop: 13,
    },

    // FORM ACTIONS

    formActions: {
      flexDirection: 'row',
      marginTop: 12,
      gap: 10,
    },

    cancelButton: {
      flex: 1,
      height: 51,
      borderRadius: 13,
      backgroundColor: C.extraBackground,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: C.border,
    },

    cancelText: {
      fontSize: 14,
      fontWeight: '800',
      color: C.text,
    },

    saveButton: {
      flex: 1.6,
      minHeight: 51,
      borderRadius: 13,
      backgroundColor: C.primary,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 10,
    },

    saveText: {
      fontSize: 14,
      fontWeight: '900',
      color: '#171717',
      textAlign: 'center',
    },

    disabledButton: {
      opacity: 0.6,
    },
  });
}
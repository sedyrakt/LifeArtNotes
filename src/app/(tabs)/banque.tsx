
import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';

import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  BanqueInput,
  BanqueRecord,
  getBanqueOperations,
  createBanqueOperation,
  updateBanqueOperation,
  deleteBanqueOperation,
  getCurrentBankBalance,
} from '../../services/banque.service';

import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// =====================================================
// TYPES
// =====================================================

type OperationType = 'credit' | 'withdrawal';

// =====================================================
// HELPERS
// =====================================================

const getToday = () => {
  const date = new Date();

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
};

const toISODate = (date: Date) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');

const parseISODate = (value: string) => {
  if (!isValidDate(value)) return new Date();

  const [year, month, day] = value.split('-').map(Number);

  return new Date(year, month - 1, day);
};

const formatAmount = (amount: number) =>
  `${Number(amount || 0).toLocaleString('fr-FR')} Ar`;

const formatDate = (value: string) => {
  if (!value) return '';

  const parts = value.split('-');

  if (parts.length !== 3) return value;

  return `${parts[2]}/${parts[1]}/${parts[0]}`;
};

const isValidDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const [year, month, day] = value.split('-').map(Number);

  const date = new Date(year, month - 1, day);

  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
};

const emptyForm = (): BanqueInput => ({
  operation_date: getToday(),
  initial_balance: 0,
  credit_amount: 0,
  withdrawal_amount: 0,
  observation: '',
});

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

const WEEK_DAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

// =====================================================
// MAIN SCREEN
// =====================================================

export default function BanqueScreen() {
  const { colors, isDark } = useTheme();
const insets = useSafeAreaInsets();

  const C = useMemo(() => ({
    background: colors.background,
    surface: colors.surface,
    card: colors.card,
    primary: colors.primary,
    primaryDark: '#D6A900',
    text: colors.text,
    textSecondary: colors.textSecondary,
    border: colors.border,
    input: colors.input,
    success: colors.success,
    danger: colors.danger,
    warning: colors.warning,
    icon: colors.icon,
    blue: '#3676C8',
    editBackground: isDark ? '#15243A' : '#EAF1FC',
    overlay: colors.overlay,
    mutedBackground: isDark ? '#1C1C1C' : '#F1F2F4',
    creditBackground: isDark ? '#14291D' : '#E7F7ED',
    withdrawalBackground: isDark ? '#321919' : '#FFF0F0',
    yellowBackground: isDark ? '#3B321D' : '#F8D96B',
    yellowBorder: isDark ? '#67521A' : '#D4A400',
    textOnYellow: isDark ? '#E3D8B7' : '#4A3E1F',
    observationBackground: isDark ? '#1C1C1C' : '#F5F6FA',
    white: '#FFFFFF',
    black: '#171717',
  }), [colors, isDark]);

  const styles = useMemo(() => createStyles(C), [C]);

  // ===================================================
  // STATES
  // ===================================================

  const [records, setRecords] = useState<BanqueRecord[]>([]);
  const [balance, setBalance] = useState(0);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState('');

  // DATE FILTER — une seule date sélectionnée
  const [selectedDate, setSelectedDate] = useState('');

  const hasDateFilter = Boolean(selectedDate);

  // CALENDAR
  const [calendarVisible, setCalendarVisible] = useState(false);

  const [calendarMonth, setCalendarMonth] = useState(
    new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  );

  // FORM
  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const [operationType, setOperationType] =
    useState<OperationType>('credit');

  const [form, setForm] = useState<BanqueInput>(emptyForm());

  // ===================================================
  // LOAD DATABASE
  // ===================================================

  const loadData = useCallback(async () => {
    try {
      const [operations, currentBalance] = await Promise.all([
        getBanqueOperations(),
        getCurrentBankBalance(),
      ]);

      setRecords(operations);
      setBalance(currentBalance);
    } catch (error) {
      console.error('Banque loading error:', error);

      Alert.alert(
        'Erreur',
        error instanceof Error
          ? error.message
          : 'Impossible de charger les opérations bancaires.',
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadData();
  }, [loadData]);

  // ===================================================
  // CALENDAR FUNCTIONS
  // ===================================================

  const openCalendar = () => {
    const initialDate = isValidDate(selectedDate)
      ? parseISODate(selectedDate)
      : new Date();

    setCalendarMonth(
      new Date(initialDate.getFullYear(), initialDate.getMonth(), 1),
    );
    setCalendarVisible(true);
  };

  const closeCalendar = () => {
    setCalendarVisible(false);
  };

  const changeCalendarMonth = (direction: number) => {
    setCalendarMonth(previous =>
      new Date(
        previous.getFullYear(),
        previous.getMonth() + direction,
        1,
      ),
    );
  };

  // La sélection applique immédiatement le filtre et ferme le modal.
  const selectDate = (value: string) => {
    setSelectedDate(value);
    setCalendarVisible(false);
  };

  const selectCalendarDate = (day: number) => {
    const selected = new Date(
      calendarMonth.getFullYear(),
      calendarMonth.getMonth(),
      day,
    );
    selectDate(toISODate(selected));
  };

  const selectToday = () => {
    const today = getToday();
    const todayDate = parseISODate(today);

    setCalendarMonth(
      new Date(todayDate.getFullYear(), todayDate.getMonth(), 1),
    );
    selectDate(today);
  };

  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const offset = firstDay === 0 ? 6 : firstDay - 1;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const result: (number | null)[] = [];

    for (let i = 0; i < offset; i++) result.push(null);
    for (let day = 1; day <= daysInMonth; day++) result.push(day);

    return result;
  }, [calendarMonth]);

  const clearDateFilter = () => {
    setSelectedDate('');
  };

  // ===================================================

  // SEARCH + DATE FILTER
  // ===================================================

  const filteredRecords = useMemo(() => {
    const query = search.trim().toLowerCase();

    return records.filter(item => {
      const date = item.operation_date || '';
      const observation = item.observation || '';

      // DATE FILTER — correspondance exacte sur la date choisie
      if (selectedDate && date !== selectedDate) {
        return false;
      }

      // SEARCH
      if (!query) return true;

      return (
        date.toLowerCase().includes(query) ||
        formatDate(date).includes(query) ||
        observation.toLowerCase().includes(query) ||
        String(item.credit_amount ?? 0).includes(query) ||
        String(item.withdrawal_amount ?? 0).includes(query) ||
        String(item.remaining_balance ?? 0).includes(query)
      );
    });
  }, [records, search, selectedDate]);

  // ===================================================
  // FORM HELPERS
  // ===================================================

  const updateField = <K extends keyof BanqueInput>(
    key: K,
    value: BanqueInput[K],
  ) => {
    setForm(previous => ({
      ...previous,
      [key]: value,
    }));
  };

  const openCreateModal = (type: OperationType = 'credit') => {
    setEditingId(null);
    setOperationType(type);

    setForm({
      ...emptyForm(),
      initial_balance: records.length === 0 ? 0 : undefined,
    });

    setModalVisible(true);
  };

  const openEditModal = (item: BanqueRecord) => {
    setEditingId(item.id);

    setOperationType(
      Number(item.withdrawal_amount) > 0
        ? 'withdrawal'
        : 'credit',
    );

    setForm({
      operation_date: item.operation_date,
      initial_balance: Number(item.initial_balance ?? 0),
      credit_amount: Number(item.credit_amount ?? 0),
      withdrawal_amount: Number(item.withdrawal_amount ?? 0),
      observation: item.observation || '',
    });

    setModalVisible(true);
  };

  const closeModal = () => {
    if (saving) return;

    setModalVisible(false);
    setEditingId(null);
    setForm(emptyForm());
  };

  // ===================================================
  // VALIDATION
  // ===================================================

  const validateForm = () => {
    if (!form.operation_date?.trim()) {
      Alert.alert('Validation', 'Veuillez saisir la date.');
      return false;
    }

    if (!isValidDate(form.operation_date)) {
      Alert.alert(
        'Validation',
        'Date invalide. Format attendu : AAAA-MM-JJ.',
      );
      return false;
    }

    const amount =
      operationType === 'credit'
        ? Number(form.credit_amount)
        : Number(form.withdrawal_amount);

    if (!Number.isFinite(amount) || amount <= 0) {
      Alert.alert(
        'Validation',
        'Veuillez saisir un montant supérieur à zéro.',
      );
      return false;
    }

    if (editingId === null && records.length === 0) {
      const initial = Number(form.initial_balance ?? 0);

      if (!Number.isFinite(initial) || initial < 0) {
        Alert.alert(
          'Validation',
          'Le solde initial doit être positif ou nul.',
        );
        return false;
      }
    }

    return true;
  };

  // ===================================================
  // SAVE OPERATION
  // ===================================================

  const handleSave = async () => {
    if (saving || !validateForm()) return;

    const currentEditingId = editingId;

    try {
      setSaving(true);

      const payload: BanqueInput = {
        operation_date: form.operation_date,

        initial_balance:
          currentEditingId === null && records.length === 0
            ? Number(form.initial_balance ?? 0)
            : undefined,

        credit_amount:
          operationType === 'credit'
            ? Number(form.credit_amount)
            : 0,

        withdrawal_amount:
          operationType === 'withdrawal'
            ? Number(form.withdrawal_amount)
            : 0,

        observation: form.observation?.trim() || '',
      };

      if (currentEditingId !== null) {
        await updateBanqueOperation(currentEditingId, payload);
      } else {
        await createBanqueOperation(payload);
      }

      setModalVisible(false);
      setEditingId(null);
      setForm(emptyForm());

      await loadData();

      Alert.alert(
        'Succès',
        currentEditingId !== null
          ? 'Opération modifiée avec succès.'
          : 'Opération enregistrée avec succès.',
      );
    } catch (error) {
      console.error('Banque save error:', error);

      Alert.alert(
        'Erreur',
        error instanceof Error
          ? error.message
          : 'Impossible d’enregistrer cette opération.',
      );
    } finally {
      setSaving(false);
    }
  };

  // ===================================================
  // DELETE OPERATION
  // ===================================================

  const handleDelete = (item: BanqueRecord) => {
    Alert.alert(
      'Supprimer opération',
      'Voulez-vous vraiment supprimer cette opération ? Le solde des opérations suivantes sera recalculé.',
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
              await deleteBanqueOperation(item.id);
              await loadData();

              Alert.alert(
                'Succès',
                'Opération supprimée et soldes recalculés.',
              );
            } catch (error) {
              console.error('Banque delete error:', error);

              Alert.alert(
                'Erreur',
                error instanceof Error
                  ? error.message
                  : 'Impossible de supprimer cette opération.',
              );
            }
          },
        },
      ],
    );
  };

  // ===================================================
  // INPUT COMPONENT
  // ===================================================

  const renderInput = (
    label: string,
    value: string,
    onChangeText: (value: string) => void,
    placeholder: string,
    numeric = false,
  ) => (
    <View style={styles.inputGroup}>
      <Text style={styles.inputLabel}>{label}</Text>

      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={C.textSecondary}
        keyboardType={numeric ? 'numeric' : 'default'}
        editable={!saving}
      />
    </View>
  );

  // ===================================================
  // OPERATION CARD
  // ===================================================

  const renderRecord = ({ item }: { item: BanqueRecord }) => {
    const isWithdrawal = Number(item.withdrawal_amount) > 0;

    const amount = isWithdrawal
      ? Number(item.withdrawal_amount)
      : Number(item.credit_amount);

    return (
      <View style={styles.recordCard}>
        <View style={styles.recordTop}>
          <View
            style={[
              styles.operationIcon,
              isWithdrawal
                ? styles.withdrawalIcon
                : styles.creditIcon,
            ]}
          >
            <Text
              style={[
                styles.operationIconText,
                {
                  color: isWithdrawal ? C.danger : C.success,
                },
              ]}
            >
              {isWithdrawal ? '↗' : '↙'}
            </Text>
          </View>

          <View style={styles.recordInfo}>
            <Text style={styles.recordTitle}>
              {isWithdrawal ? 'Retrait bancaire' : 'Crédit bancaire'}
            </Text>

            <Text style={styles.recordDate}>
              {formatDate(item.operation_date)}
            </Text>
          </View>

          <View style={styles.recordRight}>
            <Text
              style={[
                styles.operationAmount,
                isWithdrawal ? styles.withdrawalText : styles.creditText,
              ]}
              numberOfLines={1}
            >
              {isWithdrawal ? '-' : '+'}
              {formatAmount(amount)}
            </Text>

            <View style={styles.recordActions}>
              <Pressable
                style={styles.editButton}
                onPress={() => openEditModal(item)}
                accessibilityRole="button"
                accessibilityLabel="Modifier l’opération"
                hitSlop={5}
              >
                <Ionicons name="create-outline" size={18} color={C.blue} />
              </Pressable>

              <Pressable
                style={styles.deleteButton}
                onPress={() => handleDelete(item)}
                accessibilityRole="button"
                accessibilityLabel="Supprimer l’opération"
                hitSlop={5}
              >
                <Ionicons name="trash-outline" size={18} color={C.danger} />
              </Pressable>
            </View>
          </View>
        </View>

        {item.observation ? (
          <View style={styles.observationBox}>
            <Text style={styles.observationText}>
              {item.observation}
            </Text>
          </View>
        ) : null}

        <View style={styles.balanceRow}>
          <Text style={styles.balanceLabel}>
            Solde après opération
          </Text>

          <Text style={styles.balanceValue}>
            {formatAmount(Number(item.remaining_balance))}
          </Text>
        </View>
      </View>
    );
  };

  // ===================================================
  // LIST HEADER
  // ===================================================

  const renderListHeader = () => (
    <View>
      {/* BALANCE CARD */}

      <View style={styles.balanceCard}>
        <Text style={styles.balanceCardLabel}>
          SOLDE BANCAIRE ACTUEL
        </Text>

        <Text style={styles.balanceCardAmount}>
          {formatAmount(balance)}
        </Text>

        <Text style={styles.balanceCardDescription}>
          Solde calculé automatiquement
        </Text>

        <View style={styles.balanceCardActions}>
          <Pressable
            style={[
              styles.balanceActionButton,
              styles.creditActionButton,
            ]}
            onPress={() => openCreateModal('credit')}
          >
            <Text style={styles.creditActionText}>
              ↓ Ajouter un crédit
            </Text>
          </Pressable>

          <Pressable
            style={[
              styles.balanceActionButton,
              styles.withdrawalActionButton,
            ]}
            onPress={() => openCreateModal('withdrawal')}
          >
            <Text style={styles.withdrawalActionText}>
              ↑ Ajouter un retrait
            </Text>
          </Pressable>
        </View>
      </View>

      {/* SEARCH + CALENDAR FILTER */}

      <View style={styles.searchContainer}>
        <Ionicons
          name="search-outline"
          size={21}
          color={C.textSecondary}
          style={{ marginRight: 9 }}
        />

        <TextInput
          style={styles.searchInput}
          placeholder="Rechercher une opération..."
          placeholderTextColor={C.textSecondary}
          value={search}
          onChangeText={setSearch}
        />

        {search.length > 0 && (
          <Pressable
            onPress={() => setSearch('')}
            hitSlop={8}
            style={styles.searchClearButton}
          >
            <Ionicons
              name="close-circle"
              size={20}
              color={C.textSecondary}
            />
          </Pressable>
        )}

        <Pressable
          style={[
            styles.calendarFilterButton,
            hasDateFilter && styles.calendarFilterButtonActive,
          ]}
          onPress={openCalendar}
          accessibilityRole="button"
          accessibilityLabel="Choisir une date"
          hitSlop={5}
        >
          <Ionicons
            name="calendar-outline"
            size={20}
            color={hasDateFilter ? C.black : C.primaryDark}
          />
          {hasDateFilter && <View style={styles.activeFilterDot} />}
        </Pressable>

        {hasDateFilter && (
          <Pressable
            style={styles.resetFilterButton}
            onPress={clearDateFilter}
            hitSlop={6}
            accessibilityLabel="Effacer le filtre de date"
          >
            <Ionicons
              name="close-circle-outline"
              size={19}
              color={C.danger}
            />
          </Pressable>
        )}
      </View>

      {hasDateFilter && (
        <Text style={styles.selectedDateCaption}>
          Date filtrée : {formatDate(selectedDate)}
        </Text>
      )}

      {/* SECTION TITLE */}

      <View style={styles.sectionHeader}>
        <View>
          <Text style={styles.sectionTitle}>
            Historique des opérations
          </Text>

          <Text style={styles.sectionSubtitle}>
            {filteredRecords.length} opération(s)
          </Text>
        </View>
      </View>
    </View>
  );

  // ===================================================
  // MAIN RENDER
  // ===================================================

  return (
    <View style={styles.container}>
      {/* HEADER */}

     <View
  style={[
    styles.header,
    {
      paddingTop:
        Math.max(
          insets.top,
          Platform.OS === 'android' ? 24 : 0,
        ) + 12,
    },
  ]}
>
  <View>
    <Text style={styles.headerSubtitle}>
      GESTION FINANCIÈRE
    </Text>

    <Text style={styles.headerTitle}>Banque</Text>
  </View>

  <View style={styles.headerIcon}>
    <Text style={styles.headerIconText}>₳</Text>
  </View>
</View>

      {/* HISTORY */}

      <FlatList
        data={filteredRecords}
        keyExtractor={item => String(item.id)}
        renderItem={renderRecord}
        ListHeaderComponent={renderListHeader}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[C.primaryDark]}
            tintColor={C.primary}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            {loading ? (
              <ActivityIndicator size="large" color={C.primary} />
            ) : (
              <>
                <Ionicons
                  name="file-tray-outline"
                  size={42}
                  color={C.textSecondary}
                />

                <Text style={styles.emptyTitle}>
                  {search || hasDateFilter
                    ? 'Aucun résultat'
                    : 'Aucune opération bancaire'}
                </Text>

                <Text style={styles.emptyText}>
                  {search || hasDateFilter
                    ? 'Aucune opération ne correspond aux filtres sélectionnés.'
                    : 'Enregistrez votre premier crédit ou retrait.'}
                </Text>

                {(search || hasDateFilter) && (
                  <Pressable
                    style={styles.emptyResetButton}
                    onPress={() => {
                      setSearch('');
                      clearDateFilter();
                    }}
                  >
                    <Text style={styles.emptyResetText}>
                      Effacer les filtres
                    </Text>
                  </Pressable>
                )}
              </>
            )}
          </View>
        }
      />

      {/* =================================================
          CALENDAR MODAL
      ================================================= */}

      <Modal
        visible={calendarVisible}
        transparent
        animationType="fade"
        onRequestClose={closeCalendar}
        statusBarTranslucent
      >
        <View style={styles.calendarOverlay}>
          <View style={styles.calendarModal}>
            {/* CALENDAR HEADER */}

            <View style={styles.calendarHeader}>
              <View>
                <Text style={styles.calendarModalTitle}>
                  Choisir une date
                </Text>

                <Text style={styles.calendarModalSubtitle}>
                  Sélectionnez une date pour filtrer les opérations
                </Text>
              </View>

              <Pressable
                style={styles.calendarCloseButton}
                onPress={closeCalendar}
              >
                <Ionicons name="close" size={22} color={C.text} />
              </Pressable>
            </View>

            {/* MONTH NAVIGATION */}

            <View style={styles.monthNavigation}>
              <Pressable
                style={styles.monthArrow}
                onPress={() => changeCalendarMonth(-1)}
              >
                <Ionicons
                  name="chevron-back"
                  size={21}
                  color={C.text}
                />
              </Pressable>

              <Text style={styles.monthTitle}>
                {MONTHS[calendarMonth.getMonth()]}{' '}
                {calendarMonth.getFullYear()}
              </Text>

              <Pressable
                style={styles.monthArrow}
                onPress={() => changeCalendarMonth(1)}
              >
                <Ionicons
                  name="chevron-forward"
                  size={21}
                  color={C.text}
                />
              </Pressable>
            </View>

            {/* WEEK DAYS */}

            <View style={styles.calendarGrid}>
              {WEEK_DAYS.map(day => (
                <View key={day} style={styles.calendarDayHeader}>
                  <Text style={styles.calendarDayHeaderText}>
                    {day}
                  </Text>
                </View>
              ))}
            </View>

            {/* DAYS */}

            <View style={styles.calendarGrid}>
              {calendarDays.map((day, index) => {
                if (day === null) {
                  return (
                    <View
                      key={`empty-${index}`}
                      style={styles.calendarDayCell}
                    />
                  );
                }

                const dateValue = toISODate(
                  new Date(
                    calendarMonth.getFullYear(),
                    calendarMonth.getMonth(),
                    day,
                  ),
                );

                const selected = dateValue === selectedDate;
                const today = dateValue === getToday();


                return (
                  <View
                    key={dateValue}
                    style={styles.calendarDayCell}
                  >
                    <Pressable
                      style={[
                        styles.calendarDayButton,
                        today && styles.calendarToday,
                        selected && styles.calendarSelectedDay,
                      ]}
                      onPress={() => selectCalendarDate(day)}
                    >
                      <Text
                        style={[
                          styles.calendarDayText,
                          today && styles.calendarTodayText,
                          selected && styles.calendarSelectedDayText,
                        ]}
                      >
                        {day}
                      </Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>

            {/* CALENDAR FOOTER */}

            <View style={styles.calendarFooter}>
              <Pressable
                style={styles.calendarTodayButton}
                onPress={selectToday}
              >
                <Text style={styles.calendarTodayButtonText}>
                  Aujourd'hui
                </Text>
              </Pressable>

              <Pressable
                style={styles.calendarCancelButton}
                onPress={closeCalendar}
              >
                <Text style={styles.calendarCancelText}>
                  Fermer
                </Text>
              </Pressable>
            </View>

            <Text style={styles.calendarHint}>
              Le filtre est appliqué automatiquement après sélection.
            </Text>
          </View>
        </View>
      </Modal>

      {/* =================================================
          FORM MODAL
      ================================================= */}

      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={closeModal}
        statusBarTranslucent
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalContainer}>
            {/* MODAL HEADER */}

            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>
                  {editingId !== null
                    ? 'Modifier opération'
                    : 'Nouvelle opération'}
                </Text>

                <Text style={styles.modalSubtitle}>
                  Enregistrement bancaire
                </Text>
              </View>

              <Pressable
                style={styles.closeButton}
                onPress={closeModal}
                disabled={saving}
              >
                <Ionicons name="close" size={22} color={C.text} />
              </Pressable>
            </View>

            {/* FORM */}

            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.formContent}
            >
              {renderInput(
                'Date de l’opération *',
                form.operation_date,
                value => updateField('operation_date', value),
                'AAAA-MM-JJ',
              )}

              {/* INITIAL BALANCE */}

              {editingId === null && records.length === 0 && (
                <View style={styles.initialBalanceBox}>
                  <Text style={styles.initialBalanceTitle}>
                    Compte initial
                  </Text>

                  <Text style={styles.initialBalanceDescription}>
                    Solde disponible avant cette première opération.
                  </Text>

                  {renderInput(
                    'Montant initial (Ar)',
                    String(form.initial_balance ?? ''),
                    value =>
                      updateField(
                        'initial_balance',
                        value === '' ? 0 : Number(value),
                      ),
                    'Ex : 500000',
                    true,
                  )}
                </View>
              )}

              {/* OPERATION TYPE */}

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>
                  Type d’opération *
                </Text>

                <View style={styles.typeOptions}>
                  <Pressable
                    style={[
                      styles.typeOption,
                      operationType === 'credit' &&
                        styles.creditOptionSelected,
                    ]}
                    onPress={() => {
                      setOperationType('credit');

                      setForm(previous => ({
                        ...previous,
                        withdrawal_amount: 0,
                      }));
                    }}
                  >
                    <Text
                      style={[
                        styles.typeOptionText,
                        operationType === 'credit' &&
                          styles.creditSelectedText,
                      ]}
                    >
                      ↓ Crédit
                    </Text>
                  </Pressable>

                  <Pressable
                    style={[
                      styles.typeOption,
                      operationType === 'withdrawal' &&
                        styles.withdrawalOptionSelected,
                    ]}
                    onPress={() => {
                      setOperationType('withdrawal');

                      setForm(previous => ({
                        ...previous,
                        credit_amount: 0,
                      }));
                    }}
                  >
                    <Text
                      style={[
                        styles.typeOptionText,
                        operationType === 'withdrawal' &&
                          styles.withdrawalSelectedText,
                      ]}
                    >
                      ↑ Retrait
                    </Text>
                  </Pressable>
                </View>
              </View>

              {/* AMOUNT */}

              {operationType === 'credit'
                ? renderInput(
                    'Montant crédit (Ar)',
                    String(form.credit_amount || ''),
                    value =>
                      updateField(
                        'credit_amount',
                        value === '' ? 0 : Number(value),
                      ),
                    'Montant crédit',
                    true,
                  )
                : renderInput(
                    'Montant retrait (Ar) *',
                    String(form.withdrawal_amount || ''),
                    value =>
                      updateField(
                        'withdrawal_amount',
                        value === '' ? 0 : Number(value),
                      ),
                    'Ex : 50000',
                    true,
                  )}

              {/* OBSERVATION */}

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Observation</Text>

                <TextInput
                  style={styles.textarea}
                  value={form.observation || ''}
                  onChangeText={value =>
                    updateField('observation', value)
                  }
                  placeholder={
                    operationType === 'withdrawal'
                      ? 'Ex : Retrait pour achat de fournitures...'
                      : 'Ajouter une remarque...'
                  }
                  placeholderTextColor={C.textSecondary}
                  multiline
                  textAlignVertical="top"
                  editable={!saving}
                />
              </View>

              {/* SAVE */}

              <Pressable
                style={[
                  styles.saveButton,
                  saving && { opacity: 0.6 },
                ]}
                onPress={handleSave}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color="#171717" />
                ) : (
                  <Text style={styles.saveButtonText}>
                    {editingId !== null
                      ? 'Enregistrer les modifications'
                      : 'Enregistrer l’opération'}
                  </Text>
                )}
              </Pressable>

              <Pressable
                style={styles.cancelButton}
                onPress={closeModal}
                disabled={saving}
              >
                <Text style={styles.cancelButtonText}>
                  Annuler
                </Text>
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

// =====================================================
// DYNAMIC STYLES — LIGHT / DARK
// =====================================================

function createStyles(C: {
  background: string;
  surface: string;
  card: string;
  primary: string;
  primaryDark: string;
  text: string;
  textSecondary: string;
  border: string;
  input: string;
  success: string;
  danger: string;
  warning: string;
  icon: string;
  blue: string;
  editBackground: string;
  overlay: string;
  mutedBackground: string;
  creditBackground: string;
  withdrawalBackground: string;
  yellowBackground: string;
  yellowBorder: string;
  textOnYellow: string;
  observationBackground: string;
  white: string;
  black: string;
}) {
  return StyleSheet.create({
    // MAIN
    container: {
      flex: 1,
      backgroundColor: C.background,
    },

header: {
  backgroundColor: C.surface,
  paddingHorizontal: 20,
  paddingBottom: 18,
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  borderBottomWidth: 1,
  borderBottomColor: C.border,
},

    headerSubtitle: {
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 1.5,
      color: C.primaryDark,
    },

    headerTitle: {
      fontSize: 26,
      fontWeight: '800',
      color: C.text,
      marginTop: 4,
    },

    headerIcon: {
      width: 45,
      height: 45,
      borderRadius: 14,
      backgroundColor: C.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },

    headerIconText: {
      fontSize: 25,
      fontWeight: '900',
      color: C.black,
    },

    // LIST
    listContent: {
      paddingHorizontal: 16,
      paddingBottom: 35,
      flexGrow: 1,
    },

    // BALANCE CARD
    balanceCard: {
      backgroundColor: C.yellowBackground,
      borderRadius: 18,
      padding: 21,
      marginTop: 18,
      marginBottom: 17,
      borderWidth: 1,
      borderColor: C.yellowBorder,
    },

    balanceCardLabel: {
      color: C.textOnYellow,
      fontSize: 12,
      fontWeight: '800',
      letterSpacing: 1.2,
    },

    balanceCardAmount: {
      fontSize: 30,
      fontWeight: '900',
      color: C.text,
      marginTop: 13,
    },

    balanceCardDescription: {
      color: C.textOnYellow,
      fontSize: 13,
      marginTop: 6,
    },

    balanceCardActions: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 18,
    },

    balanceActionButton: {
      flex: 1,
      minHeight: 45,
      borderRadius: 11,
      paddingHorizontal: 8,
      paddingVertical: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },

    creditActionButton: {
      backgroundColor: C.primary,
      borderWidth: 1,
      borderColor: C.textOnYellow,
    },

    withdrawalActionButton: {
      backgroundColor: C.withdrawalBackground,
      borderWidth: 1,
      borderColor: C.danger,
    },

    creditActionText: {
      color: C.black,
      fontSize: 14,
      fontWeight: '900',
    },

    withdrawalActionText: {
      color: C.danger,
      fontSize: 14,
      fontWeight: '900',
    },

    // SEARCH
    searchContainer: {
      height: 50,
      backgroundColor: C.input,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: C.border,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 14,
    },

    searchInput: {
      flex: 1,
      fontSize: 14,
      color: C.text,
    },

    searchClearButton: {
      marginRight: 8,
      alignItems: 'center',
      justifyContent: 'center',
    },

    selectedDateCaption: {
      color: C.textSecondary,
      fontSize: 11,
      fontWeight: '700',
      marginTop: 7,
      marginLeft: 3,
    },

    // COMPACT DATE FILTER
    filterHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 19,
      marginBottom: 5,
      minHeight: 43,
    },

    filterDescription: {
      flex: 1,
      marginRight: 10,
    },

    filterTitle: {
      fontSize: 14,
      fontWeight: '900',
      color: C.text,
    },

    filterSubtitle: {
      fontSize: 12,
      color: C.textSecondary,
      marginTop: 4,
    },

    filterActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },

    resetFilterButton: {
      width: 34,
      height: 34,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: C.withdrawalBackground,
    },

    calendarFilterButton: {
      width: 38,
      height: 38,
      borderRadius: 10,
      backgroundColor: C.card,
      borderWidth: 1,
      borderColor: C.border,
      alignItems: 'center',
      justifyContent: 'center',
    },

    calendarFilterButtonActive: {
      backgroundColor: C.primary,
      borderColor: C.primary,
    },

    activeFilterDot: {
      position: 'absolute',
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: C.danger,
      top: 5,
      right: 5,
    },

    selectedPeriodContainer: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      marginTop: 7,
    },

    selectedDateItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: 9,
      backgroundColor: C.yellowBackground,
    },

    selectedDateText: {
      fontSize: 11,
      fontWeight: '800',
      color: C.textOnYellow,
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
      maxWidth: 390,
      backgroundColor: C.surface,
      borderRadius: 20,
      padding: 17,
      borderWidth: 1,
      borderColor: C.border,
    },

    calendarHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 15,
    },

    calendarModalTitle: {
      fontSize: 19,
      fontWeight: '900',
      color: C.text,
    },

    calendarModalSubtitle: {
      fontSize: 12,
      color: C.textSecondary,
      marginTop: 4,
    },

    calendarCloseButton: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: C.mutedBackground,
      alignItems: 'center',
      justifyContent: 'center',
    },

    calendarTargetRow: {
      flexDirection: 'row',
      gap: 8,
      marginBottom: 16,
    },

    calendarTargetButton: {
      flex: 1,
      minHeight: 40,
      paddingHorizontal: 8,
      borderRadius: 9,
      backgroundColor: C.input,
      borderWidth: 1,
      borderColor: C.border,
      alignItems: 'center',
      justifyContent: 'center',
    },

    calendarTargetButtonActive: {
      backgroundColor: C.yellowBackground,
      borderColor: C.yellowBorder,
    },

    calendarTargetText: {
      fontSize: 11,
      fontWeight: '700',
      color: C.textSecondary,
    },

    calendarTargetTextActive: {
      color: C.textOnYellow,
      fontWeight: '900',
    },

    monthNavigation: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 17,
    },

    monthArrow: {
      width: 38,
      height: 38,
      borderRadius: 11,
      backgroundColor: C.input,
      alignItems: 'center',
      justifyContent: 'center',
    },

    monthTitle: {
      fontSize: 17,
      fontWeight: '900',
      color: C.text,
    },

    calendarGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
    },

    calendarDayHeader: {
      width: '14.2857%',
      height: 34,
      alignItems: 'center',
      justifyContent: 'center',
    },

    calendarDayHeaderText: {
      fontSize: 11,
      fontWeight: '800',
      color: C.textSecondary,
    },

    calendarDayCell: {
      width: '14.2857%',
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },

    calendarDayButton: {
      width: 36,
      height: 36,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },

    calendarDayText: {
      fontSize: 13,
      fontWeight: '600',
      color: C.text,
    },

    calendarToday: {
      borderWidth: 1,
      borderColor: C.primaryDark,
    },

    calendarTodayText: {
      color: C.primaryDark,
      fontWeight: '900',
    },

    calendarBetweenDay: {
      backgroundColor: C.yellowBackground,
    },

    calendarSelectedDay: {
      backgroundColor: C.primary,
      borderColor: C.primary,
    },

    calendarSelectedDayText: {
      color: C.black,
      fontWeight: '900',
    },

    calendarFooter: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: 17,
      paddingTop: 14,
      borderTopWidth: 1,
      borderTopColor: C.border,
    },

    calendarTodayButton: {
      backgroundColor: C.primary,
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 10,
    },

    calendarTodayButtonText: {
      color: C.black,
      fontSize: 12,
      fontWeight: '900',
    },

    calendarCancelButton: {
      paddingHorizontal: 15,
      paddingVertical: 10,
    },

    calendarCancelText: {
      color: C.textSecondary,
      fontSize: 13,
      fontWeight: '800',
    },

    calendarHint: {
      fontSize: 10,
      color: C.textSecondary,
      textAlign: 'center',
      marginTop: 12,
    },

    // SECTION
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 25,
      marginBottom: 15,
    },

    sectionTitle: {
      fontSize: 20,
      fontWeight: '800',
      color: C.text,
    },

    sectionSubtitle: {
      color: C.textSecondary,
      fontSize: 13,
      marginTop: 4,
    },

    // RECORD CARD
    recordCard: {
      backgroundColor: C.card,
      padding: 15,
      borderRadius: 15,
      marginBottom: 13,
      borderWidth: 1,
      borderColor: C.border,
    },

    recordTop: {
      flexDirection: 'row',
      alignItems: 'center',
    },

    operationIcon: {
      width: 43,
      height: 43,
      borderRadius: 13,
      alignItems: 'center',
      justifyContent: 'center',
    },

    creditIcon: {
      backgroundColor: C.creditBackground,
    },

    withdrawalIcon: {
      backgroundColor: C.withdrawalBackground,
    },

    operationIconText: {
      fontSize: 23,
      fontWeight: '900',
    },

    recordInfo: {
      flex: 1,
      marginLeft: 11,
    },

    recordTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: C.text,
    },

    recordDate: {
      fontSize: 12,
      color: C.textSecondary,
      marginTop: 5,
    },

    operationAmount: {
      fontSize: 15,
      fontWeight: '900',
      marginLeft: 5,
    },

    creditText: {
      color: C.success,
    },

    withdrawalText: {
      color: C.danger,
    },

    observationBox: {
      backgroundColor: C.observationBackground,
      padding: 10,
      borderRadius: 9,
      marginTop: 13,
    },

    observationText: {
      fontSize: 12,
      color: C.text,
      lineHeight: 17,
    },

    balanceRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: 15,
      paddingTop: 12,
      borderTopWidth: 1,
      borderTopColor: C.border,
    },

    balanceLabel: {
      fontSize: 12,
      color: C.textSecondary,
    },

    balanceValue: {
      fontSize: 14,
      fontWeight: '900',
      color: C.text,
    },

    // ACTIONS
    recordRight: {
      alignItems: 'flex-end',
      justifyContent: 'center',
      marginLeft: 8,
      maxWidth: '48%',
    },

    recordActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 7,
    },

    editButton: {
      width: 32,
      height: 32,
      borderRadius: 9,
      backgroundColor: C.editBackground,
      alignItems: 'center',
      justifyContent: 'center',
    },

    deleteButton: {
      width: 32,
      height: 32,
      borderRadius: 9,
      backgroundColor: C.withdrawalBackground,
      alignItems: 'center',
      justifyContent: 'center',
    },

    // EMPTY
    emptyContainer: {
      alignItems: 'center',
      paddingVertical: 45,
      paddingHorizontal: 20,
    },

    emptyTitle: {
      fontSize: 17,
      fontWeight: '800',
      color: C.text,
      marginTop: 12,
    },

    emptyText: {
      fontSize: 13,
      color: C.textSecondary,
      textAlign: 'center',
      marginTop: 7,
      lineHeight: 19,
    },

    emptyResetButton: {
      marginTop: 17,
      paddingHorizontal: 18,
      paddingVertical: 10,
      backgroundColor: C.yellowBackground,
      borderRadius: 9,
    },

    emptyResetText: {
      fontSize: 13,
      fontWeight: '900',
      color: C.textOnYellow,
    },

    // FORM MODAL
    modalOverlay: {
      flex: 1,
      backgroundColor: C.overlay,
      justifyContent: 'flex-end',
    },

    modalContainer: {
      backgroundColor: C.background,
      borderTopLeftRadius: 23,
      borderTopRightRadius: 23,
      maxHeight: '94%',
      paddingBottom: Platform.OS === 'ios' ? 25 : 12,
      overflow: 'hidden',
    },

    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 20,
      paddingVertical: 19,
      backgroundColor: C.surface,
      borderBottomWidth: 1,
      borderBottomColor: C.border,
    },

    modalTitle: {
      fontSize: 20,
      fontWeight: '900',
      color: C.text,
    },

    modalSubtitle: {
      fontSize: 13,
      color: C.textSecondary,
      marginTop: 4,
    },

    closeButton: {
      width: 35,
      height: 35,
      borderRadius: 11,
      backgroundColor: C.mutedBackground,
      alignItems: 'center',
      justifyContent: 'center',
    },

    formContent: {
      padding: 19,
      paddingBottom: 35,
    },

    // INPUTS
    inputGroup: {
      marginBottom: 17,
    },

    inputLabel: {
      fontSize: 13,
      fontWeight: '800',
      color: C.text,
      marginBottom: 8,
    },

    input: {
      minHeight: 49,
      borderRadius: 11,
      backgroundColor: C.input,
      borderWidth: 1,
      borderColor: C.border,
      paddingHorizontal: 13,
      fontSize: 15,
      color: C.text,
    },

    textarea: {
      height: 95,
      borderRadius: 11,
      backgroundColor: C.input,
      borderWidth: 1,
      borderColor: C.border,
      padding: 13,
      fontSize: 15,
      color: C.text,
    },

    // INITIAL BALANCE
    initialBalanceBox: {
      backgroundColor: C.yellowBackground,
      padding: 13,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: C.yellowBorder,
      marginBottom: 18,
    },

    initialBalanceTitle: {
      fontSize: 16,
      fontWeight: '900',
      color: C.text,
    },

    initialBalanceDescription: {
      fontSize: 12,
      color: C.textOnYellow,
      marginTop: 5,
      marginBottom: 13,
    },

    // OPERATION TYPE
    typeOptions: {
      flexDirection: 'row',
      gap: 10,
    },

    typeOption: {
      flex: 1,
      paddingVertical: 14,
      borderRadius: 10,
      backgroundColor: C.input,
      borderWidth: 1,
      borderColor: C.border,
      alignItems: 'center',
    },

    creditOptionSelected: {
      backgroundColor: C.creditBackground,
      borderColor: C.success,
    },

    withdrawalOptionSelected: {
      backgroundColor: C.withdrawalBackground,
      borderColor: C.danger,
    },

    typeOptionText: {
      fontSize: 13,
      fontWeight: '800',
      color: C.text,
    },

    creditSelectedText: {
      color: C.success,
    },

    withdrawalSelectedText: {
      color: C.danger,
    },

    // SAVE / CANCEL
    saveButton: {
      backgroundColor: C.primary,
      minHeight: 53,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 7,
    },

    saveButtonText: {
      fontSize: 14,
      fontWeight: '900',
      color: C.black,
    },

    cancelButton: {
      padding: 14,
      alignItems: 'center',
      marginTop: 5,
    },

    cancelButtonText: {
      fontSize: 14,
      fontWeight: '700',
      color: C.textSecondary,
    },
  });
}

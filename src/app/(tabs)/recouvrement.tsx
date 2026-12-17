import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Modal,
  Platform, Pressable, RefreshControl, ScrollView, StyleSheet,
  Text, TextInput, View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  RecouvrementInput, RecouvrementRecord, RecouvrementPaymentMethod,
  getRecouvrements, createRecouvrement, updateRecouvrement,
  deleteRecouvrement, getRecouvrementTotal,
} from '../../services/recouvrement.service';
import {
  RecouvrementExpenseInput, RecouvrementExpenseRecord,
  RecouvrementExpenseCategory, RecouvrementExpenseSummary,
  getRecouvrementDepenses, getRecouvrementExpenseSummary,
  createRecouvrementDepense, updateRecouvrementDepense,
  deleteRecouvrementDepense,
} from '../../services/recouvrement-depenses.service';
import { getClients, ClientRecord } from '../../services';

// ======================================================
// TYPES
// ======================================================

type Palette = {
  primary: string; primaryDark: string; background: string; white: string;
  black: string; text: string; muted: string; border: string; danger: string;
  blue: string; lightBlue: string; green: string; lightGreen: string;
  lightRed: string; lightYellow: string; shadow: string; input: string;
  card: string; overlay: string; softBackground: string; softPrimary: string;
  yellowCard: string; yellowBorder: string; textOnYellow: string;
};

type DatePeriod = { start: string; end: string };
type DateFilterTarget = 'recouvrement' | 'expense';
type DateField = 'start' | 'end';





// ======================================================
// THEME
// ======================================================

const createPalette = (
  colors: ReturnType<typeof useTheme>['colors'],
  isDark: boolean,
): Palette => ({
  primary: colors.primary, primaryDark: colors.secondary,
  background: colors.background, white: colors.surface,
  black: colors.text, text: colors.text, muted: colors.textSecondary,
  border: colors.border, danger: colors.danger, blue: '#3676C8',
  lightBlue: isDark ? '#15243A' : '#EAF1FC', green: colors.success,
  lightGreen: isDark ? '#153626' : '#E9F7EF',
  lightRed: isDark ? '#3B2020' : '#FFF0F0',
  lightYellow: isDark ? '#3A3017' : '#FFF5D6',
  shadow: '#000000', input: colors.input, card: colors.card,
  overlay: colors.overlay, softBackground: isDark ? '#171717' : '#FAFAF8',
  softPrimary: isDark ? '#3A321B' : '#FFF4CC',
  yellowCard: isDark ? '#3B321D' : '#F8D96B',
  yellowBorder: isDark ? '#67521A' : '#D4A400',
  textOnYellow: isDark ? '#E3D8B7' : '#4A3E1F',
});

// ======================================================
// HELPERS
// ======================================================

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const emptyPeriod = (): DatePeriod => ({ start: '', end: '' });

const isValidDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  if (month < 1 || month > 12 || day < 1) return false;
  return day <= new Date(year, month, 0).getDate();
};

const isPeriodValid = (period: DatePeriod) => {
  if (!period.start && !period.end) return true;
  if (period.start && !isValidDate(period.start)) return false;
  if (period.end && !isValidDate(period.end)) return false;
  if (period.start && period.end && period.start > period.end) return false;
  return true;
};

const isDateInPeriod = (date: string, period: DatePeriod) => {
  if (!period.start && !period.end) return true;
  if (!isPeriodValid(period)) return true;
  if (!isValidDate(date)) return false;
  if (period.start && date < period.start) return false;
  if (period.end && date > period.end) return false;
  return true;
};

const formatAmount = (amount: number) => `${Number(amount || 0).toLocaleString('fr-FR')} Ar`;

const formatDate = (value: string) => {
  if (!value) return '';
  const parts = value.split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : value;
};

const MONTHS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
const WEEK_DAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const dateToISO = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const parseISODate = (value: string) => {
  if (!isValidDate(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
};
const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'Une erreur est survenue.';

const paymentLabel = (method: RecouvrementPaymentMethod) => {
  switch (method) {
    case 'especes': return 'Espèces';
    case 'cheque': return 'Chèque';
    case 'mvola': return 'Mvola';
    case 'airtel_money': return 'Airtel Money';
    case 'orange_money': return 'Orange Money';
    default: return method;
  }
};

const categoryLabel = (category: RecouvrementExpenseCategory) => {
  switch (category) {
    case 'purchase': return 'Achat';
    case 'transport': return 'Transport';
    case 'urgent': return 'Urgence';
    case 'supplies': return 'Fournitures';
    default: return 'Autre';
  }
};

const emptyForm = (): RecouvrementInput => ({
  client_id: null, operation_date: today(), document_number: '',
  client_name: '', amount: 0, payment_method: 'especes',
  cheque_number: '', mvola_reference: '', airtel_reference: '',
  orange_reference: '', observation: '',
});

const emptyExpenseForm = (id: number): RecouvrementExpenseInput => ({
  recouvrement_id: id, expense_date: today(), designation: '',
  amount: 0, category: 'other', observation: '',
});

// ======================================================
// MAIN SCREEN
// ======================================================

export default function RecouvrementScreen() {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const C = useMemo(() => createPalette(colors, isDark), [colors, isDark]);
  const styles = useMemo(() => createStyles(C), [C]);

  const [records, setRecords] = useState<RecouvrementRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<RecouvrementInput>(emptyForm());

  const [expenseSummaries, setExpenseSummaries] = useState<Record<number, RecouvrementExpenseSummary>>({});

  // FILTRES DE DATES
  const [recouvrementPeriod, setRecouvrementPeriod] = useState<DatePeriod>(emptyPeriod());
  const [expensePeriod, setExpensePeriod] = useState<DatePeriod>(emptyPeriod());
  const [dateModalVisible, setDateModalVisible] = useState(false);
  const [dateFilterTarget, setDateFilterTarget] = useState<DateFilterTarget>('recouvrement');
  const [calendarField, setCalendarField] = useState<DateField>('start');
  const [draftPeriod, setDraftPeriod] = useState<DatePeriod>(emptyPeriod());
  const [calendarMonth, setCalendarMonth] = useState(new Date().getMonth());
  const [calendarYear, setCalendarYear] = useState(new Date().getFullYear());

  // CLIENTS
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [clientSearch, setClientSearch] = useState('');
  const [clientPickerVisible, setClientPickerVisible] = useState(false);
  const [clientsLoading, setClientsLoading] = useState(false);

  // EXPENSES
  const [expenseModalVisible, setExpenseModalVisible] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<RecouvrementRecord | null>(null);
  const [expenses, setExpenses] = useState<RecouvrementExpenseRecord[]>([]);
  const [expenseSummary, setExpenseSummary] = useState<RecouvrementExpenseSummary | null>(null);
  const [expenseLoading, setExpenseLoading] = useState(false);
  const [expenseSaving, setExpenseSaving] = useState(false);
  const [expenseFormVisible, setExpenseFormVisible] = useState(false);
  const [editingExpenseId, setEditingExpenseId] = useState<number | null>(null);
  const [expenseForm, setExpenseForm] = useState<RecouvrementExpenseInput>(emptyExpenseForm(0));
  const [deletingExpenseId, setDeletingExpenseId] = useState<number | null>(null);

  // ======================================================
  // FILTERED DATA
  // ======================================================

  const filteredRecords = useMemo(() => {
    if (!isPeriodValid(recouvrementPeriod)) return records;
    return records.filter(item => isDateInPeriod(item.operation_date, recouvrementPeriod));
  }, [records, recouvrementPeriod]);

  const displayedTotal = useMemo(() => {
    const hasFilter = !!recouvrementPeriod.start || !!recouvrementPeriod.end;
    if (!hasFilter || !isPeriodValid(recouvrementPeriod)) return total;
    return filteredRecords.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  }, [total, filteredRecords, recouvrementPeriod]);

  const filteredExpenses = useMemo(() => {
    if (!isPeriodValid(expensePeriod)) return expenses;
    return expenses.filter(item => isDateInPeriod(item.expense_date, expensePeriod));
  }, [expenses, expensePeriod]);

  const filteredExpenseTotal = useMemo(
    () => filteredExpenses.reduce((sum, item) => sum + Number(item.amount || 0), 0),
    [filteredExpenses],
  );

  // ======================================================
  // DATE FILTER + CALENDAR MODAL

  const openDateFilter = (target: DateFilterTarget, period: DatePeriod) => {
    setDateFilterTarget(target);
    const selectedDate = period.start || period.end || today();
    setDraftPeriod({ start: selectedDate, end: selectedDate });
    const reference = parseISODate(selectedDate) || new Date();
    setCalendarMonth(reference.getMonth());
    setCalendarYear(reference.getFullYear());
    setDateModalVisible(true);
  };

  const calendarDays = useMemo(() => {
    const offset = (new Date(calendarYear, calendarMonth, 1).getDay() + 6) % 7;
    const count = new Date(calendarYear, calendarMonth + 1, 0).getDate();
    const result: (number | null)[] = [];
    for (let i = 0; i < offset; i++) result.push(null);
    for (let day = 1; day <= count; day++) result.push(day);
    return result;
  }, [calendarMonth, calendarYear]);

  const changeCalendarMonth = (direction: number) => {
    const next = new Date(calendarYear, calendarMonth + direction, 1);
    setCalendarMonth(next.getMonth());
    setCalendarYear(next.getFullYear());
  };

  const applySelectedCalendarDate = (value: string) => {
    const selectedPeriod = { start: value, end: value };
    setDraftPeriod(selectedPeriod);
    if (dateFilterTarget === 'recouvrement') setRecouvrementPeriod(selectedPeriod);
    else setExpensePeriod(selectedPeriod);
    setDateModalVisible(false);
  };

  const selectCalendarDate = (day: number) => {
    const value = dateToISO(new Date(calendarYear, calendarMonth, day));
    applySelectedCalendarDate(value);
  };

  const selectCalendarToday = () => {
    applySelectedCalendarDate(today());
  };

  const renderPeriodFilter = (period: DatePeriod, target: DateFilterTarget) => {
    const clearPeriod = () => target === 'recouvrement' ? setRecouvrementPeriod(emptyPeriod()) : setExpensePeriod(emptyPeriod());
    return (
      <View style={styles.periodFilter}>
        <View style={styles.periodFilterHeader}>
          <View style={styles.periodFilterTitleRow}>
            <Ionicons name="calendar-outline" size={17} color={C.primaryDark} />
            <Text style={styles.periodFilterTitle}>Filtrer par période</Text>
          </View>
          {(period.start || period.end) && (
            <Pressable onPress={clearPeriod} style={styles.resetPeriodButton}>
              <Ionicons name="refresh-outline" size={14} color={C.danger} />
              <Text style={styles.resetPeriodText}>Réinitialiser</Text>
            </Pressable>
          )}
        </View>
        <View style={styles.singleCalendarRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Choisir une date avec le calendrier"
            onPress={() => openDateFilter(target, period)}
            style={[styles.singleCalendarButton, (period.start || period.end) && styles.singleCalendarButtonActive]}
          >
            <Ionicons name="calendar-outline" size={21} color={C.primaryDark} />
          </Pressable>
        </View>
      </View>
    );
  };

  // LOAD DATA
  // ======================================================

  const loadData = useCallback(async () => {
    try {
      const [data, totalAmount] = await Promise.all([getRecouvrements(search.trim()), getRecouvrementTotal()]);
      const summaries = await Promise.all(data.map(async item => {
        try {
          const summary = await getRecouvrementExpenseSummary(item.id);
          return [item.id, summary] as const;
        } catch (error) {
          console.error(`Erreur résumé recouvrement ${item.id}:`, error);
          return [item.id, {
            recouvrement_id: item.id,
            received_amount: Number(item.amount),
            total_expenses: 0,
            remaining_amount: Number(item.amount),
            expense_count: 0,
          } as RecouvrementExpenseSummary] as const;
        }
      }));
      setRecords(data);
      setTotal(totalAmount);
      setExpenseSummaries(Object.fromEntries(summaries));
    } catch (error) {
      console.error('Chargement recouvrement:', error);
      Alert.alert('Erreur', errorMessage(error));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search]);

  useEffect(() => { loadData(); }, [loadData]);

  // ======================================================
  // LOAD CLIENTS
  // ======================================================

  const loadClients = useCallback(async () => {
    try {
      setClientsLoading(true);
      const result = await getClients('');
      setClients(result);
    } catch (error) {
      console.error('Chargement clients:', error);
    } finally {
      setClientsLoading(false);
    }
  }, []);

  const filteredClients = useMemo(() => {
    const term = clientSearch.trim().toLowerCase();
    if (!term) return clients;
    return clients.filter(c =>
      (c.name || '').toLowerCase().includes(term) ||
      (c.phone || '').toLowerCase().includes(term) ||
      (c.email || '').toLowerCase().includes(term),
    );
  }, [clients, clientSearch]);

  // ======================================================
  // RECOUVREMENT FORM
  // ======================================================

  const updateField = <K extends keyof RecouvrementInput>(key: K, value: RecouvrementInput[K]) => {
    setForm(previous => ({ ...previous, [key]: value }));
  };

  const openCreateModal = () => {
    setEditingId(null);
    setForm(emptyForm());
    setModalVisible(true);
    loadClients();
  };

  const openEditModal = (item: RecouvrementRecord) => {
    setEditingId(item.id);
    setForm({
      client_id: item.client_id ?? null,
      operation_date: item.operation_date,
      document_number: item.document_number || '',
      client_name: item.client_name,
      amount: Number(item.amount),
      payment_method: item.payment_method,
      cheque_number: item.cheque_number || '',
      mvola_reference: item.mvola_reference || '',
      airtel_reference: item.airtel_reference || '',
      orange_reference: item.orange_reference || '',
      observation: item.observation || '',
    });
    setModalVisible(true);
    loadClients();
  };

  const closeModal = () => {
    if (saving) return;
    setModalVisible(false);
    setEditingId(null);
    setForm(emptyForm());
  };

  const validateForm = () => {
    if (!isValidDate(form.operation_date)) {
      Alert.alert('Date invalide', 'Veuillez saisir une date valide au format AAAA-MM-JJ.');
      return false;
    }
    if (!form.client_name.trim()) {
      Alert.alert('Validation', 'Le nom du client est obligatoire.');
      return false;
    }
    const amount = Number(form.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      Alert.alert('Validation', 'Veuillez saisir un montant supérieur à zéro.');
      return false;
    }
    if (form.payment_method === 'cheque' && !form.cheque_number?.trim()) {
      Alert.alert('Validation', 'Veuillez saisir le numéro du chèque.');
      return false;
    }
    if (form.payment_method === 'mvola' && !form.mvola_reference?.trim()) {
      Alert.alert('Validation', 'Veuillez saisir la référence Mvola.');
      return false;
    }
    if (form.payment_method === 'airtel_money' && !form.airtel_reference?.trim()) {
      Alert.alert('Validation', 'Veuillez saisir la référence Airtel Money.');
      return false;
    }
    if (form.payment_method === 'orange_money' && !form.orange_reference?.trim()) {
      Alert.alert('Validation', 'Veuillez saisir la référence Orange Money.');
      return false;
    }
    return true;
  };

  const handleSave = async () => {
    if (saving || !validateForm()) return;
    setSaving(true);
    try {
      const payload: RecouvrementInput = {
        ...form,
        client_id: form.client_id ?? null,
        operation_date: form.operation_date.trim(),
        client_name: form.client_name.trim(),
        document_number: form.document_number?.trim() || '',
        amount: Number(form.amount),
        cheque_number: form.payment_method === 'cheque' ? form.cheque_number?.trim() || '' : '',
        mvola_reference: form.payment_method === 'mvola' ? form.mvola_reference?.trim() || '' : '',
        airtel_reference: form.payment_method === 'airtel_money' ? form.airtel_reference?.trim() || '' : '',
        orange_reference: form.payment_method === 'orange_money' ? form.orange_reference?.trim() || '' : '',
        observation: form.observation?.trim() || '',
      };
      const isEditing = editingId !== null;
      if (isEditing) await updateRecouvrement(editingId!, payload);
      else await createRecouvrement(payload);
      setModalVisible(false);
      setEditingId(null);
      setForm(emptyForm());
      await loadData();
      Alert.alert('Succès', isEditing ? 'Recouvrement modifié avec succès.' : 'Recouvrement enregistré avec succès.');
    } catch (error) {
      console.error('Erreur enregistrement recouvrement:', error);
      Alert.alert('Échec de l’enregistrement', errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  // ======================================================
  // CLIENT PICKER
  // ======================================================

  const openClientPicker = () => {
    setClientSearch('');
    setClientPickerVisible(true);
    if (clients.length === 0) loadClients();
  };

  const selectClient = (client: ClientRecord) => {
    setForm(previous => ({ ...previous, client_id: client.id, client_name: client.name }));
    setClientPickerVisible(false);
  };



  // ======================================================
  // DELETE RECOUVREMENT
  // ======================================================

  const confirmDeleteRecouvrement = (item: RecouvrementRecord) => {
    Alert.alert(
      'Supprimer le recouvrement',
      `Supprimer le paiement de ${item.client_name} et ses dépenses associées ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            setDeletingId(item.id);
            try {
              await deleteRecouvrement(item.id);
              if (selectedRecord?.id === item.id) {
                setExpenseModalVisible(false);
                setSelectedRecord(null);
              }
              await loadData();
              Alert.alert('Succès', 'Recouvrement supprimé.');
            } catch (error) {
              console.error('Erreur suppression recouvrement:', error);
              Alert.alert('Erreur', errorMessage(error));
            } finally {
              setDeletingId(null);
            }
          },
        },
      ],
      { cancelable: true },
    );
  };

  // ======================================================
  // EXPENSE DETAILS
  // ======================================================

  const loadExpenseDetails = async (id: number) => {
    setExpenseLoading(true);
    try {
      const [list, summary] = await Promise.all([getRecouvrementDepenses(id), getRecouvrementExpenseSummary(id)]);
      setExpenses(list);
      setExpenseSummary(summary);
    } catch (error) {
      console.error('Chargement dépenses:', error);
      Alert.alert('Erreur', errorMessage(error));
    } finally {
      setExpenseLoading(false);
    }
  };

  const openExpenseModal = async (item: RecouvrementRecord) => {
    setSelectedRecord(item);
    setExpenses([]);
    setExpenseSummary(null);
    setExpensePeriod(emptyPeriod());
    setEditingExpenseId(null);
    setExpenseForm(emptyExpenseForm(item.id));
    setExpenseFormVisible(false);
    setExpenseModalVisible(true);
    await loadExpenseDetails(item.id);
  };

  const closeExpenseModal = () => {
    if (expenseSaving) return;
    setExpenseModalVisible(false);
    setExpenseFormVisible(false);
    setSelectedRecord(null);
    setExpenses([]);
    setExpenseSummary(null);
    setEditingExpenseId(null);
    setExpensePeriod(emptyPeriod());
  };

  // ======================================================
  // EXPENSE FORM
  // ======================================================

  const updateExpenseField = <K extends keyof RecouvrementExpenseInput>(key: K, value: RecouvrementExpenseInput[K]) => {
    setExpenseForm(previous => ({ ...previous, [key]: value }));
  };

  const openCreateExpenseForm = () => {
    if (!selectedRecord || !expenseSummary) return;
    if (expenseSummary.remaining_amount <= 0) {
      Alert.alert('Solde insuffisant', 'Aucun montant disponible.');
      return;
    }
    setEditingExpenseId(null);
    setExpenseForm(emptyExpenseForm(selectedRecord.id));
    setExpenseFormVisible(true);
  };

  const openEditExpenseForm = (item: RecouvrementExpenseRecord) => {
    setEditingExpenseId(item.id);
    setExpenseForm({
      recouvrement_id: item.recouvrement_id,
      expense_date: item.expense_date,
      designation: item.designation,
      amount: Number(item.amount),
      category: item.category,
      observation: item.observation || '',
    });
    setExpenseFormVisible(true);
  };

  const closeExpenseForm = () => {
    if (expenseSaving) return;
    setExpenseFormVisible(false);
    setEditingExpenseId(null);
    if (selectedRecord) setExpenseForm(emptyExpenseForm(selectedRecord.id));
  };

  const validateExpenseForm = () => {
    if (!isValidDate(expenseForm.expense_date)) {
      Alert.alert('Date invalide', 'Veuillez saisir une date valide au format AAAA-MM-JJ.');
      return false;
    }
    if (!expenseForm.designation.trim()) {
      Alert.alert('Validation', 'Veuillez saisir le motif de la dépense.');
      return false;
    }
    const amount = Number(expenseForm.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      Alert.alert('Validation', 'Le montant doit être supérieur à zéro.');
      return false;
    }
    // IMPORTANT : Le solde est calculé sur toutes les dépenses, sans tenir compte du filtre de période affiché dans l'historique.
    if (expenseSummary) {
      const available = expenseSummary.remaining_amount + (editingExpenseId !== null
        ? Number(expenses.find(e => e.id === editingExpenseId)?.amount || 0)
        : 0);
      if (amount > available) {
        Alert.alert('Solde insuffisant', `Le montant disponible est de ${formatAmount(available)}.`);
        return false;
      }
    }
    return true;
  };

  const handleSaveExpense = async () => {
    if (!selectedRecord || expenseSaving || !validateExpenseForm()) return;
    setExpenseSaving(true);
    const wasEditing = editingExpenseId !== null;
    try {
      const payload: RecouvrementExpenseInput = {
        ...expenseForm,
        recouvrement_id: selectedRecord.id,
        expense_date: expenseForm.expense_date.trim(),
        designation: expenseForm.designation.trim(),
        amount: Number(expenseForm.amount),
        observation: expenseForm.observation?.trim() || '',
      };
      if (editingExpenseId !== null) await updateRecouvrementDepense(editingExpenseId, payload);
      else await createRecouvrementDepense(payload);
      setExpenseFormVisible(false);
      setEditingExpenseId(null);
      setExpenseForm(emptyExpenseForm(selectedRecord.id));
      await loadExpenseDetails(selectedRecord.id);
      await loadData();
      Alert.alert('Succès', wasEditing ? 'Dépense modifiée avec succès.' : 'Dépense enregistrée avec succès.');
    } catch (error) {
      console.error('Erreur dépense:', error);
      Alert.alert('Impossible d’enregistrer', errorMessage(error));
    } finally {
      setExpenseSaving(false);
    }
  };

  // ======================================================
  // DELETE EXPENSE
  // ======================================================

  const confirmDeleteExpense = (item: RecouvrementExpenseRecord) => {
    Alert.alert(
      'Supprimer la dépense',
      `Supprimer "${item.designation}" ? Le montant sera réintégré au reste disponible.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            setDeletingExpenseId(item.id);
            try {
              await deleteRecouvrementDepense(item.id);
              if (selectedRecord) await loadExpenseDetails(selectedRecord.id);
              await loadData();
            } catch (error) {
              console.error('Erreur suppression dépense:', error);
              Alert.alert('Erreur', errorMessage(error));
            } finally {
              setDeletingExpenseId(null);
            }
          },
        },
      ],
      { cancelable: true },
    );
  };

  // ======================================================
  // REUSABLE INPUT
  // ======================================================

  const renderInput = (
    label: string,
    value: string,
    onChangeText: (value: string) => void,
    placeholder: string,
    options?: { keyboardType?: 'default' | 'numeric' | 'decimal-pad'; multiline?: boolean; height?: number },
  ) => (
    <View style={styles.inputGroup}>
      <Text style={styles.inputLabel}>{label}</Text>
      <TextInput
        style={[styles.input, options?.multiline && { height: options.height || 90, textAlignVertical: 'top' }]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={C.muted}
        keyboardType={options?.keyboardType || 'default'}
        multiline={options?.multiline || false}
        autoCapitalize="sentences"
      />
    </View>
  );

  // ======================================================
  // FINANCIAL SUMMARY CARD
  // ======================================================

  const renderFinancialSummary = (item: RecouvrementRecord) => {
    const summary = expenseSummaries[item.id];
    if (!summary) {
      return (
        <View style={styles.historyFinancialLoading}>
          <ActivityIndicator size="small" color={C.primaryDark} />
          <Text style={styles.historyFinancialLoadingText}>Chargement de la situation financière...</Text>
        </View>
      );
    }
    return (
      <View style={styles.historyFinancialCard}>
        <Text style={styles.historyFinancialTitle}>SITUATION FINANCIÈRE</Text>
        <View style={styles.historyFinancialRow}>
          <Text style={styles.historyFinancialLabel}>Montant reçu</Text>
          <Text style={styles.historyReceived}>{formatAmount(summary.received_amount)}</Text>
        </View>
        <View style={styles.historyFinancialRow}>
          <Text style={styles.historyFinancialLabel}>Total dépenses</Text>
          <Text style={styles.historyExpense}>- {formatAmount(summary.total_expenses)}</Text>
        </View>
        <View style={styles.historyFinancialDivider} />
        <View style={styles.historyRemainingCard}>
          <View>
            <Text style={styles.historyRemainingLabel}>RESTE DISPONIBLE</Text>
            <Text style={styles.historyRemainingAmount}>{formatAmount(summary.remaining_amount)}</Text>
          </View>
          <Text style={styles.historyRemainingIcon}>✓</Text>
        </View>
      </View>
    );
  };

  // ======================================================
  // RECORD CARD
  // ======================================================

  const renderRecord = ({ item }: { item: RecouvrementRecord }) => {
    const isDeleting = deletingId === item.id;
    return (
      <View style={[styles.recordCard, isDeleting && { opacity: 0.5 }]}>
        <View style={styles.recordTop}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{item.client_name.substring(0, 1).toUpperCase()}</Text>
          </View>
          <View style={styles.recordInfo}>
            <Text style={styles.clientName} numberOfLines={2}>{item.client_name}</Text>
            <Text style={styles.documentText}>{item.document_number ? `BL / Facture : ${item.document_number}` : 'Sans numéro de document'}</Text>
            <Text style={styles.amount}>{formatAmount(Number(item.amount))}</Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable onPress={() => openEditModal(item)} style={styles.editButton} accessibilityRole="button" accessibilityLabel={`Modifier le recouvrement de ${item.client_name}`}>
              <Ionicons name="create-outline" size={19} color={C.blue} />
            </Pressable>
            <Pressable onPress={() => confirmDeleteRecouvrement(item)} style={styles.deleteButton} disabled={isDeleting} accessibilityRole="button" accessibilityLabel={`Supprimer le recouvrement de ${item.client_name}`}>
              {isDeleting ? <ActivityIndicator size="small" color={C.danger} /> : <Ionicons name="trash-outline" size={19} color={C.danger} />}
            </Pressable>
          </View>
        </View>
        <View style={styles.recordDivider} />
        <View style={styles.recordDetails}>
          <View style={styles.recordDetailItem}>
            <Text style={styles.detailLabel}>Date</Text>
            <Text style={styles.detailValue}>{formatDate(item.operation_date)}</Text>
          </View>
          <View style={styles.recordDetailItem}>
            <Text style={styles.detailLabel}>Modalité</Text>
            <Text style={styles.detailValue}>{paymentLabel(item.payment_method)}</Text>
          </View>
        </View>
        <View style={styles.recordSectionDivider} />
        {item.payment_method === 'cheque' && item.cheque_number ? <Text style={styles.referenceText}>N° Chèque : {item.cheque_number}</Text> : null}
        {item.payment_method === 'mvola' && item.mvola_reference ? <Text style={styles.referenceText}>Référence Mvola : {item.mvola_reference}</Text> : null}
        {item.payment_method === 'airtel_money' && item.airtel_reference ? <Text style={styles.referenceText}>Référence Airtel Money : {item.airtel_reference}</Text> : null}
        {item.payment_method === 'orange_money' && item.orange_reference ? <Text style={styles.referenceText}>Référence Orange Money : {item.orange_reference}</Text> : null}
        {item.observation ? <Text style={styles.observationText}>Note : {item.observation}</Text> : null}
        <View style={styles.recordSectionDivider} />
        {renderFinancialSummary(item)}
        <View style={styles.recordSectionDivider} />
        <Pressable style={styles.expenseButton} onPress={() => openExpenseModal(item)}>
          <Text style={styles.expenseButtonPlus}>+</Text>
          <View style={styles.expenseButtonInfo}>
            <Text style={styles.expenseButtonTitle}>Ajouter une dépense</Text>
            <Text style={styles.expenseButtonSubtitle}>Enregistrer une dépense sur ce recouvrement</Text>
          </View>
          <Text style={styles.expenseButtonArrow}>›</Text>
        </Pressable>
      </View>
    );
  };

  // ======================================================
  // EXPENSE CARD
  // ======================================================

  const renderExpense = (item: RecouvrementExpenseRecord) => {
    const isDeleting = deletingExpenseId === item.id;
    return (
      <View key={item.id} style={[styles.expenseCard, isDeleting && { opacity: 0.5 }]}>
        <View style={styles.expenseCardTop}>
          <View style={styles.expenseInfo}>
            <Text style={styles.expenseName}>{item.designation}</Text>
           <Text style={styles.expenseMeta}>{formatDate(item.expense_date)} · {categoryLabel(item.category || 'other')}</Text>
            {item.observation ? <Text style={styles.expenseObservation}>{item.observation}</Text> : null}
          </View>
          <Text style={styles.expenseAmount}>- {formatAmount(Number(item.amount))}</Text>
        </View>
        <View style={styles.expenseActions}>
          <Pressable style={styles.smallEditButton} onPress={() => openEditExpenseForm(item)}>
            <Text style={styles.smallEditText}>Modifier</Text>
          </Pressable>
          <Pressable style={[styles.smallDeleteButton, isDeleting && { opacity: 0.6 }]} onPress={() => confirmDeleteExpense(item)} disabled={isDeleting}>
            <Text style={styles.smallDeleteText}>{isDeleting ? '...' : 'Supprimer'}</Text>
          </Pressable>
        </View>
      </View>
    );
  };

  // ======================================================
  // MAIN RENDER
  // ======================================================

  return (
    <View style={styles.container}>
      <View
  style={[
    styles.header,
    {
      paddingTop: Math.max(insets.top, Platform.OS === 'android' ? 24 : 0) + 12,
    },
  ]}
>
        <View>
          <Text style={styles.headerSubtitle}>GESTION FINANCIÈRE</Text>
          <Text style={styles.headerTitle}>Recouvrement</Text>
        </View>
        <View style={styles.headerIcon}>
          <Text style={styles.headerIconText}>₳</Text>
        </View>
      </View>

      <FlatList
        data={filteredRecords}
        keyExtractor={item => String(item.id)}
        renderItem={renderRecord}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => { setRefreshing(true); loadData(); }}
            colors={[C.primaryDark]}
            tintColor={C.primaryDark}
          />
        }
        ListHeaderComponent={
          <View>
            <View style={styles.totalCard}>
              <Text style={styles.totalLabel}>TOTAL DES RECOUVREMENTS</Text>
              <Text style={styles.totalAmount}>{formatAmount(displayedTotal)}</Text>
              <Text style={styles.totalDescription}>
                {recouvrementPeriod.start || recouvrementPeriod.end ? 'Total pour la période sélectionnée' : 'Montant total enregistré'}
              </Text>
            </View>

            <View style={styles.searchContainer}>
              <Text style={styles.searchIcon}>⌕</Text>
              <TextInput
                style={styles.searchInput}
                placeholder="Rechercher client, BL, facture..."
                placeholderTextColor={C.muted}
                value={search}
                onChangeText={setSearch}
              />
              {search.length > 0 && <Pressable onPress={() => setSearch('')}><Text style={styles.clearSearch}>✕</Text></Pressable>}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Choisir une date avec le calendrier"
                onPress={() => openDateFilter('recouvrement', recouvrementPeriod)}
                style={[styles.searchCalendarButton, (recouvrementPeriod.start || recouvrementPeriod.end) && styles.singleCalendarButtonActive]}
              >
                <Ionicons name="calendar-outline" size={20} color={C.primaryDark} />
              </Pressable>
            </View>

            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionTitle}>Historique</Text>
                <Text style={styles.sectionSubtitle}>{filteredRecords.length} enregistrement(s)</Text>
              </View>
              <Pressable style={styles.addButton} onPress={openCreateModal}>
                <Text style={styles.addButtonText}>+ Nouveau</Text>
              </Pressable>
            </View>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            {loading ? <ActivityIndicator size="large" color={C.primaryDark} /> : (
              <>
                <Text style={styles.emptyIcon}>▤</Text>
                <Text style={styles.emptyTitle}>Aucun recouvrement</Text>
                <Text style={styles.emptyText}>
                  {search ? 'Aucun résultat pour cette recherche.' : recouvrementPeriod.start || recouvrementPeriod.end ? 'Aucun recouvrement pour cette période.' : 'Commencez par enregistrer votre premier paiement.'}
                </Text>
              </>
            )}
          </View>
        }
      />

      {/* ================================================== */}
      {/* CUSTOM DATE CALENDAR MODAL */}
      <Modal visible={dateModalVisible} transparent animationType="fade" statusBarTranslucent onRequestClose={() => setDateModalVisible(false)}>
        <View style={styles.calendarOverlay}>
          <View style={styles.calendarModal}>
            <View style={styles.calendarHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.calendarEyebrow}>DATE PERSONNALISÉE</Text>
                <Text style={styles.calendarTitle}>Choisir une date</Text>
              </View>
              <Pressable onPress={() => setDateModalVisible(false)} style={styles.calendarCloseButton}>
                <Ionicons name="close" size={22} color={C.text} />
              </Pressable>
            </View>
            <View style={styles.calendarSelectedDate}>
              <Ionicons name="calendar-outline" size={18} color={C.primaryDark} />
              <Text style={styles.calendarSelectedDateText}>
                {draftPeriod.start ? formatDate(draftPeriod.start) : 'Aucune date sélectionnée'}
              </Text>
            </View>
            <View style={styles.calendarMonthNavigation}>
              <Pressable onPress={() => changeCalendarMonth(-1)} style={styles.calendarMonthArrow}><Ionicons name="chevron-back" size={21} color={C.text} /></Pressable>
              <Text style={styles.calendarMonthTitle}>{MONTHS[calendarMonth]} {calendarYear}</Text>
              <Pressable onPress={() => changeCalendarMonth(1)} style={styles.calendarMonthArrow}><Ionicons name="chevron-forward" size={21} color={C.text} /></Pressable>
            </View>
            <View style={styles.calendarWeekDays}>
              {WEEK_DAYS.map(day => <View key={day} style={styles.calendarWeekDayCell}><Text style={styles.calendarWeekDayText}>{day}</Text></View>)}
            </View>
            <View style={styles.calendarGrid}>
              {calendarDays.map((day, index) => {
                if (day === null) return <View key={`empty-${index}`} style={styles.calendarDay} />;
                const value = dateToISO(new Date(calendarYear, calendarMonth, day));
                const selected = value === draftPeriod.start;
                const isToday = value === today();
                return (
                  <Pressable key={value} onPress={() => selectCalendarDate(day)} style={[styles.calendarDay, selected && styles.calendarDaySelected, isToday && !selected && styles.calendarDayToday]}>
                    <Text style={[styles.calendarDayText, selected && styles.calendarDayTextSelected, isToday && !selected && styles.calendarDayTextToday]}>{day}</Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.calendarFooter}>
              <Pressable onPress={() => { setDraftPeriod(emptyPeriod()); if (dateFilterTarget === 'recouvrement') setRecouvrementPeriod(emptyPeriod()); else setExpensePeriod(emptyPeriod()); setDateModalVisible(false); }} style={styles.calendarResetButton}>
                <Text style={styles.calendarResetText}>Réinitialiser</Text>
              </Pressable>
              <Pressable onPress={selectCalendarToday} style={styles.calendarTodayButton}>
                <Text style={styles.calendarTodayText}>Aujourd'hui</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* RECOUVREMENT MODAL */}
      {/* ================================================== */}

      <Modal visible={modalVisible} transparent animationType="slide" onRequestClose={closeModal}>
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>{editingId !== null ? 'Modifier recouvrement' : 'Nouveau recouvrement'}</Text>
                <Text style={styles.modalSubtitle}>Informations du paiement client</Text>
              </View>
              <Pressable style={styles.closeButton} onPress={closeModal}><Text style={styles.closeButtonText}>✕</Text></Pressable>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.formContent}>
              {renderInput('Date de réception *', form.operation_date, value => updateField('operation_date', value), 'AAAA-MM-JJ')}
          
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Client *</Text>
                <Pressable style={styles.clientSelector} onPress={openClientPicker}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.clientSelectorText, !form.client_name && styles.clientSelectorPlaceholder]} numberOfLines={1}>{form.client_name || 'Choisir un client...'}</Text>
                    {form.client_id ? <Text style={styles.clientSelectorMeta}>Client enregistré</Text> : form.client_name ? <Text style={styles.clientSelectorMeta}>Nom saisi manuellement</Text> : null}
                  </View>
                  <Text style={styles.clientSelectorArrow}>›</Text>
                </Pressable>
                {form.client_name && (
                  <Pressable onPress={() => { updateField('client_id', null); updateField('client_name', ''); }} style={styles.clearClientButton}>
                    <Text style={styles.clearClientText}>Effacer la sélection</Text>
                  </Pressable>
                )}
              </View>

              {renderInput('Montant (Ar) *', String(form.amount || ''), value => updateField('amount', value === '' ? 0 : Number(value)), 'Montant', { keyboardType: 'numeric' })}

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Modalité de paiement *</Text>
                <View style={styles.paymentOptions}>
                  {([
                    ['especes', 'Espèces'],
                    ['cheque', 'Chèque'],
                    ['mvola', 'Mvola'],
                    ['airtel_money', 'Airtel Money'],
                    ['orange_money', 'Orange Money'],
                  ] as [RecouvrementPaymentMethod, string][]).map(([method, label]) => {
                    const selected = form.payment_method === method;
                    return (
                      <Pressable key={method} onPress={() => updateField('payment_method', method)} style={[styles.paymentOption, selected && styles.paymentOptionSelected]}>
                        <Text style={[styles.paymentOptionText, selected && styles.paymentOptionTextSelected]}>{label}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {form.payment_method === 'cheque' && renderInput('Numéro du chèque *', form.cheque_number || '', value => updateField('cheque_number', value), 'Numéro du chèque')}
              {form.payment_method === 'mvola' && renderInput('Référence Mvola *', form.mvola_reference || '', value => updateField('mvola_reference', value), 'Référence de transaction Mvola')}
              {form.payment_method === 'airtel_money' && renderInput('Référence Airtel Money *', form.airtel_reference || '', value => updateField('airtel_reference', value), 'Référence de transaction Airtel Money')}
              {form.payment_method === 'orange_money' && renderInput('Référence Orange Money *', form.orange_reference || '', value => updateField('orange_reference', value), 'Référence de transaction Orange Money')}
              {renderInput('Observation', form.observation || '', value => updateField('observation', value), 'Ajouter une remarque...', { multiline: true, height: 100 })}

              <Pressable style={[styles.saveButton, saving && styles.disabledButton]} onPress={handleSave} disabled={saving}>
                {saving ? <ActivityIndicator color={C.black} /> : <Text style={styles.saveButtonText}>{editingId !== null ? 'Enregistrer les modifications' : 'Enregistrer le recouvrement'}</Text>}
              </Pressable>
              <Pressable style={styles.cancelButton} onPress={closeModal} disabled={saving}><Text style={styles.cancelButtonText}>Annuler</Text></Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ================================================== */}
      {/* CLIENT PICKER MODAL */}
      {/* ================================================== */}

      <Modal visible={clientPickerVisible} transparent animationType="slide" onRequestClose={() => setClientPickerVisible(false)}>
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.clientPickerContainer}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Choisir un client</Text>
                <Text style={styles.modalSubtitle}>Recherchez ou sélectionnez un client</Text>
              </View>
              <Pressable style={styles.closeButton} onPress={() => setClientPickerVisible(false)}><Text style={styles.closeButtonText}>✕</Text></Pressable>
            </View>

            <View style={styles.clientSearchWrapper}>
              <Text style={styles.searchIcon}>⌕</Text>
              <TextInput
                style={styles.clientSearchInput}
                placeholder="Rechercher nom, téléphone, email..."
                placeholderTextColor={C.muted}
                value={clientSearch}
                onChangeText={setClientSearch}
                autoFocus
              />
              {clientSearch.length > 0 && <Pressable onPress={() => setClientSearch('')}><Text style={styles.clearSearch}>✕</Text></Pressable>}
            </View>

            <FlatList
              data={filteredClients}
              keyExtractor={item => String(item.id)}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ padding: 14, paddingBottom: 30 }}
              ListEmptyComponent={clientsLoading ? (
                <View style={styles.clientListLoading}><ActivityIndicator size="large" color={C.primaryDark} /></View>
              ) : (
                <View style={styles.clientListEmpty}><Text style={styles.clientListEmptyText}>Aucun client trouvé.</Text></View>
              )}
              renderItem={({ item }) => (
                <Pressable style={styles.clientItem} onPress={() => selectClient(item)}>
                  <View style={styles.clientItemAvatar}><Text style={styles.clientItemAvatarText}>{(item.name || '?').charAt(0).toUpperCase()}</Text></View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.clientItemName} numberOfLines={1}>{item.name}</Text>
                    {!!item.phone && <Text style={styles.clientItemMeta} numberOfLines={1}>{item.phone}</Text>}
                    {!!item.email && <Text style={styles.clientItemMeta} numberOfLines={1}>{item.email}</Text>}
                  </View>
                  <Text style={styles.clientItemArrow}>›</Text>
                </Pressable>
              )}
            />

          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ================================================== */}
      {/* EXPENSE MODAL */}
      {/* ================================================== */}

      <Modal visible={expenseModalVisible} transparent animationType="slide" onRequestClose={closeExpenseModal}>
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.expenseModalContainer}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Dépenses du recouvrement</Text>
                <Text style={styles.modalSubtitle}>{selectedRecord?.client_name || ''}</Text>
              </View>
              <Pressable style={styles.closeButton} onPress={closeExpenseModal}><Text style={styles.closeButtonText}>✕</Text></Pressable>
            </View>

            <ScrollView contentContainerStyle={styles.expenseModalContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              {expenseLoading ? (
                <View style={styles.expenseLoading}>
                  <ActivityIndicator size="large" color={C.primaryDark} />
                  <Text style={styles.loadingText}>Chargement des dépenses...</Text>
                </View>
              ) : (
                <>
                  {expenseSummary && (
                    <View style={styles.summaryCard}>
                      <Text style={styles.summaryTitle}>Situation financière</Text>
                      <View style={styles.summaryRow}>
                        <Text style={styles.summaryLabel}>Montant reçu</Text>
                        <Text style={styles.summaryValue}>{formatAmount(expenseSummary.received_amount)}</Text>
                      </View>
                      <View style={styles.summaryRow}>
                        <Text style={styles.summaryLabel}>Total dépenses</Text>
                        <Text style={styles.summaryExpense}>- {formatAmount(expenseSummary.total_expenses)}</Text>
                      </View>
                      <View style={styles.summaryDivider} />
                      <View style={styles.remainingCard}>
                        <Text style={styles.remainingLabel}>RESTE DISPONIBLE</Text>
                        <Text style={styles.remainingAmount}>{formatAmount(expenseSummary.remaining_amount)}</Text>
                      </View>
                    </View>
                  )}

                  {!expenseFormVisible && (
                    <Pressable style={styles.addExpenseButton} onPress={openCreateExpenseForm}>
                      <Text style={styles.addExpenseButtonText}>+ Nouvelle dépense</Text>
                    </Pressable>
                  )}

                  {expenseFormVisible && (
                    <View style={styles.expenseFormCard}>
                      <View style={styles.expenseFormHeader}>
                        <Text style={styles.expenseFormTitle}>{editingExpenseId !== null ? 'Modifier la dépense' : 'Nouvelle dépense'}</Text>
                        <Pressable onPress={closeExpenseForm}><Text style={styles.formCloseText}>✕</Text></Pressable>
                      </View>

                      {renderInput('Date de dépense *', expenseForm.expense_date, value => updateExpenseField('expense_date', value), 'AAAA-MM-JJ')}
                      {renderInput('Désignation / Motif *', expenseForm.designation, value => updateExpenseField('designation', value), 'Ex : Achat urgent en route')}
                      {renderInput('Montant (Ar) *', String(expenseForm.amount || ''), value => updateExpenseField('amount', value === '' ? 0 : Number(value)), 'Ex : 80000', { keyboardType: 'numeric' })}

                      <View style={styles.inputGroup}>
                        <Text style={styles.inputLabel}>Catégorie</Text>
                        <View style={styles.categoryOptions}>
                          {([
                            ['purchase', 'Achat'],
                            ['urgent', 'Urgence'],
                            ['transport', 'Transport'],
                            ['supplies', 'Fournitures'],
                            ['other', 'Autre'],
                          ] as [RecouvrementExpenseCategory, string][]).map(([category, label]) => {
                            const selected = expenseForm.category === category;
                            return (
                              <Pressable key={category} style={[styles.categoryOption, selected && styles.categoryOptionSelected]} onPress={() => updateExpenseField('category', category)}>
                                <Text style={[styles.categoryOptionText, selected && styles.categoryOptionTextSelected]}>{label}</Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>

                      {renderInput('Observation', expenseForm.observation || '', value => updateExpenseField('observation', value), 'Détail supplémentaire...', { multiline: true, height: 75 })}

                      <Pressable style={[styles.saveButton, expenseSaving && styles.disabledButton]} onPress={handleSaveExpense} disabled={expenseSaving}>
                        {expenseSaving ? <ActivityIndicator color={C.black} /> : <Text style={styles.saveButtonText}>{editingExpenseId !== null ? 'Enregistrer les modifications' : 'Enregistrer la dépense'}</Text>}
                      </Pressable>
                      <Pressable style={styles.cancelButton} onPress={closeExpenseForm} disabled={expenseSaving}><Text style={styles.cancelButtonText}>Annuler</Text></Pressable>
                    </View>
                  )}

                  {/* FILTRE DES DEPENSES */}
                  <View style={styles.expenseHistoryHeader}>
                    <Text style={styles.sectionTitle}>Historique des dépenses</Text>
                    <Text style={styles.sectionSubtitle}>{filteredExpenses.length} dépense(s) affichée(s)</Text>
                  </View>

                  {renderPeriodFilter(expensePeriod, 'expense')}

                  <View style={styles.expensePeriodTotal}>
                    <View>
                      <Text style={styles.expensePeriodTotalLabel}>TOTAL DES DÉPENSES DE LA PÉRIODE</Text>
                      <Text style={styles.expensePeriodTotalHint}>
                        {expensePeriod.start || expensePeriod.end
                          ? `${formatDate(expensePeriod.start || '')} ${expensePeriod.end ? `au ${formatDate(expensePeriod.end)}` : ''}`
                          : 'Toutes les dates'}
                      </Text>
                    </View>
                    <Text style={styles.expensePeriodTotalAmount}>{formatAmount(filteredExpenseTotal)}</Text>
                  </View>

                  {filteredExpenses.length === 0 ? (
                    <View style={styles.emptyExpense}>
                      <Text style={styles.emptyExpenseIcon}>▤</Text>
                      <Text style={styles.emptyTitle}>Aucune dépense</Text>
                      <Text style={styles.emptyText}>
                        {expenses.length > 0 ? 'Aucune dépense pour cette période.' : 'Les dépenses liées à ce paiement apparaîtront ici.'}
                      </Text>
                    </View>
                  ) : filteredExpenses.map(renderExpense)}
                </>
              )}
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

const createStyles = (C: Palette) => StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
header: {
  backgroundColor: C.white,
  paddingHorizontal: 20,
  paddingBottom: 18,
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  borderBottomWidth: 1,
  borderBottomColor: C.border,
  shadowColor: C.shadow,
  shadowOpacity: 0.05,
  shadowOffset: { width: 0, height: 2 },
  shadowRadius: 4,
  elevation: 2,
},
  headerSubtitle: { fontSize: 11, fontWeight: '800', letterSpacing: 1.3, color: C.primaryDark },
  headerTitle: { fontSize: 26, fontWeight: '800', color: C.black, marginTop: 4 },
  headerIcon: { width: 45, height: 45, borderRadius: 14, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' },
  headerIconText: { fontSize: 25, fontWeight: '900', color: C.black },
  listContent: { paddingHorizontal: 16, paddingBottom: 35 },

  // TOTAL CARD
  totalCard: { backgroundColor: C.yellowCard, borderRadius: 18, padding: 20, marginTop: 18, marginBottom: 18, borderWidth: 1, borderColor: C.yellowBorder, shadowColor: C.shadow, shadowOpacity: 0.15, shadowOffset: { width: 0, height: 4 }, shadowRadius: 10, elevation: 4 },
  totalLabel: { color: C.textOnYellow, fontSize: 12, fontWeight: '800', letterSpacing: 1 },
  totalAmount: { fontSize: 30, fontWeight: '900', color: C.text, marginTop: 10 },
  totalDescription: { color: C.textOnYellow, fontSize: 13, marginTop: 5 },

  // SEARCH
  searchContainer: { height: 52, backgroundColor: C.white, borderRadius: 12, borderWidth: 1, borderColor: C.border, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, shadowColor: C.shadow, shadowOpacity: 0.04, shadowOffset: { width: 0, height: 2 }, shadowRadius: 4, elevation: 1 },
  searchIcon: { fontSize: 25, color: C.muted, marginRight: 9 },
  searchInput: { flex: 1, fontSize: 14, color: C.black },
  clearSearch: { fontSize: 18, color: C.muted, padding: 5 },
  searchCalendarButton: { width: 38, height: 38, borderRadius: 10, borderWidth: 1, borderColor: C.border, backgroundColor: C.input, alignItems: 'center', justifyContent: 'center', marginLeft: 8 },

  // DATE FILTER
  periodFilter: { backgroundColor: C.white, borderRadius: 13, padding: 13, marginTop: 13, borderWidth: 1, borderColor: C.border },
  periodFilterHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  periodFilterTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  periodFilterTitle: { fontSize: 13, fontWeight: '900', color: C.text },
  resetPeriodButton: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4, paddingHorizontal: 5 },
  resetPeriodText: { fontSize: 11, fontWeight: '800', color: C.danger },
  customPeriodHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, marginBottom: 7 },
  customPeriodLabel: { fontSize: 12, color: C.text, fontWeight: '800' },
  dateFormatHint: { fontSize: 10, color: C.muted },
  singleCalendarRow: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 12 },
  singleCalendarButton: { width: 42, height: 40, borderRadius: 11, borderWidth: 1, borderColor: C.border, backgroundColor: C.input, alignItems: 'center', justifyContent: 'center' },
  singleCalendarButtonActive: { borderColor: C.yellowBorder, backgroundColor: C.lightYellow },
  periodDateRow: { flexDirection: 'row', gap: 9 },
  periodDatePicker: { flex: 1, borderRadius: 10, borderWidth: 1, borderColor: C.border, backgroundColor: C.input, paddingHorizontal: 10, paddingVertical: 9 },
  periodDateLabel: { fontSize: 11, color: C.muted, marginBottom: 6, fontWeight: '700' },
  periodDatePickerValue: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 },
  periodDatePickerText: { fontSize: 12, color: C.text, fontWeight: '800' },
  periodDatePlaceholder: { color: C.muted, fontWeight: '500' },
  periodError: { color: C.danger, fontSize: 11, marginTop: 8, fontWeight: '700' },

  // CUSTOM CALENDAR MODAL
  calendarOverlay: { flex: 1, backgroundColor: C.overlay, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 18 },
  calendarModal: { width: '100%', maxWidth: 410, backgroundColor: C.background, borderRadius: 22, padding: 17, borderWidth: 1, borderColor: C.border },
  calendarHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 17 },
  calendarEyebrow: { fontSize: 10, fontWeight: '900', color: C.primaryDark, letterSpacing: 1, marginBottom: 5 },
  calendarTitle: { fontSize: 19, fontWeight: '900', color: C.text },
  calendarCloseButton: { width: 37, height: 37, borderRadius: 11, backgroundColor: C.softBackground, alignItems: 'center', justifyContent: 'center', marginLeft: 10 },
  calendarSelectedDate: { flexDirection: 'row', alignItems: 'center', gap: 9, padding: 12, borderRadius: 11, borderWidth: 1, borderColor: C.yellowBorder, backgroundColor: C.lightYellow, marginBottom: 16 },
  calendarSelectedDateText: { color: C.textOnYellow, fontSize: 13, fontWeight: '900' },
  calendarDateFields: { flexDirection: 'row', gap: 9, marginBottom: 18 },
  calendarDateField: { flex: 1, padding: 11, borderRadius: 11, borderWidth: 1, borderColor: C.border, backgroundColor: C.white },
  calendarDateFieldActive: { borderColor: C.yellowBorder, backgroundColor: C.lightYellow },
  calendarDateFieldLabel: { fontSize: 9, fontWeight: '900', color: C.muted, marginBottom: 7 },
  calendarDateFieldValue: { fontSize: 12, fontWeight: '900', color: C.text },
  calendarMonthNavigation: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 13 },
  calendarMonthArrow: { width: 37, height: 37, borderRadius: 10, backgroundColor: C.white, borderWidth: 1, borderColor: C.border, alignItems: 'center', justifyContent: 'center' },
  calendarMonthTitle: { fontSize: 15, fontWeight: '900', color: C.text },
  calendarWeekDays: { flexDirection: 'row', marginBottom: 6 },
  calendarWeekDayCell: { width: '14.2857%', alignItems: 'center', paddingVertical: 6 },
  calendarWeekDayText: { fontSize: 10, fontWeight: '900', color: C.muted },
  calendarGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calendarDay: { width: '14.2857%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 11 },
  calendarDaySelected: { backgroundColor: C.primary },
  calendarDayToday: { borderWidth: 1.5, borderColor: C.primary },
  calendarDayText: { fontSize: 13, fontWeight: '600', color: C.text },
  calendarDayTextSelected: { color: '#171717', fontWeight: '900' },
  calendarDayTextToday: { color: C.primaryDark, fontWeight: '900' },
  calendarFooter: { flexDirection: 'row', gap: 9, marginTop: 15 },
  calendarResetButton: { flex: 1, height: 42, borderRadius: 10, backgroundColor: C.softBackground, borderWidth: 1, borderColor: C.border, alignItems: 'center', justifyContent: 'center' },
  calendarResetText: { fontSize: 11, fontWeight: '900', color: C.danger },
  calendarTodayButton: { flex: 1, height: 42, borderRadius: 10, backgroundColor: C.lightYellow, borderWidth: 1, borderColor: C.yellowBorder, alignItems: 'center', justifyContent: 'center' },
  calendarTodayText: { fontSize: 11, fontWeight: '900', color: C.primaryDark },
  calendarApplyButton: { height: 48, borderRadius: 11, backgroundColor: C.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 11 },
  calendarApplyText: { fontSize: 13, fontWeight: '900', color: '#171717' },

  // SECTION
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 24, marginBottom: 15 },
  sectionTitle: { fontSize: 20, fontWeight: '800', color: C.black },
  sectionSubtitle: { color: C.muted, fontSize: 13, marginTop: 4 },
  addButton: { backgroundColor: C.primary, paddingHorizontal: 17, paddingVertical: 12, borderRadius: 11, shadowColor: C.shadow, shadowOpacity: 0.15, shadowOffset: { width: 0, height: 3 }, shadowRadius: 5, elevation: 3 },
  addButtonText: { color: '#171717', fontWeight: '800', fontSize: 14 },

  // RECORD CARD
  recordCard: { backgroundColor: C.white, padding: 12, borderRadius: 14, marginBottom: 6, borderWidth: 1, borderColor: C.border, shadowColor: C.shadow, shadowOpacity: 0.055, shadowOffset: { width: 0, height: 3 }, shadowRadius: 7, elevation: 2 },
  recordTop: { flexDirection: 'row', alignItems: 'center' },
  avatar: { width: 43, height: 43, borderRadius: 13, backgroundColor: C.softPrimary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 20, fontWeight: '900', color: C.primaryDark },
  recordInfo: { flex: 1, marginLeft: 11 },
  clientName: { fontSize: 16, fontWeight: '800', color: C.black },
  documentText: { fontSize: 12, color: C.muted, marginTop: 4 },
  amount: { fontSize: 15, fontWeight: '900', color: C.green, marginLeft: 5 },
  recordDivider: { height: StyleSheet.hairlineWidth, backgroundColor: C.border, marginVertical: 9 },
  recordDetails: { flexDirection: 'row', alignItems: 'center', gap: 0 },
  recordDetailItem: { flex: 1, minWidth: 0 },
  recordSectionDivider: { height: StyleSheet.hairlineWidth, backgroundColor: C.border, marginVertical: 7, opacity: 0.9 },
  detailLabel: { fontSize: 12, color: C.muted },
  detailValue: { fontSize: 13, fontWeight: '700', color: C.text, marginTop: 2 },
  referenceText: { fontSize: 12, lineHeight: 16, color: C.text, marginTop: 4 },
  observationText: { fontSize: 12, lineHeight: 16, color: C.muted, marginTop: 5, fontStyle: 'italic' },

  // FINANCIAL SUMMARY
  historyFinancialCard: { backgroundColor: C.softBackground, borderRadius: 12, padding: 10, marginTop: 8, borderWidth: 1, borderColor: C.border },
  historyFinancialTitle: { fontSize: 12, fontWeight: '900', color: C.muted, letterSpacing: 0.7, marginBottom: 7 },
  historyFinancialRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  historyFinancialLabel: { fontSize: 13, color: C.text },
  historyReceived: { fontSize: 14, fontWeight: '800', color: C.green },
  historyExpense: { fontSize: 14, fontWeight: '800', color: C.danger },
  historyFinancialDivider: { height: 1, backgroundColor: C.border, marginVertical: 4 },
  historyRemainingCard: { backgroundColor: C.lightGreen, borderRadius: 10, padding: 9, marginTop: 5, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  historyRemainingLabel: { fontSize: 11, fontWeight: '900', color: C.green, letterSpacing: 0.7 },
  historyRemainingAmount: { fontSize: 20, fontWeight: '900', color: C.green, marginTop: 2 },
  historyRemainingIcon: { fontSize: 23, fontWeight: '900', color: C.green },
  historyFinancialLoading: { padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
  historyFinancialLoadingText: { fontSize: 13, color: C.muted },

  // EXPENSE BUTTON
  expenseButton: { marginTop: 8, padding: 9, borderRadius: 12, backgroundColor: C.primary, flexDirection: 'row', alignItems: 'center', gap: 11, shadowColor: C.shadow, shadowOpacity: 0.12, shadowOffset: { width: 0, height: 2 }, shadowRadius: 4, elevation: 2 },
  expenseButtonPlus: { width: 32, height: 32, borderRadius: 9, backgroundColor: '#171717', color: C.primary, fontSize: 25, fontWeight: '700', textAlign: 'center', textAlignVertical: 'center', overflow: 'hidden' },
  expenseButtonInfo: { flex: 1 },
  expenseButtonTitle: { fontSize: 15, fontWeight: '900', color: '#171717' },
  expenseButtonSubtitle: { fontSize: 12, color: '#594700', marginTop: 1 },
  expenseButtonArrow: { fontSize: 27, fontWeight: '700', color: '#171717' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 7, marginLeft: 8 },
  editButton: { width: 36, height: 36, borderRadius: 10, backgroundColor: C.lightBlue, alignItems: 'center', justifyContent: 'center' },
  deleteButton: { width: 36, height: 36, borderRadius: 10, backgroundColor: C.lightRed, alignItems: 'center', justifyContent: 'center' },

  // EMPTY
  emptyContainer: { alignItems: 'center', paddingVertical: 45, paddingHorizontal: 20 },
  emptyIcon: { fontSize: 38, color: C.primaryDark },
  emptyTitle: { fontSize: 17, fontWeight: '800', color: C.black, marginTop: 12 },
  emptyText: { fontSize: 13, color: C.muted, textAlign: 'center', marginTop: 7, lineHeight: 20 },

  // MODALS
  modalOverlay: { flex: 1, backgroundColor: C.overlay, justifyContent: 'flex-end' },
  modalContainer: { backgroundColor: C.background, borderTopLeftRadius: 23, borderTopRightRadius: 23, maxHeight: '94%', paddingBottom: Platform.OS === 'ios' ? 25 : 12 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 19, backgroundColor: C.white, borderTopLeftRadius: 23, borderTopRightRadius: 23, borderBottomWidth: 1, borderBottomColor: C.border },
  modalTitle: { fontSize: 20, fontWeight: '900', color: C.black },
  modalSubtitle: { fontSize: 13, color: C.muted, marginTop: 4 },
  closeButton: { width: 37, height: 37, borderRadius: 11, backgroundColor: C.background, alignItems: 'center', justifyContent: 'center' },
  closeButtonText: { fontSize: 18, color: C.black, fontWeight: '800' },
  formContent: { padding: 19, paddingBottom: 35 },
  inputGroup: { marginBottom: 16 },
  inputLabel: { fontSize: 13, fontWeight: '800', color: C.text, marginBottom: 8 },
  input: { minHeight: 50, borderRadius: 11, backgroundColor: C.input, borderWidth: 1, borderColor: C.border, paddingHorizontal: 14, fontSize: 15, color: C.black },
  paymentOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  paymentOption: { paddingHorizontal: 14, paddingVertical: 12, borderRadius: 10, backgroundColor: C.white, borderWidth: 1, borderColor: C.border, alignItems: 'center' },
  paymentOptionSelected: { backgroundColor: C.primary, borderColor: C.primary },
  paymentOptionText: { fontSize: 13, fontWeight: '700', color: C.text },
  paymentOptionTextSelected: { color: '#171717', fontWeight: '900' },
  saveButton: { backgroundColor: C.primary, minHeight: 54, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 7, shadowColor: C.shadow, shadowOpacity: 0.15, shadowOffset: { width: 0, height: 3 }, shadowRadius: 5, elevation: 3 },
  disabledButton: { opacity: 0.6 },
  saveButtonText: { fontSize: 14, fontWeight: '900', color: '#171717' },
  cancelButton: { padding: 14, alignItems: 'center', marginTop: 5 },
  cancelButtonText: { fontSize: 14, fontWeight: '700', color: C.muted },

  // EXPENSE MODAL
  expenseModalContainer: { backgroundColor: C.background, borderTopLeftRadius: 23, borderTopRightRadius: 23, height: '94%', overflow: 'hidden' },
  expenseModalContent: { padding: 17, paddingBottom: 40 },
  expenseLoading: { paddingVertical: 30, alignItems: 'center' },
  loadingText: { fontSize: 14, color: C.muted, marginTop: 12 },
  summaryCard: { backgroundColor: C.white, padding: 16, borderRadius: 15, borderWidth: 1, borderColor: C.border, shadowColor: C.shadow, shadowOpacity: 0.05, shadowOffset: { width: 0, height: 2 }, shadowRadius: 4, elevation: 2 },
  summaryTitle: { fontSize: 16, fontWeight: '900', color: C.black, marginBottom: 15 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  summaryLabel: { fontSize: 14, color: C.muted },
  summaryValue: { fontSize: 14, fontWeight: '800', color: C.black },
  summaryExpense: { fontSize: 14, fontWeight: '800', color: C.danger },
  summaryDivider: { height: 1, backgroundColor: C.border, marginVertical: 5 },
  remainingCard: { backgroundColor: C.lightGreen, padding: 14, borderRadius: 11, marginTop: 10 },
  remainingLabel: { fontSize: 11, fontWeight: '900', color: C.green, letterSpacing: 0.8 },
  remainingAmount: { fontSize: 26, fontWeight: '900', color: C.green, marginTop: 6 },
  addExpenseButton: { backgroundColor: '#171717', borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 14, shadowColor: C.shadow, shadowOpacity: 0.15, shadowOffset: { width: 0, height: 3 }, shadowRadius: 5, elevation: 3 },
  addExpenseButtonText: { color: C.primary, fontWeight: '900', fontSize: 15 },
  expenseFormCard: { backgroundColor: C.white, borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: 15, marginTop: 15 },
  expenseFormHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 17 },
  expenseFormTitle: { fontSize: 16, fontWeight: '900', color: C.black },
  formCloseText: { fontSize: 20, color: C.muted, paddingHorizontal: 5 },
  categoryOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  categoryOption: { paddingHorizontal: 13, paddingVertical: 11, borderRadius: 9, borderWidth: 1, borderColor: C.border, backgroundColor: C.white },
  categoryOptionSelected: { backgroundColor: C.primary, borderColor: C.primary },
  categoryOptionText: { fontSize: 13, fontWeight: '700', color: C.text },
  categoryOptionTextSelected: { color: '#171717', fontWeight: '900' },
  expenseHistoryHeader: { marginTop: 24, marginBottom: 13 },

  // TOTAL DEPENSES FILTREES
  expensePeriodTotal: { backgroundColor: C.yellowCard, borderColor: C.yellowBorder, borderWidth: 1, borderRadius: 12, padding: 13, marginBottom: 13, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  expensePeriodTotalLabel: { color: C.textOnYellow, fontSize: 10, fontWeight: '900', letterSpacing: 0.4 },
  expensePeriodTotalHint: { color: C.textOnYellow, fontSize: 11, marginTop: 5 },
  expensePeriodTotalAmount: { color: C.text, fontSize: 17, fontWeight: '900', textAlign: 'right' },

  // EXPENSE CARDS
  expenseCard: { backgroundColor: C.white, borderWidth: 1, borderColor: C.border, borderRadius: 12, padding: 14, marginBottom: 6, shadowColor: C.shadow, shadowOpacity: 0.04, shadowOffset: { width: 0, height: 2 }, shadowRadius: 3, elevation: 1 },
  expenseCardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  expenseInfo: { flex: 1, paddingRight: 10 },
  expenseName: { fontSize: 15, fontWeight: '800', color: C.black },
  expenseMeta: { fontSize: 13, color: C.muted, marginTop: 5 },
  expenseObservation: { fontSize: 13, color: C.muted, marginTop: 6 },
  expenseAmount: { fontSize: 14, fontWeight: '900', color: C.danger },
  expenseActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 9, marginTop: 12 },
  smallEditButton: { backgroundColor: C.lightYellow, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 8 },
  smallEditText: { fontSize: 13, fontWeight: '800', color: C.primaryDark },
  smallDeleteButton: { backgroundColor: C.lightRed, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 8 },
  smallDeleteText: { fontSize: 13, fontWeight: '800', color: C.danger },
  emptyExpense: { backgroundColor: C.white, padding: 25, alignItems: 'center', borderRadius: 13, borderWidth: 1, borderColor: C.border },
  emptyExpenseIcon: { fontSize: 30, color: C.primaryDark },

  // CLIENT SELECTOR
  clientSelector: { minHeight: 54, borderRadius: 11, backgroundColor: C.input, borderWidth: 1, borderColor: C.border, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center' },
  clientSelectorText: { fontSize: 15, color: C.black, fontWeight: '700' },
  clientSelectorPlaceholder: { color: C.muted, fontWeight: '500' },
  clientSelectorMeta: { fontSize: 11, color: C.muted, marginTop: 2 },
  clientSelectorArrow: { fontSize: 26, color: C.muted, fontWeight: '700', marginLeft: 8 },
  clearClientButton: { marginTop: 7, alignSelf: 'flex-start' },
  clearClientText: { fontSize: 12, color: C.danger, fontWeight: '800' },

  // CLIENT PICKER MODAL
  clientPickerContainer: { backgroundColor: C.background, borderTopLeftRadius: 23, borderTopRightRadius: 23, maxHeight: '92%', height: '85%', overflow: 'hidden' },
  clientSearchWrapper: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.input, marginHorizontal: 14, marginTop: 12, marginBottom: 4, paddingHorizontal: 12, borderRadius: 11, borderWidth: 1, borderColor: C.border, height: 48 },
  clientSearchInput: { flex: 1, fontSize: 14, color: C.black },
  clientListLoading: { paddingVertical: 30, alignItems: 'center' },
  clientListEmpty: { paddingVertical: 20, alignItems: 'center' },
  clientListEmptyText: { color: C.muted, fontSize: 14, textAlign: 'center' },
  clientItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.white, padding: 12, borderRadius: 12, marginBottom: 9, borderWidth: 1, borderColor: C.border },
  clientItemAvatar: { width: 42, height: 42, borderRadius: 12, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  clientItemAvatarText: { fontSize: 18, fontWeight: '900', color: '#171717' },
  clientItemName: { fontSize: 15, fontWeight: '800', color: C.black },
  clientItemMeta: { fontSize: 12, color: C.muted, marginTop: 2 },
  clientItemArrow: { fontSize: 24, color: C.muted, fontWeight: '700', marginLeft: 6 },

});

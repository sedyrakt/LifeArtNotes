
/**
 * LIFE'S ART NOTES
 * GESTION DES EMBALLAGES
 *
 * File: app/emballage.tsx
 *
 * - Catalogue, recherche et pagination
 * - CRUD complet
 * - Taille / Forme / PU / Fournisseurs / Date d'achat
 * - Calendrier modal pour la date d'achat
 * - Calendrier modal pour filtrer par date d'achat
 * - Alertes stock minimum
 * - Mode clair / sombre
 * - Responsive mobile / tablette
 * - SQLite 100% Offline
 * - Safe Area / Status Bar responsive
 * - Navigation retour Expo Router
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
  useColorScheme,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

import {
  createEmballage,
  updateEmballage,
  deleteEmballage,
  getAllEmballages,
  getEmballageStats,
  getLowStockEmballages,
  formatEmballagePrice,
  getEmballageCategoryLabel,
  getEmballageUnitLabel,
  EMBALLAGE_CATEGORIES,
  EMBALLAGE_UNITS,
} from '../services/emballage.service';

import type {
  Emballage,
  EmballageCategory,
  EmballageUnit,
  CreateEmballageInput,
  EmballageStats,
  EmballageStockAlert,
} from '../services/emballage.service';

// ======================================================
// CONSTANTES
// ======================================================

const COLORS = {
  primary: '#E5AC32',
  primaryDark: '#C58B16',
  success: '#16A36A',
  danger: '#E05252',
  warning: '#E99B26',
};

const FONT = {
  xs: 11,
  sm: 13,
  base: 14,
  md: 16,
  lg: 18,
  title: 27,
  display: 30,
};

const PAGE_SIZE = 6;

const MONTHS = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
];

const WEEK_DAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

const pad2 = (value: number) => String(value).padStart(2, '0');

const toDateKey = (date: Date) =>
  `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;

const parseDateKey = (value?: string | null): Date | null => {
  if (!value) return null;

  const match = String(value)
    .slice(0, 10)
    .match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);

  const date = new Date(year, month, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month ||
    date.getDate() !== day
  ) {
    return null;
  }

  return date;
};

const formatDate = (date?: string | null) => {
  if (!date) return 'Non renseignée';

  const parsed = parseDateKey(date);

  if (!parsed) return String(date).slice(0, 10);

  return `${pad2(parsed.getDate())}/${pad2(parsed.getMonth() + 1)}/${parsed.getFullYear()}`;
};

const getCalendarCells = (year: number, month: number) => {
  const firstDay = new Date(year, month, 1);
  const mondayOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPreviousMonth = new Date(year, month, 0).getDate();

  return Array.from({ length: 42 }, (_, index) => {
    const dayNumber = index - mondayOffset + 1;

    if (dayNumber < 1) {
      return {
        day: daysInPreviousMonth + dayNumber,
        date: new Date(year, month - 1, daysInPreviousMonth + dayNumber),
        outside: true,
      };
    }

    if (dayNumber > daysInMonth) {
      return {
        day: dayNumber - daysInMonth,
        date: new Date(year, month + 1, dayNumber - daysInMonth),
        outside: true,
      };
    }

    return {
      day: dayNumber,
      date: new Date(year, month, dayNumber),
      outside: false,
    };
  });
};

// ======================================================
// STYLES
// ======================================================

function createStyles(dark: boolean) {
  const c = {
    background: dark ? '#151515' : '#F5F6F8',
    surface: dark ? '#202020' : '#FFFFFF',
    card: dark ? '#222222' : '#FFFFFF',
    text: dark ? '#F5F5F5' : '#20242B',
    muted: dark ? '#A0A0A0' : '#858B95',
    border: dark ? '#383838' : '#E8E9ED',
    input: dark ? '#292929' : '#F7F7F8',
  };

  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: c.background,
    },
    scroll: {
      flex: 1,
    },
    content: {
      paddingHorizontal: 18,
      paddingTop: 0,
      paddingBottom: 45,
      width: '100%',
      maxWidth: 950,
      alignSelf: 'center',
    },

    // HEADER
    header: {
      paddingTop: 12,
      marginBottom: 22,
    },
    headerTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 14,
    },
    backButton: {
      width: 43,
      height: 43,
      borderRadius: 13,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
    },
    headerTextContainer: {
      flex: 1,
      minWidth: 0,
    },
    headerTitle: {
      fontSize: FONT.title,
      fontWeight: '900',
      color: c.text,
      letterSpacing: -0.6,
    },
    headerSubtitle: {
      fontSize: FONT.sm,
      color: c.muted,
      marginTop: 5,
    },

    // TITRES ET STATISTIQUES
    sectionTitle: {
      color: c.text,
      fontSize: FONT.lg,
      fontWeight: '800',
      marginBottom: 13,
    },
    statsGrid: {
      marginBottom: 25,
    },
    statCard: {
      width: '100%',
      backgroundColor: c.card,
      borderRadius: 17,
      padding: 20,
      borderWidth: 1,
      borderColor: c.border,
      flexDirection: 'row',
      alignItems: 'center',
    },
    statIndicator: {
      width: 5,
      height: 48,
      borderRadius: 5,
      backgroundColor: COLORS.primary,
      marginRight: 16,
    },
    statLabel: {
      color: c.muted,
      fontSize: FONT.base,
      fontWeight: '700',
    },
    statValue: {
      color: c.text,
      fontSize: FONT.display,
      fontWeight: '900',
      marginTop: 5,
    },

    // ALERTES
    alertCard: {
      backgroundColor: dark ? '#38251D' : '#FFF0E7',
      borderWidth: 1,
      borderColor: dark ? '#63402D' : '#F7D7C3',
      borderRadius: 16,
      padding: 16,
      marginBottom: 24,
    },
    alertHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 10,
    },
    alertTitle: {
      fontSize: FONT.md,
      color: dark ? '#FFD1A6' : '#A65D26',
      fontWeight: '800',
    },
    alertCount: {
      color: '#FFFFFF',
      backgroundColor: COLORS.danger,
      borderRadius: 12,
      overflow: 'hidden',
      paddingHorizontal: 10,
      paddingVertical: 5,
      fontSize: FONT.xs,
      fontWeight: '800',
    },
    alertItem: {
      paddingVertical: 11,
      borderTopWidth: 1,
      borderTopColor: dark ? '#63402D' : '#F3D7C6',
    },
    alertItemName: {
      color: c.text,
      fontSize: FONT.base,
      fontWeight: '700',
    },
    alertItemStock: {
      color: COLORS.danger,
      fontSize: FONT.sm,
      marginTop: 5,
    },

    // RECHERCHE ET FILTRE CALENDRIER
    searchBox: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.surface,
      borderRadius: 13,
      borderWidth: 1,
      borderColor: c.border,
      paddingHorizontal: 12,
      height: 54,
      marginBottom: 10,
    },
    searchIcon: {
      marginRight: 9,
    },
    searchInput: {
      flex: 1,
      minWidth: 0,
      color: c.text,
      fontSize: FONT.base,
      paddingVertical: 0,
    },
    searchCalendarButton: {
      width: 40,
      height: 40,
      borderRadius: 10,
      backgroundColor: dark ? '#39301F' : '#FFF3D6',
      alignItems: 'center',
      justifyContent: 'center',
      marginLeft: 7,
      borderWidth: 1,
      borderColor: dark ? '#594725' : '#F4E2B8',
    },
    searchCalendarButtonActive: {
      backgroundColor: COLORS.primary,
      borderColor: COLORS.primary,
    },
    filterInfoRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: dark ? '#39301F' : '#FFF6E2',
      borderWidth: 1,
      borderColor: dark ? '#594725' : '#F1DEB3',
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 9,
      marginBottom: 13,
    },
    filterInfoText: {
      flex: 1,
      color: dark ? '#F5D58E' : '#92620A',
      fontSize: FONT.xs,
      fontWeight: '800',
    },
    filterClearButton: {
      padding: 4,
      marginLeft: 8,
    },

    // TOOLBAR
    toolbar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 15,
    },
    resultText: {
      color: c.muted,
      fontSize: FONT.sm,
      fontWeight: '600',
    },
    addButton: {
      backgroundColor: COLORS.primary,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 12,
      paddingHorizontal: 17,
      paddingVertical: 12,
    },
    addButtonText: {
      color: '#222222',
      fontSize: FONT.sm,
      fontWeight: '900',
    },

    // CARTE EMBALLAGE
    itemCard: {
      backgroundColor: c.card,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 17,
      padding: 16,
      marginBottom: 13,
      overflow: 'hidden',
    },
    itemTopLine: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      marginBottom: 13,
    },
    itemIdentity: {
      flex: 1,
      marginRight: 10,
    },
    itemName: {
      color: c.text,
      fontSize: FONT.md,
      fontWeight: '900',
      lineHeight: 22,
    },
    itemReference: {
      color: c.muted,
      fontSize: FONT.xs,
      marginTop: 4,
    },
    itemActionsTop: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    topIconButton: {
      width: 37,
      height: 37,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    editIconButton: {
      backgroundColor: dark ? '#39301F' : '#FFF3D6',
    },
    deleteIconButton: {
      backgroundColor: dark ? '#422323' : '#FFF0F0',
    },
    categoryBadge: {
      backgroundColor: dark ? '#39301F' : '#FFF3D6',
      borderRadius: 8,
      paddingHorizontal: 10,
      paddingVertical: 7,
      alignSelf: 'flex-start',
    },
    categoryText: {
      color: dark ? '#F5C65F' : '#92620A',
      fontSize: FONT.xs,
      fontWeight: '800',
    },
    itemDateRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: dark ? '#2A2A2A' : '#F7F7F8',
      borderRadius: 9,
      paddingHorizontal: 10,
      paddingVertical: 9,
      marginBottom: 13,
    },
    itemDateText: {
      color: c.muted,
      fontSize: FONT.xs,
      fontWeight: '700',
      marginLeft: 8,
    },
    itemDetails: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      marginBottom: 13,
    },
    detailChip: {
      backgroundColor: dark ? '#2B2B2B' : '#F5F6F8',
      borderRadius: 8,
      paddingHorizontal: 10,
      paddingVertical: 7,
    },
    detailText: {
      color: c.muted,
      fontSize: FONT.xs,
      fontWeight: '600',
    },
    supplierBox: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 13,
    },
    supplierLabel: {
      color: c.muted,
      fontSize: FONT.xs,
      fontWeight: '800',
      marginRight: 6,
    },
    supplierValue: {
      color: c.text,
      fontSize: FONT.xs,
      fontWeight: '700',
      flex: 1,
    },
    itemDivider: {
      height: 1,
      backgroundColor: c.border,
      marginBottom: 13,
    },
    itemFinancialRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },
    priceBox: {
      flex: 1,
    },
    priceLabel: {
      color: c.muted,
      fontSize: FONT.xs,
      fontWeight: '800',
      letterSpacing: 0.3,
    },
    priceValue: {
      color: c.text,
      fontSize: FONT.lg,
      fontWeight: '900',
      marginTop: 5,
    },
    stockBox: {
      alignItems: 'flex-end',
      minWidth: 105,
    },
    stockLabel: {
      fontSize: FONT.xs,
      color: c.muted,
      fontWeight: '700',
      marginBottom: 5,
    },
    stockValue: {
      fontSize: FONT.lg,
      fontWeight: '900',
    },
    statusRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 14,
    },
    statusBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: 8,
    },
    statusDot: {
      width: 7,
      height: 7,
      borderRadius: 5,
      marginRight: 6,
    },
    statusText: {
      fontSize: FONT.xs,
      fontWeight: '800',
    },

    // PAGINATION
    paginationContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: c.card,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 14,
      padding: 11,
      marginTop: 5,
      marginBottom: 20,
    },
    paginationButton: {
      width: 42,
      height: 40,
      borderRadius: 10,
      backgroundColor: c.input,
      alignItems: 'center',
      justifyContent: 'center',
    },
    paginationButtonDisabled: {
      opacity: 0.35,
    },
    paginationCenter: {
      flex: 1,
      alignItems: 'center',
    },
    paginationPage: {
      color: c.text,
      fontSize: FONT.sm,
      fontWeight: '900',
    },
    paginationInfo: {
      color: c.muted,
      fontSize: FONT.xs,
      marginTop: 3,
    },

    // VIDE
    emptyContainer: {
      backgroundColor: c.card,
      borderRadius: 18,
      padding: 28,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: c.border,
    },
    emptyTitle: {
      color: c.text,
      fontSize: FONT.lg,
      fontWeight: '800',
      textAlign: 'center',
    },
    emptyDescription: {
      color: c.muted,
      fontSize: FONT.base,
      textAlign: 'center',
      marginTop: 8,
      lineHeight: 22,
    },

    // BOTTOM SHEET FORMULAIRE
    bottomSheetOverlay: {
      flex: 1,
      width: '100%',
      backgroundColor: 'rgba(0,0,0,0.58)',
      justifyContent: 'flex-end',
      alignItems: 'center',
      padding: 0,
    },
    bottomSheetContent: {
      backgroundColor: c.background,
      width: '100%',
      maxWidth: 700,
      maxHeight: '92%',
      alignSelf: 'center',
      marginBottom: 0,
      borderTopLeftRadius: 25,
      borderTopRightRadius: 25,
      paddingTop: 20,
      paddingBottom: 0,
      overflow: 'hidden',
    },
    modalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 20,
      paddingBottom: 17,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
      backgroundColor: c.surface,
    },
    modalHeaderText: {
      flex: 1,
    },
    modalTitle: {
      color: c.text,
      fontSize: 20,
      fontWeight: '900',
    },
    modalSubtitle: {
      color: c.muted,
      fontSize: FONT.xs,
      marginTop: 5,
    },
    closeButton: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: c.input,
      alignItems: 'center',
      justifyContent: 'center',
      marginLeft: 10,
    },
    modalBody: {
      paddingHorizontal: 20,
      paddingTop: 17,
      paddingBottom: 25,
    },
    fieldLabel: {
      color: c.text,
      fontSize: FONT.base,
      fontWeight: '800',
      marginBottom: 8,
      marginTop: 16,
    },
    fieldInput: {
      backgroundColor: c.input,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: c.border,
      color: c.text,
      paddingHorizontal: 14,
      paddingVertical: 13,
      fontSize: FONT.base,
      minHeight: 49,
    },
    fieldRow: {
      flexDirection: 'row',
      gap: 11,
    },
    fieldColumn: {
      flex: 1,
      minWidth: 0,
    },
    optionScroll: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    optionButton: {
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.input,
      borderRadius: 9,
      paddingHorizontal: 13,
      paddingVertical: 10,
    },
    optionButtonActive: {
      borderColor: COLORS.primary,
      backgroundColor: dark ? '#493A1D' : '#FFF1CE',
    },
    optionText: {
      color: c.muted,
      fontSize: FONT.sm,
      fontWeight: '700',
    },
    optionTextActive: {
      color: dark ? '#FFE1A0' : '#8B610E',
    },
    modalFooter: {
      flexDirection: 'row',
      gap: 10,
      padding: 17,
      borderTopWidth: 1,
      borderTopColor: c.border,
      backgroundColor: c.surface,
    },
    cancelButton: {
      flex: 1,
      backgroundColor: c.input,
      padding: 15,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cancelText: {
      color: c.text,
      fontWeight: '800',
      fontSize: FONT.base,
    },
    saveButton: {
      flex: 1,
      backgroundColor: COLORS.primary,
      padding: 15,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    saveText: {
      color: '#222222',
      fontWeight: '900',
      fontSize: FONT.base,
    },

    // CHAMP DATE DU FORMULAIRE
    dateField: {
      minHeight: 49,
      backgroundColor: c.input,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: c.border,
      paddingHorizontal: 14,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    dateFieldText: {
      color: c.text,
      fontSize: FONT.base,
      fontWeight: '600',
    },
    dateFieldPlaceholder: {
      color: c.muted,
      fontSize: FONT.base,
    },
    dateFieldIcon: {
      color: COLORS.primaryDark,
    },

    // CALENDRIER MODAL
    calendarOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.58)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: 18,
    },
    calendarCard: {
      width: '100%',
      maxWidth: 420,
      backgroundColor: c.surface,
      borderRadius: 22,
      padding: 18,
      borderWidth: 1,
      borderColor: c.border,
    },
    calendarTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 18,
    },
    calendarTitle: {
      color: c.text,
      fontSize: 19,
      fontWeight: '900',
    },
    calendarSubtitle: {
      color: c.muted,
      fontSize: FONT.xs,
      marginTop: 5,
    },
    calendarClose: {
      width: 35,
      height: 35,
      borderRadius: 10,
      backgroundColor: c.input,
      alignItems: 'center',
      justifyContent: 'center',
    },
    calendarMonthRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 16,
    },
    calendarMonthTitle: {
      color: c.text,
      fontSize: 17,
      fontWeight: '900',
      textTransform: 'capitalize',
    },
    calendarArrow: {
      width: 38,
      height: 38,
      borderRadius: 11,
      backgroundColor: c.input,
      alignItems: 'center',
      justifyContent: 'center',
    },
    weekRow: {
      flexDirection: 'row',
      marginBottom: 8,
    },
    weekDay: {
      flex: 1,
      textAlign: 'center',
      color: c.muted,
      fontSize: 11,
      fontWeight: '800',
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
    calendarDaySelected: {
      backgroundColor: COLORS.primary,
    },
    calendarDayToday: {
      borderWidth: 1.5,
      borderColor: COLORS.primary,
    },
    calendarDayText: {
      color: c.text,
      fontSize: 14,
      fontWeight: '700',
    },
    calendarDayOutsideText: {
      color: dark ? '#626262' : '#C3C6CC',
    },
    calendarDaySelectedText: {
      color: '#222222',
      fontWeight: '900',
    },
    calendarFooter: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 18,
    },
    calendarFooterButton: {
      flex: 1,
      borderRadius: 11,
      paddingVertical: 13,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: c.input,
    },
    calendarTodayButton: {
      backgroundColor: COLORS.primary,
    },
    calendarFooterText: {
      color: c.text,
      fontSize: FONT.sm,
      fontWeight: '800',
    },
    calendarTodayText: {
      color: '#222222',
    },
  });
}

// ======================================================
// FORM TYPE
// ======================================================

interface FormState {
  designation: string;
  category: EmballageCategory;
  size: string;
  form: string;
  unit: EmballageUnit;
  unit_price: string;
  supplier: string;
  stock_quantity: string;
  minimum_stock: string;
  purchase_date: string;
  observation: string;
}

const INITIAL_FORM: FormState = {
  designation: '',
  category: 'autre',
  size: '',
  form: '',
  unit: 'piece',
  unit_price: '0',
  supplier: '',
  stock_quantity: '0',
  minimum_stock: '0',
  purchase_date: toDateKey(new Date()),
  observation: '',
};

// ======================================================
// ÉCRAN PRINCIPAL
// ======================================================

export default function EmballageScreen() {
  const colorScheme = useColorScheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const dark = colorScheme === 'dark';

  const styles = useMemo(() => createStyles(dark), [dark]);

  const [emballages, setEmballages] = useState<Emballage[]>([]);
  const [stats, setStats] = useState<EmballageStats | null>(null);
  const [alerts, setAlerts] = useState<EmballageStockAlert[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const [formVisible, setFormVisible] = useState(false);
  const [calendarVisible, setCalendarVisible] = useState(false);
  const [editing, setEditing] = useState<Emballage | null>(null);
  const [form, setForm] = useState<FormState>({ ...INITIAL_FORM });

  // Calendrier de la date d'achat dans le formulaire
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });

  // Calendrier de filtre depuis la barre de recherche
  const [filterCalendarVisible, setFilterCalendarVisible] = useState(false);
  const [filterCalendarMonth, setFilterCalendarMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  const [filterPurchaseDate, setFilterPurchaseDate] = useState<string | null>(null);

  const todayKey = toDateKey(new Date());

  const handleGoBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/dashboard');
    }
  }, [router]);

  // ======================================================
  // CHARGEMENT SQLITE
  // ======================================================

  const loadData = useCallback(async () => {
    try {
      const [emballageData, statsData, alertData] = await Promise.all([
        getAllEmballages(true),
        getEmballageStats(),
        getLowStockEmballages(),
      ]);

      setEmballages(emballageData);
      setStats(statsData);
      setAlerts(alertData);
    } catch (error) {
      console.error('Erreur chargement emballages:', error);

      Alert.alert(
        'Erreur',
        error instanceof Error
          ? error.message
          : 'Impossible de charger les emballages.',
      );
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    const initialize = async () => {
      try {
        await loadData();
      } finally {
        if (mounted) setLoading(false);
      }
    };

    initialize();

    return () => {
      mounted = false;
    };
  }, [loadData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);

    try {
      await loadData();
    } finally {
      setRefreshing(false);
    }
  }, [loadData]);

  // ======================================================
  // RECHERCHE + FILTRE DATE D'ACHAT
  // ======================================================

  const filteredEmballages = useMemo(() => {
    const query = search.trim().toLowerCase();

    return emballages.filter(item => {
      const matchesSearch =
        !query ||
        item.designation.toLowerCase().includes(query) ||
        (item.supplier ?? '').toLowerCase().includes(query) ||
        (item.size ?? '').toLowerCase().includes(query) ||
        (item.form ?? '').toLowerCase().includes(query) ||
        getEmballageCategoryLabel(item.category).toLowerCase().includes(query);

      const itemPurchaseDate = (item.purchase_date ?? '').slice(0, 10);

      const matchesDate =
        !filterPurchaseDate ||
        itemPurchaseDate === filterPurchaseDate;

      return matchesSearch && matchesDate;
    });
  }, [emballages, search, filterPurchaseDate]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredEmballages.length / PAGE_SIZE),
  );

  const paginatedEmballages = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredEmballages.slice(start, start + PAGE_SIZE);
  }, [filteredEmballages, currentPage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, filterPurchaseDate]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  // ======================================================
  // FORMULAIRE
  // ======================================================

  const updateForm = <K extends keyof FormState,>(
    key: K,
    value: FormState[K],
  ) => {
    setForm(previous => ({
      ...previous,
      [key]: value,
    }));
  };

  const openCreateModal = () => {
    setEditing(null);
    setForm({
      ...INITIAL_FORM,
      purchase_date: toDateKey(new Date()),
    });
    setFormVisible(true);
  };

  const openEditModal = (item: Emballage) => {
    setEditing(item);

    setForm({
      designation: item.designation,
      category: item.category,
      size: item.size ?? '',
      form: item.form ?? '',
      unit: item.unit,
      unit_price: String(item.unit_price),
      supplier: item.supplier ?? '',
      stock_quantity: String(item.stock_quantity),
      minimum_stock: String(item.minimum_stock ?? 0),
      purchase_date: item.purchase_date ?? '',
      observation: item.observation ?? '',
    });

    setFormVisible(true);
  };

  const closeFormModal = () => {
    if (saving) return;

    setCalendarVisible(false);
    setFormVisible(false);
    setEditing(null);
    setForm({ ...INITIAL_FORM });
  };

  // ======================================================
  // CALENDRIER DU FORMULAIRE
  // ======================================================

  const openCalendar = () => {
    const date = parseDateKey(form.purchase_date) ?? new Date();

    setCalendarMonth(
      new Date(date.getFullYear(), date.getMonth(), 1),
    );

    setCalendarVisible(true);
  };

  const changeCalendarMonth = (amount: number) => {
    setCalendarMonth(current =>
      new Date(
        current.getFullYear(),
        current.getMonth() + amount,
        1,
      ),
    );
  };

  const selectCalendarDate = (date: Date) => {
    updateForm('purchase_date', toDateKey(date));
    setCalendarVisible(false);
  };

  // ======================================================
  // CALENDRIER FILTRE DEPUIS LA RECHERCHE
  // ======================================================

  const openFilterCalendar = () => {
    const date = parseDateKey(filterPurchaseDate) ?? new Date();

    setFilterCalendarMonth(
      new Date(date.getFullYear(), date.getMonth(), 1),
    );

    setFilterCalendarVisible(true);
  };

  const changeFilterCalendarMonth = (amount: number) => {
    setFilterCalendarMonth(current =>
      new Date(
        current.getFullYear(),
        current.getMonth() + amount,
        1,
      ),
    );
  };

  const selectFilterDate = (date: Date) => {
    setFilterPurchaseDate(toDateKey(date));
    setFilterCalendarVisible(false);
    setCurrentPage(1);
  };

  const resetFilterDate = () => {
    setFilterPurchaseDate(null);
    setFilterCalendarVisible(false);
    setCurrentPage(1);
  };

  // ======================================================
  // ENREGISTREMENT
  // ======================================================

  const handleSave = async () => {
    if (!form.designation.trim()) {
      Alert.alert(
        'Champ obligatoire',
        'Veuillez saisir la désignation de l’emballage.',
      );
      return;
    }

    const price = Number(form.unit_price.replace(',', '.'));
    const stock = Number(form.stock_quantity.replace(',', '.'));
    const minimumStock = Number(form.minimum_stock.replace(',', '.'));

    if (
      !Number.isFinite(price) ||
      !Number.isFinite(stock) ||
      !Number.isFinite(minimumStock) ||
      price < 0 ||
      stock < 0 ||
      minimumStock < 0
    ) {
      Alert.alert(
        'Valeurs invalides',
        'Veuillez vérifier le prix, le stock et le stock minimum.',
      );
      return;
    }

    if (saving) return;

    setSaving(true);

    try {
      const payload: CreateEmballageInput = {
        designation: form.designation.trim(),
        category: form.category,
        size: form.size.trim() || null,
        form: form.form.trim() || null,
        unit: form.unit,
        unit_price: price,
        supplier: form.supplier.trim() || null,
        stock_quantity: stock,
        minimum_stock: editing
          ? (Number.isFinite(minimumStock) ? minimumStock : editing.minimum_stock)
          : minimumStock,
        purchase_date: form.purchase_date.trim() || null,
        observation: form.observation.trim() || null,
        is_active: editing ? editing.is_active : true,
      };

      const isEditing = !!editing;

      if (editing) {
        await updateEmballage(editing.id, payload);
      } else {
        await createEmballage(payload);
      }

      setFormVisible(false);
      setCalendarVisible(false);
      setEditing(null);
      setForm({ ...INITIAL_FORM });

      await loadData();

      Alert.alert(
        'Succès',
        isEditing
          ? 'Emballage modifié avec succès.'
          : 'Emballage ajouté avec succès.',
      );
    } catch (error) {
      Alert.alert(
        'Erreur',
        error instanceof Error
          ? error.message
          : 'Une erreur est survenue.',
      );
    } finally {
      setSaving(false);
    }
  };

  // ======================================================
  // SUPPRESSION
  // ======================================================

  const confirmDelete = (item: Emballage) => {
    Alert.alert(
      'Supprimer cet emballage ?',
      `Voulez-vous supprimer "${item.designation}" ? Cette action est définitive.`,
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
              await deleteEmballage(item.id);
              await loadData();

              Alert.alert('Succès', 'Emballage supprimé.');
            } catch (error) {
              Alert.alert(
                'Erreur',
                error instanceof Error
                  ? error.message
                  : 'Suppression impossible.',
              );
            }
          },
        },
      ],
    );
  };

  // ======================================================
  // STATISTIQUE
  // ======================================================

  const renderStat = (value: number) => (
    <View style={styles.statCard}>
      <View style={styles.statIndicator} />

      <View style={{ flex: 1 }}>
        <Text style={styles.statLabel}>Total emballages</Text>
        <Text style={styles.statValue}>
          {value.toLocaleString('fr-FR')}
        </Text>
      </View>
    </View>
  );

  // ======================================================
  // CARTE EMBALLAGE
  // ======================================================

  const renderItem = (item: Emballage) => {
    const stockEmpty = item.stock_quantity <= 0;

    const stockLow =
      !stockEmpty &&
      item.stock_quantity <= item.minimum_stock;

    const statusColor = stockEmpty
      ? COLORS.danger
      : stockLow
        ? COLORS.warning
        : COLORS.success;

    const statusLabel = stockEmpty
      ? 'Épuisé'
      : stockLow
        ? 'Stock faible'
        : 'Disponible';

    return (
      <View key={item.id} style={styles.itemCard}>
        <View style={styles.itemTopLine}>
          <View style={styles.itemIdentity}>
            <Text style={styles.itemName} numberOfLines={2}>
              {item.designation}
            </Text>

            <Text style={styles.itemReference}>
              EMB-{String(item.id).padStart(4, '0')}
            </Text>

            <View style={[styles.categoryBadge, { marginTop: 8 }]}>
              <Text style={styles.categoryText}>
                {getEmballageCategoryLabel(item.category)}
              </Text>
            </View>
          </View>

          <View style={styles.itemActionsTop}>
            <Pressable
              style={[styles.topIconButton, styles.editIconButton]}
              onPress={() => openEditModal(item)}
              accessibilityRole="button"
              accessibilityLabel="Modifier l'emballage"
              hitSlop={6}
            >
              <Ionicons
                name="create-outline"
                size={19}
                color={COLORS.primaryDark}
              />
            </Pressable>

            <Pressable
              style={[styles.topIconButton, styles.deleteIconButton]}
              onPress={() => confirmDelete(item)}
              accessibilityRole="button"
              accessibilityLabel="Supprimer l'emballage"
              hitSlop={6}
            >
              <Ionicons
                name="trash-outline"
                size={18}
                color={COLORS.danger}
              />
            </Pressable>
          </View>
        </View>

        <View style={styles.itemDateRow}>
      
          <Text style={styles.itemDateText}>
            Date d'achat : {formatDate(item.purchase_date)}
          </Text>
        </View>

        <View style={styles.itemDetails}>
          {!!item.size && (
            <View style={styles.detailChip}>
              <Text style={styles.detailText}>
                Taille : {item.size}
              </Text>
            </View>
          )}

          {!!item.form && (
            <View style={styles.detailChip}>
              <Text style={styles.detailText}>
                Forme : {item.form}
              </Text>
            </View>
          )}

          <View style={styles.detailChip}>
            <Text style={styles.detailText}>
              Unité : {getEmballageUnitLabel(item.unit)}
            </Text>
          </View>
        </View>

        {!!item.supplier && (
          <View style={styles.supplierBox}>
            <Text style={styles.supplierLabel}>FOURNISSEUR</Text>

            <Text style={styles.supplierValue} numberOfLines={1}>
              {item.supplier}
            </Text>
          </View>
        )}

        <View style={styles.itemDivider} />

        <View style={styles.itemFinancialRow}>
          <View style={styles.priceBox}>
            <Text style={styles.priceLabel}>PRIX UNITAIRE</Text>

            <Text style={styles.priceValue}>
              {formatEmballagePrice(item.unit_price)}
            </Text>
          </View>

          <View style={styles.stockBox}>
            <Text style={styles.stockLabel}>STOCK ACTUEL</Text>

            <Text style={[styles.stockValue, { color: statusColor }]}>
              {item.stock_quantity.toLocaleString('fr-FR')}{' '}
              {getEmballageUnitLabel(item.unit)}
            </Text>
          </View>
        </View>

        <View style={styles.statusRow}>
          <View
            style={[
              styles.statusBadge,
              { backgroundColor: statusColor + '20' },
            ]}
          >
            <View
              style={[
                styles.statusDot,
                { backgroundColor: statusColor },
              ]}
            />

            <Text style={[styles.statusText, { color: statusColor }]}>
              {statusLabel}
            </Text>
          </View>
        </View>
      </View>
    );
  };

  // ======================================================
  // MODAL CALENDRIER DATE D'ACHAT
  // ======================================================

  const renderCalendarModal = () => {
    const cells = getCalendarCells(
      calendarMonth.getFullYear(),
      calendarMonth.getMonth(),
    );

    return (
      <Modal
        visible={calendarVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setCalendarVisible(false)}
      >
        <View style={styles.calendarOverlay}>
          <View style={styles.calendarCard}>
            <View style={styles.calendarTop}>
              <View>
                <Text style={styles.calendarTitle}>
                  Choisir une date
                </Text>

                <Text style={styles.calendarSubtitle}>
                  Date d'achat de l'emballage
                </Text>
              </View>

              <Pressable
                style={styles.calendarClose}
                onPress={() => setCalendarVisible(false)}
                accessibilityRole="button"
                accessibilityLabel="Fermer le calendrier"
              >
                <Ionicons
                  name="close"
                  size={21}
                  color={dark ? '#F5F5F5' : '#20242B'}
                />
              </Pressable>
            </View>

            <View style={styles.calendarMonthRow}>
              <Pressable
                style={styles.calendarArrow}
                onPress={() => changeCalendarMonth(-1)}
                accessibilityRole="button"
                accessibilityLabel="Mois précédent"
              >
                <Ionicons
                  name="chevron-back"
                  size={20}
                  color={dark ? '#F5F5F5' : '#20242B'}
                />
              </Pressable>

              <Text style={styles.calendarMonthTitle}>
                {MONTHS[calendarMonth.getMonth()]}{' '}
                {calendarMonth.getFullYear()}
              </Text>

              <Pressable
                style={styles.calendarArrow}
                onPress={() => changeCalendarMonth(1)}
                accessibilityRole="button"
                accessibilityLabel="Mois suivant"
              >
                <Ionicons
                  name="chevron-forward"
                  size={20}
                  color={dark ? '#F5F5F5' : '#20242B'}
                />
              </Pressable>
            </View>

            <View style={styles.weekRow}>
              {WEEK_DAYS.map(day => (
                <Text key={day} style={styles.weekDay}>
                  {day}
                </Text>
              ))}
            </View>

            <View style={styles.calendarGrid}>
              {cells.map((cell, index) => {
                const key = toDateKey(cell.date);
                const isSelected = key === form.purchase_date;
                const isToday = key === todayKey;

                return (
                  <Pressable
                    key={`${key}-${index}`}
                    style={[
                      styles.calendarDay,
                      isToday && styles.calendarDayToday,
                      isSelected && styles.calendarDaySelected,
                    ]}
                    onPress={() => selectCalendarDate(cell.date)}
                    accessibilityRole="button"
                    accessibilityLabel={`${cell.day} ${MONTHS[cell.date.getMonth()]} ${cell.date.getFullYear()}`}
                  >
                    <Text
                      style={[
                        styles.calendarDayText,
                        cell.outside && styles.calendarDayOutsideText,
                        isSelected && styles.calendarDaySelectedText,
                      ]}
                    >
                      {cell.day}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.calendarFooter}>
              <Pressable
                style={styles.calendarFooterButton}
                onPress={() => setCalendarVisible(false)}
              >
                <Text style={styles.calendarFooterText}>
                  Annuler
                </Text>
              </Pressable>

              <Pressable
                style={[
                  styles.calendarFooterButton,
                  styles.calendarTodayButton,
                ]}
                onPress={() => selectCalendarDate(new Date())}
              >
                <Text
                  style={[
                    styles.calendarFooterText,
                    styles.calendarTodayText,
                  ]}
                >
                  Aujourd'hui
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  // ======================================================
  // MODAL CALENDRIER FILTRE DEPUIS LA RECHERCHE
  // ======================================================

  const renderFilterCalendarModal = () => {
    const cells = getCalendarCells(
      filterCalendarMonth.getFullYear(),
      filterCalendarMonth.getMonth(),
    );

    return (
      <Modal
        visible={filterCalendarVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setFilterCalendarVisible(false)}
      >
        <View style={styles.calendarOverlay}>
          <View style={styles.calendarCard}>
            <View style={styles.calendarTop}>
              <View>
                <Text style={styles.calendarTitle}>
                  Filtrer par date
                </Text>

                <Text style={styles.calendarSubtitle}>
                  Date d'achat des emballages
                </Text>
              </View>

              <Pressable
                style={styles.calendarClose}
                onPress={() => setFilterCalendarVisible(false)}
                accessibilityRole="button"
                accessibilityLabel="Fermer le filtre calendrier"
              >
                <Ionicons
                  name="close"
                  size={21}
                  color={dark ? '#F5F5F5' : '#20242B'}
                />
              </Pressable>
            </View>

            <View style={styles.calendarMonthRow}>
              <Pressable
                style={styles.calendarArrow}
                onPress={() => changeFilterCalendarMonth(-1)}
                accessibilityRole="button"
                accessibilityLabel="Mois précédent"
              >
                <Ionicons
                  name="chevron-back"
                  size={20}
                  color={dark ? '#F5F5F5' : '#20242B'}
                />
              </Pressable>

              <Text style={styles.calendarMonthTitle}>
                {MONTHS[filterCalendarMonth.getMonth()]}{' '}
                {filterCalendarMonth.getFullYear()}
              </Text>

              <Pressable
                style={styles.calendarArrow}
                onPress={() => changeFilterCalendarMonth(1)}
                accessibilityRole="button"
                accessibilityLabel="Mois suivant"
              >
                <Ionicons
                  name="chevron-forward"
                  size={20}
                  color={dark ? '#F5F5F5' : '#20242B'}
                />
              </Pressable>
            </View>

            <View style={styles.weekRow}>
              {WEEK_DAYS.map(day => (
                <Text key={day} style={styles.weekDay}>
                  {day}
                </Text>
              ))}
            </View>

            <View style={styles.calendarGrid}>
              {cells.map((cell, index) => {
                const key = toDateKey(cell.date);
                const isSelected = key === filterPurchaseDate;
                const isToday = key === todayKey;

                return (
                  <Pressable
                    key={`${key}-${index}`}
                    style={[
                      styles.calendarDay,
                      isToday && styles.calendarDayToday,
                      isSelected && styles.calendarDaySelected,
                    ]}
                    onPress={() => selectFilterDate(cell.date)}
                    accessibilityRole="button"
                    accessibilityLabel={`${cell.day} ${MONTHS[cell.date.getMonth()]} ${cell.date.getFullYear()}`}
                  >
                    <Text
                      style={[
                        styles.calendarDayText,
                        cell.outside && styles.calendarDayOutsideText,
                        isSelected && styles.calendarDaySelectedText,
                      ]}
                    >
                      {cell.day}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.calendarFooter}>
              <Pressable
                style={styles.calendarFooterButton}
                onPress={resetFilterDate}
              >
                <Text style={styles.calendarFooterText}>
                  Tout afficher
                </Text>
              </Pressable>

              <Pressable
                style={[
                  styles.calendarFooterButton,
                  styles.calendarTodayButton,
                ]}
                onPress={() => selectFilterDate(new Date())}
              >
                <Text
                  style={[
                    styles.calendarFooterText,
                    styles.calendarTodayText,
                  ]}
                >
                  Aujourd'hui
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  // ======================================================
  // FORMULAIRE BOTTOM SHEET
  // ======================================================

  const renderFormModal = () => (
    <Modal
      visible={formVisible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={closeFormModal}
    >
      <KeyboardAvoidingView
        style={styles.bottomSheetOverlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.bottomSheetContent}>
          <View style={styles.modalHeader}>
            <View style={styles.modalHeaderText}>
              <Text style={styles.modalTitle}>
                {editing ? "Modifier l'emballage" : 'Nouvel emballage'}
              </Text>

              <Text style={styles.modalSubtitle}>
                Complétez les informations de l'emballage
              </Text>
            </View>

            <Pressable
              style={styles.closeButton}
              onPress={closeFormModal}
              disabled={saving}
              accessibilityRole="button"
              accessibilityLabel="Fermer"
            >
              <Ionicons
                name="close"
                size={23}
                color={dark ? '#F5F5F5' : '#20242B'}
              />
            </Pressable>
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.modalBody}
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.fieldLabel}>
              Désignation *
            </Text>

            <TextInput
              style={styles.fieldInput}
              placeholder="Ex : Boîte gâteau 20 cm"
              placeholderTextColor={dark ? '#777' : '#999'}
              value={form.designation}
              onChangeText={value => updateForm('designation', value)}
              editable={!saving}
            />

            <Text style={styles.fieldLabel}>
              Catégorie
            </Text>

            <View style={styles.optionScroll}>
              {EMBALLAGE_CATEGORIES.map(category => {
                const active = form.category === category.value;

                return (
                  <Pressable
                    key={category.value}
                    style={[
                      styles.optionButton,
                      active && styles.optionButtonActive,
                    ]}
                    onPress={() => updateForm('category', category.value)}
                    disabled={saving}
                  >
                    <Text
                      style={[
                        styles.optionText,
                        active && styles.optionTextActive,
                      ]}
                    >
                      {category.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.fieldRow}>
              <View style={styles.fieldColumn}>
                <Text style={styles.fieldLabel}>
                  Taille / Dimension
                </Text>

                <TextInput
                  style={styles.fieldInput}
                  placeholder="Ex : 20 cm"
                  placeholderTextColor={dark ? '#777' : '#999'}
                  value={form.size}
                  onChangeText={value => updateForm('size', value)}
                  editable={!saving}
                />
              </View>

              <View style={styles.fieldColumn}>
                <Text style={styles.fieldLabel}>
                  Forme
                </Text>

                <TextInput
                  style={styles.fieldInput}
                  placeholder="Ex : Carrée"
                  placeholderTextColor={dark ? '#777' : '#999'}
                  value={form.form}
                  onChangeText={value => updateForm('form', value)}
                  editable={!saving}
                />
              </View>
            </View>

            <Text style={styles.fieldLabel}>
              Unité d'achat
            </Text>

            <View style={styles.optionScroll}>
              {EMBALLAGE_UNITS.map(unit => {
                const active = form.unit === unit.value;

                return (
                  <Pressable
                    key={unit.value}
                    style={[
                      styles.optionButton,
                      active && styles.optionButtonActive,
                    ]}
                    onPress={() => updateForm('unit', unit.value)}
                    disabled={saving}
                  >
                    <Text
                      style={[
                        styles.optionText,
                        active && styles.optionTextActive,
                      ]}
                    >
                      {unit.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.fieldLabel}>
              Prix unitaire (PU) - Ariary
            </Text>

            <TextInput
              style={styles.fieldInput}
              placeholder="Ex : 1500"
              placeholderTextColor={dark ? '#777' : '#999'}
              keyboardType="decimal-pad"
              value={form.unit_price}
              onChangeText={value => updateForm('unit_price', value)}
              editable={!saving}
            />

            <Text style={styles.fieldLabel}>
              Stock actuel
            </Text>

            <TextInput
              style={styles.fieldInput}
              keyboardType="decimal-pad"
              placeholder="0"
              placeholderTextColor={dark ? '#777' : '#999'}
              value={form.stock_quantity}
              onChangeText={value => updateForm('stock_quantity', value)}
              editable={!saving}
            />

            <Text style={styles.fieldLabel}>
              Stock minimum
            </Text>

            <TextInput
              style={styles.fieldInput}
              keyboardType="decimal-pad"
              placeholder="0"
              placeholderTextColor={dark ? '#777' : '#999'}
              value={form.minimum_stock}
              onChangeText={value => updateForm('minimum_stock', value)}
              editable={!saving}
            />

            <Text style={styles.fieldLabel}>
              Fournisseur
            </Text>

            <TextInput
              style={styles.fieldInput}
              placeholder="Nom du fournisseur"
              placeholderTextColor={dark ? '#777' : '#999'}
              value={form.supplier}
              onChangeText={value => updateForm('supplier', value)}
              editable={!saving}
            />

            <Text style={styles.fieldLabel}>
              Date d'achat
            </Text>

            <Pressable
              style={styles.dateField}
              onPress={openCalendar}
              disabled={saving}
              accessibilityRole="button"
              accessibilityLabel="Choisir la date d'achat dans le calendrier"
            >
              <Text
                style={
                  form.purchase_date
                    ? styles.dateFieldText
                    : styles.dateFieldPlaceholder
                }
              >
                {form.purchase_date
                  ? formatDate(form.purchase_date)
                  : 'Sélectionner une date'}
              </Text>

       
            </Pressable>

            <Text style={styles.fieldLabel}>
              Observation
            </Text>

            <TextInput
              style={[
                styles.fieldInput,
                {
                  minHeight: 95,
                  textAlignVertical: 'top',
                },
              ]}
              multiline
              placeholder="Informations complémentaires..."
              placeholderTextColor={dark ? '#777' : '#999'}
              value={form.observation}
              onChangeText={value => updateForm('observation', value)}
              editable={!saving}
            />
          </ScrollView>

          <View style={styles.modalFooter}>
            <Pressable
              style={styles.cancelButton}
              onPress={closeFormModal}
              disabled={saving}
            >
              <Text style={styles.cancelText}>
                Annuler
              </Text>
            </Pressable>

            <Pressable
              style={[
                styles.saveButton,
                saving && { opacity: 0.6 },
              ]}
              onPress={handleSave}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#222222" />
              ) : (
                <Text style={styles.saveText}>
                  {editing ? 'Enregistrer' : 'Ajouter'}
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );

  // ======================================================
  // CHARGEMENT
  // ======================================================

  if (loading) {
    return (
      <View
        style={[
          styles.container,
          {
            justifyContent: 'center',
            alignItems: 'center',
            paddingTop: insets.top,
          },
        ]}
      >
        <StatusBar
          barStyle={dark ? 'light-content' : 'dark-content'}
        />

        <ActivityIndicator
          size="large"
          color={COLORS.primary}
        />

        <Text
          style={{
            color: dark ? '#AAAAAA' : '#777777',
            marginTop: 13,
            fontSize: FONT.base,
          }}
        >
          Chargement des emballages...
        </Text>
      </View>
    );
  }

  // ======================================================
  // RENDU PRINCIPAL
  // ======================================================

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle={dark ? 'light-content' : 'dark-content'}
        backgroundColor={dark ? '#151515' : '#F5F6F8'}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.primary}
          />
        }
      >
        {/* HEADER */}
        <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
          <View style={styles.headerTopRow}>
            <Pressable
              style={styles.backButton}
              onPress={handleGoBack}
              accessibilityRole="button"
              accessibilityLabel="Retour"
              hitSlop={8}
            >
              <Ionicons
                name="arrow-back"
                size={22}
                color={dark ? '#F5F5F5' : '#20242B'}
              />
            </Pressable>

            <View style={styles.headerTextContainer}>
              <Text style={styles.headerTitle}>
                Emballages
              </Text>

              <Text style={styles.headerSubtitle}>
                Gestion des emballages Life's Art
              </Text>
            </View>
          </View>
        </View>

        {/* VUE D'ENSEMBLE */}
        <Text style={styles.sectionTitle}>
          Vue d'ensemble
        </Text>

        <View style={styles.statsGrid}>
          {renderStat(stats?.total ?? emballages.length)}
        </View>

        {/* ALERTES STOCK */}
        {alerts.length > 0 && (
          <View style={styles.alertCard}>
            <View style={styles.alertHeader}>
              <Text style={styles.alertTitle}>
                Alertes de stock
              </Text>

              <Text style={styles.alertCount}>
                {alerts.length}
              </Text>
            </View>

            {alerts.slice(0, 5).map(alert => (
              <View key={alert.id} style={styles.alertItem}>
                <Text style={styles.alertItemName}>
                  {alert.designation}
                </Text>

                <Text style={styles.alertItemStock}>
                  {alert.status === 'empty'
                    ? 'Stock épuisé'
                    : 'Stock faible'}
                  {' · '}
                  {alert.stock_quantity} / {alert.minimum_stock}{' '}
                  {getEmballageUnitLabel(alert.unit)}
                </Text>
              </View>
            ))}

            {alerts.length > 5 && (
              <Text
                style={{
                  color: dark ? '#FFD1A6' : '#A65D26',
                  fontSize: FONT.sm,
                  marginTop: 10,
                  fontWeight: '700',
                }}
              >
                Et {alerts.length - 5} autres alertes...
              </Text>
            )}
          </View>
        )}

        {/* CATALOGUE */}
        <Text style={styles.sectionTitle}>
          Catalogue des emballages
        </Text>

        {/* RECHERCHE + ICON CALENDRIER */}
        <View style={styles.searchBox}>
          <Ionicons
            name="search-outline"
            size={19}
            color={dark ? '#A0A0A0' : '#858B95'}
            style={styles.searchIcon}
          />

          <TextInput
            style={styles.searchInput}
            placeholder="Rechercher un emballage..."
            placeholderTextColor={dark ? '#777' : '#999'}
            value={search}
            onChangeText={setSearch}
            returnKeyType="search"
          />

          {/* BOUTON CALENDRIER DU FILTRE */}
          <Pressable
            style={[
              styles.searchCalendarButton,
              filterPurchaseDate && styles.searchCalendarButtonActive,
            ]}
            onPress={openFilterCalendar}
            accessibilityRole="button"
            accessibilityLabel="Filtrer les emballages par date d'achat"
            hitSlop={5}
          >
         
          </Pressable>

          {search.length > 0 && (
            <Pressable
              onPress={() => setSearch('')}
              hitSlop={8}
              style={{ marginLeft: 8 }}
              accessibilityRole="button"
              accessibilityLabel="Effacer la recherche"
            >
              <Ionicons
                name="close-circle"
                size={19}
                color={dark ? '#A0A0A0' : '#858B95'}
              />
            </Pressable>
          )}
        </View>

        {/* INDICATEUR FILTRE DATE ACTIF */}
        {filterPurchaseDate && (
          <View style={styles.filterInfoRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
              <Ionicons
                name="calendar"
                size={15}
                color={dark ? '#F5D58E' : '#92620A'}
                style={{ marginRight: 8 }}
              />

              <Text style={styles.filterInfoText}>
                Date d'achat : {formatDate(filterPurchaseDate)}
              </Text>
            </View>

            <Pressable
              style={styles.filterClearButton}
              onPress={resetFilterDate}
              accessibilityRole="button"
              accessibilityLabel="Supprimer le filtre de date"
            >
              <Ionicons
                name="close-circle"
                size={20}
                color={dark ? '#F5D58E' : '#92620A'}
              />
            </Pressable>
          </View>
        )}

        {/* TOOLBAR */}
        <View style={styles.toolbar}>
          <Text style={styles.resultText}>
            {filteredEmballages.length} emballage(s)
          </Text>

          <Pressable
            style={styles.addButton}
            onPress={openCreateModal}
          >
            <Text style={styles.addButtonText}>
              + Ajouter
            </Text>
          </Pressable>
        </View>

        {/* LISTE */}
        {paginatedEmballages.length > 0 ? (
          <>
            {paginatedEmballages.map(renderItem)}

            {/* PAGINATION */}
            {filteredEmballages.length > PAGE_SIZE && (
              <View style={styles.paginationContainer}>
                <Pressable
                  style={[
                    styles.paginationButton,
                    currentPage <= 1 && styles.paginationButtonDisabled,
                  ]}
                  disabled={currentPage <= 1}
                  onPress={() =>
                    setCurrentPage(page => Math.max(1, page - 1))
                  }
                  accessibilityRole="button"
                  accessibilityLabel="Page précédente"
                >
                  <Ionicons
                    name="chevron-back"
                    size={19}
                    color={dark ? '#F5F5F5' : '#20242B'}
                  />
                </Pressable>

                <View style={styles.paginationCenter}>
                  <Text style={styles.paginationPage}>
                    Page {currentPage} / {totalPages}
                  </Text>

                  <Text style={styles.paginationInfo}>
                    {Math.min(
                      (currentPage - 1) * PAGE_SIZE + 1,
                      filteredEmballages.length,
                    )}
                    {' - '}
                    {Math.min(
                      currentPage * PAGE_SIZE,
                      filteredEmballages.length,
                    )}
                    {' sur '}
                    {filteredEmballages.length}
                  </Text>
                </View>

                <Pressable
                  style={[
                    styles.paginationButton,
                    currentPage >= totalPages &&
                      styles.paginationButtonDisabled,
                  ]}
                  disabled={currentPage >= totalPages}
                  onPress={() =>
                    setCurrentPage(page =>
                      Math.min(totalPages, page + 1),
                    )
                  }
                  accessibilityRole="button"
                  accessibilityLabel="Page suivante"
                >
                  <Ionicons
                    name="chevron-forward"
                    size={19}
                    color={dark ? '#F5F5F5' : '#20242B'}
                  />
                </Pressable>
              </View>
            )}
          </>
        ) : (
          <View style={styles.emptyContainer}>
            <Ionicons
              name="cube-outline"
              size={38}
              color={dark ? '#777777' : '#A0A0A0'}
              style={{ marginBottom: 12 }}
            />

            <Text style={styles.emptyTitle}>
              Aucun emballage trouvé
            </Text>

            <Text style={styles.emptyDescription}>
              {filterPurchaseDate
                ? 'Aucun emballage ne correspond à cette date d’achat.'
                : search.trim()
                  ? 'Aucun résultat ne correspond à votre recherche.'
                  : 'Votre catalogue est encore vide. Ajoutez votre premier emballage.'}
            </Text>

            {filterPurchaseDate && (
              <Pressable
                style={[styles.addButton, { marginTop: 18 }]}
                onPress={resetFilterDate}
              >
                <Text style={styles.addButtonText}>
                  Tout afficher
                </Text>
              </Pressable>
            )}

            {!search.trim() && !filterPurchaseDate && (
              <Pressable
                style={[styles.addButton, { marginTop: 20 }]}
                onPress={openCreateModal}
              >
                <Text style={styles.addButtonText}>
                  + Ajouter un emballage
                </Text>
              </Pressable>
            )}
          </View>
        )}
      </ScrollView>

      {/* MODALS */}
      {renderFormModal()}
      {renderCalendarModal()}
      {renderFilterCalendarModal()}
    </View>
  );
}

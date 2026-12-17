
/**
 * LIFE'S ART NOTES
 * SQLite Database Schema
 * Version: 5.0.0
 *
 * Offline 100% - Expo SQLite
 *
 * Nouveautés V5 :
 * - Numéro automatique des recouvrements
 * - Format : REC-2026-0001
 * - Compteur indépendant par année
 * - Numéro unique et permanent
 */

export const DATABASE_NAME = 'life_art_notes.db';

export const DATABASE_VERSION = 5;

export const DATABASE_SCHEMA = `

PRAGMA foreign_keys = ON;

/* =====================================================
   1. SCHEMA MIGRATIONS
===================================================== */

CREATE TABLE IF NOT EXISTS schema_migrations (
    version INTEGER PRIMARY KEY,
    applied_at TEXT NOT NULL
);

/* =====================================================
   2. CLIENTS
===================================================== */

CREATE TABLE IF NOT EXISTS clients (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT,
    email TEXT,
    information TEXT,
    recommendations TEXT,
    address TEXT,
    observation TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

/* =====================================================
   3. RECOUVREMENTS
===================================================== */

CREATE TABLE IF NOT EXISTS recouvrements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,

    -- Référence interne automatique : REC-2026-0001
    recouvrement_number TEXT UNIQUE,

    client_id INTEGER,
    operation_date TEXT NOT NULL,

    -- Numéro BL / Facture du client (saisie manuelle)
    document_number TEXT,

    client_name TEXT NOT NULL,
    amount REAL NOT NULL CHECK(amount > 0),

    payment_method TEXT NOT NULL
        CHECK(payment_method IN (
            'especes',
            'cheque',
            'mvola',
            'airtel_money',
            'orange_money'
        )),

    cheque_number TEXT,
    mvola_reference TEXT,
    airtel_reference TEXT,
    orange_reference TEXT,
    observation TEXT,

    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (client_id)
        REFERENCES clients(id)
        ON DELETE SET NULL
);

/* =====================================================
   3.1 RECOUVREMENT SEQUENCES
===================================================== */

CREATE TABLE IF NOT EXISTS recouvrement_sequences (
    year INTEGER PRIMARY KEY,
    last_number INTEGER NOT NULL DEFAULT 0
        CHECK(last_number >= 0)
);

/* =====================================================
   3.2 RECOUVREMENT DEPENSES
===================================================== */

CREATE TABLE IF NOT EXISTS recouvrement_depenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    recouvrement_id INTEGER NOT NULL,
    expense_date TEXT NOT NULL,
    designation TEXT NOT NULL,
    amount REAL NOT NULL CHECK(amount > 0),

    category TEXT NOT NULL DEFAULT 'other'
        CHECK(category IN (
            'purchase',
            'transport',
            'urgent',
            'supplies',
            'other'
        )),

    observation TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (recouvrement_id)
        REFERENCES recouvrements(id)
        ON DELETE CASCADE
);

/* =====================================================
   4. BANQUE OPERATIONS
===================================================== */

CREATE TABLE IF NOT EXISTS banque_operations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    operation_date TEXT NOT NULL,
    initial_balance REAL NOT NULL DEFAULT 0,
    credit_amount REAL NOT NULL DEFAULT 0
        CHECK(credit_amount >= 0),
    withdrawal_amount REAL NOT NULL DEFAULT 0
        CHECK(withdrawal_amount >= 0),
    remaining_balance REAL NOT NULL DEFAULT 0,
    observation TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CHECK (
        credit_amount > 0 OR withdrawal_amount > 0
    )
);

/* =====================================================
   5. RECIPES
===================================================== */

CREATE TABLE IF NOT EXISTS recipes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT,
    description TEXT,
    ingredients TEXT NOT NULL DEFAULT '[]',
    preparation TEXT,
    observation TEXT,
    is_active INTEGER NOT NULL DEFAULT 1
        CHECK(is_active IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

/* =====================================================
   6. RECIPE MODIFICATIONS
===================================================== */

CREATE TABLE IF NOT EXISTS recipe_modifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    recipe_id INTEGER NOT NULL,
    modification_date TEXT NOT NULL,
    ingredient_name TEXT,
    old_quantity REAL,
    new_quantity REAL,
    old_unit TEXT,
    new_unit TEXT,
    modification_description TEXT NOT NULL,
    reason TEXT,
    observation TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (recipe_id)
        REFERENCES recipes(id)
        ON DELETE CASCADE
);

/* =====================================================
   7. CLIENT FEEDBACK
===================================================== */

CREATE TABLE IF NOT EXISTS client_feedback (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_id INTEGER,
    feedback_date TEXT NOT NULL,
    client_name TEXT NOT NULL,
    product_name TEXT,
    feedback TEXT NOT NULL,
    identified_problem TEXT,
    improvement_suggestion TEXT,
    action_to_take TEXT,

    status TEXT NOT NULL DEFAULT 'pending'
        CHECK(status IN (
            'pending',
            'in_progress',
            'completed'
        )),

    observation TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (client_id)
        REFERENCES clients(id)
        ON DELETE SET NULL
);

/* =====================================================
   8. NOTES
===================================================== */

CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    note_date TEXT NOT NULL,

    category TEXT NOT NULL DEFAULT 'general'
        CHECK(category IN (
            'general',
            'expense',
            'purchase',
            'reminder',
            'other'
        )),

    description TEXT NOT NULL,
    amount REAL,
    observation TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

/* =====================================================
   9. EMBALLAGES
===================================================== */

CREATE TABLE IF NOT EXISTS emballages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    designation TEXT NOT NULL,

    category TEXT NOT NULL DEFAULT 'autre'
        CHECK(category IN (
            'boite',
            'pot',
            'gobelet',
            'sachet',
            'sac',
            'papier',
            'barquette',
            'film',
            'couvercle',
            'autre'
        )),

    size TEXT,
    form TEXT,

    unit TEXT NOT NULL DEFAULT 'piece'
        CHECK(unit IN (
            'piece',
            'paquet',
            'carton',
            'lot',
            'rouleau',
            'autre'
        )),

    unit_price REAL NOT NULL DEFAULT 0
        CHECK(unit_price >= 0),

    supplier TEXT,

    stock_quantity REAL NOT NULL DEFAULT 0
        CHECK(stock_quantity >= 0),

    minimum_stock REAL NOT NULL DEFAULT 0
        CHECK(minimum_stock >= 0),

    purchase_date TEXT,
    observation TEXT,

    is_active INTEGER NOT NULL DEFAULT 1
        CHECK(is_active IN (0, 1)),

    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

/* =====================================================
   10. APPLICATION SETTINGS
===================================================== */

CREATE TABLE IF NOT EXISTS app_settings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    setting_key TEXT NOT NULL UNIQUE,
    setting_value TEXT,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

/* =====================================================
   11. INDEXES
===================================================== */

CREATE INDEX IF NOT EXISTS idx_clients_name
ON clients(name);

CREATE INDEX IF NOT EXISTS idx_recouvrement_date
ON recouvrements(operation_date);

CREATE INDEX IF NOT EXISTS idx_recouvrement_client
ON recouvrements(client_id);

CREATE INDEX IF NOT EXISTS idx_recouvrement_document
ON recouvrements(document_number);

CREATE UNIQUE INDEX IF NOT EXISTS idx_recouvrement_number
ON recouvrements(recouvrement_number)
WHERE recouvrement_number IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_recouvrement_depenses
ON recouvrement_depenses(recouvrement_id, expense_date);

CREATE INDEX IF NOT EXISTS idx_banque_date
ON banque_operations(operation_date);

CREATE INDEX IF NOT EXISTS idx_recettes_name
ON recipes(name);

CREATE INDEX IF NOT EXISTS idx_recipe_modifications
ON recipe_modifications(recipe_id, modification_date);

CREATE INDEX IF NOT EXISTS idx_feedback_date
ON client_feedback(feedback_date);

CREATE INDEX IF NOT EXISTS idx_feedback_client
ON client_feedback(client_id);

CREATE INDEX IF NOT EXISTS idx_notes_date
ON notes(note_date);

CREATE INDEX IF NOT EXISTS idx_notes_category
ON notes(category);

CREATE INDEX IF NOT EXISTS idx_emballages_designation
ON emballages(designation);

CREATE INDEX IF NOT EXISTS idx_emballages_category
ON emballages(category);

CREATE INDEX IF NOT EXISTS idx_emballages_supplier
ON emballages(supplier);

CREATE INDEX IF NOT EXISTS idx_emballages_stock
ON emballages(stock_quantity);

CREATE INDEX IF NOT EXISTS idx_emballages_active
ON emballages(is_active);

`;

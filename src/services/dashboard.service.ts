
import { getDatabase } from '../database';

export interface DashboardSummary {
  clients: number;
  recouvrements: number;
  totalRecouvrements: number;
  banqueOperations: number;
  soldeBanque: number;
  recettes: number;
  feedbacks: number;
  notes: number;
  depenses: number;
}

export async function getDashboardSummary(): Promise<DashboardSummary> {
  const db = await getDatabase();

  const [
    clientsResult,
    recouvrementsResult,
    recouvrementTotalResult,
    banqueOperationsResult,
    banqueLastResult,
    recettesResult,
    feedbacksResult,
    notesResult,
    depensesResult,
  ] = await Promise.all([
    db.getFirstAsync<{ total: number }>(
      'SELECT COUNT(*) AS total FROM clients',
    ),

    db.getFirstAsync<{ total: number }>(
      'SELECT COUNT(*) AS total FROM recouvrements',
    ),

    db.getFirstAsync<{ total: number }>(
      `SELECT COALESCE(SUM(amount), 0) AS total
       FROM recouvrements`,
    ),

    db.getFirstAsync<{ total: number }>(
      'SELECT COUNT(*) AS total FROM banque_operations',
    ),

    db.getFirstAsync<{ balance: number | null }>(
      `SELECT remaining_balance AS balance
       FROM banque_operations
       ORDER BY operation_date DESC, id DESC
       LIMIT 1`,
    ),

    db.getFirstAsync<{ total: number }>(
      'SELECT COUNT(*) AS total FROM recipes',
    ),

    db.getFirstAsync<{ total: number }>(
      'SELECT COUNT(*) AS total FROM client_feedback',
    ),

    db.getFirstAsync<{ total: number }>(
      'SELECT COUNT(*) AS total FROM notes',
    ),

    db.getFirstAsync<{ total: number }>(
      `SELECT COALESCE(SUM(amount), 0) AS total
       FROM notes
       WHERE category = 'expense'`,
    ),
  ]);

  return {
    clients: clientsResult?.total ?? 0,
    recouvrements: recouvrementsResult?.total ?? 0,
    totalRecouvrements: recouvrementTotalResult?.total ?? 0,
    banqueOperations: banqueOperationsResult?.total ?? 0,
    soldeBanque: banqueLastResult?.balance ?? 0,
    recettes: recettesResult?.total ?? 0,
    feedbacks: feedbacksResult?.total ?? 0,
    notes: notesResult?.total ?? 0,
    depenses: depensesResult?.total ?? 0,
  };
}

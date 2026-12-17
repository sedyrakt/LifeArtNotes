
import type { BaseEntity } from './common';

export interface BanqueOperation extends BaseEntity {
  operation_date: string;
  initial_balance: number;
  credit_amount: number;
  withdrawal_amount: number;
  remaining_balance: number;
  observation: string | null;
}

export interface BanqueOperationInput {
  operation_date: string;
  initial_balance?: number;
  credit_amount?: number;
  withdrawal_amount?: number;
  observation?: string | null;
}

export interface BanqueSummary {
  totalCredit: number;
  totalWithdrawal: number;
  currentBalance: number;
  operationCount: number;
}

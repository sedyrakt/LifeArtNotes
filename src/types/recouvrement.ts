
import type { BaseEntity, PaymentMethod } from './common';

export interface Recouvrement extends BaseEntity {
  client_id: number | null;
  operation_date: string;
  document_number: string | null;
  client_name: string;
  amount: number;
  payment_method: PaymentMethod;
  cheque_number: string | null;
  mvola_reference: string | null;
  observation: string | null;
}

export interface RecouvrementInput {
  client_id?: number | null;
  operation_date: string;
  document_number?: string | null;
  client_name: string;
  amount: number;
  payment_method: PaymentMethod;
  cheque_number?: string | null;
  mvola_reference?: string | null;
  observation?: string | null;
}

export interface RecouvrementSummary {
  total: number;
  especes: number;
  cheque: number;
  mvola: number;
  count: number;
}

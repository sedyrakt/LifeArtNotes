
import type { BaseEntity } from './common';

export interface Client extends BaseEntity {
  name: string;
  phone: string | null;
  email: string | null;
  information: string | null;
  recommendations: string | null;
  address: string | null;
  observation: string | null;
}

export interface ClientInput {
  name: string;
  phone?: string | null;
  email?: string | null;
  information?: string | null;
  recommendations?: string | null;
  address?: string | null;
  observation?: string | null;
}

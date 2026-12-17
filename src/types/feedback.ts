
import type { BaseEntity, FeedbackStatus } from './common';

export interface ClientFeedback extends BaseEntity {
  client_id: number | null;
  feedback_date: string;
  client_name: string;
  product_name: string | null;
  feedback: string;
  identified_problem: string | null;
  improvement_suggestion: string | null;
  action_to_take: string | null;
  status: FeedbackStatus;
  observation: string | null;
}

export interface ClientFeedbackInput {
  client_id?: number | null;
  feedback_date: string;
  client_name: string;
  product_name?: string | null;
  feedback: string;
  identified_problem?: string | null;
  improvement_suggestion?: string | null;
  action_to_take?: string | null;
  status?: FeedbackStatus;
  observation?: string | null;
}

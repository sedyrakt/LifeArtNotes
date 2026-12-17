
import { feedbackRepository } from './feedback.repository';
import type { ClientFeedback, ClientFeedbackInput, FeedbackStatus } from '../../types';

const statuses: FeedbackStatus[] = [
  'pending',
  'in_progress',
  'completed',
];

function validate(input: ClientFeedbackInput): string | null {
  if (!input.client_name?.trim()) {
    return 'Ampidiro ny anaran’ny client.';
  }

  if (!input.feedback_date) {
    return 'Ampidiro ny datin’ny feedback.';
  }

  if (input.status && !statuses.includes(input.status)) {
    return 'Statut invalide.';
  }

  return null;
}

export const feedbackService = {
  async create(input: ClientFeedbackInput): Promise<number> {
    const error = validate(input);
    if (error) throw new Error(error);

    return feedbackRepository.create(input);
  },

  async update(id: number, input: ClientFeedbackInput): Promise<void> {
    const error = validate(input);
    if (error) throw new Error(error);

    const existing = await feedbackRepository.getById(id);
    if (!existing) throw new Error('Feedback introuvable.');

    await feedbackRepository.update(id, input);
  },

  getById(id: number): Promise<ClientFeedback | null> {
    return feedbackRepository.getById(id);
  },

  getAll(search = '', status?: string): Promise<ClientFeedback[]> {
    return feedbackRepository.getAll(search, status);
  },

  async updateStatus(id: number, status: FeedbackStatus): Promise<void> {
    if (!statuses.includes(status)) {
      throw new Error('Statut invalide.');
    }

    const existing = await feedbackRepository.getById(id);
    if (!existing) throw new Error('Feedback introuvable.');

    await feedbackRepository.updateStatus(id, status);
  },

  async delete(id: number): Promise<void> {
    const existing = await feedbackRepository.getById(id);
    if (!existing) throw new Error('Feedback introuvable.');

    await feedbackRepository.delete(id);
  },

  countByStatus() {
    return feedbackRepository.countByStatus();
  },
};

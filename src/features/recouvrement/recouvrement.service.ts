
import { recouvrementRepository } from './recouvrement.repository';
import type { RecouvrementInput } from '../../types';

export const recouvrementService = {
  validate(input: RecouvrementInput): string[] {
    const errors: string[] = [];

    if (!input.client_name?.trim()) {
      errors.push('Le nom du client est obligatoire.');
    }

    if (!input.operation_date) {
      errors.push('La date est obligatoire.');
    }

    if (!Number.isFinite(input.amount) || input.amount <= 0) {
      errors.push('Le montant doit être supérieur à zéro.');
    }

    if (
      !['especes', 'cheque', 'mvola'].includes(
        input.payment_method,
      )
    ) {
      errors.push('Le mode de paiement est invalide.');
    }

    if (
      input.payment_method === 'cheque' &&
      !input.cheque_number?.trim()
    ) {
      errors.push('Le numéro du chèque est obligatoire.');
    }

    if (
      input.payment_method === 'mvola' &&
      !input.mvola_reference?.trim()
    ) {
      errors.push('La référence Mvola est obligatoire.');
    }

    return errors;
  },

  async create(input: RecouvrementInput) {
    const errors = this.validate(input);

    if (errors.length) {
      throw new Error(errors.join('\n'));
    }

    return recouvrementRepository.create({
      ...input,
      client_name: input.client_name.trim(),
      document_number: input.document_number?.trim() || undefined,
      cheque_number: input.cheque_number?.trim() || undefined,
      mvola_reference: input.mvola_reference?.trim() || undefined,
      observation: input.observation?.trim() || undefined,
    });
  },

  async update(id: number, input: RecouvrementInput) {
    if (!Number.isInteger(id) || id <= 0) {
      throw new Error('Identifiant invalide.');
    }

    const errors = this.validate(input);

    if (errors.length) {
      throw new Error(errors.join('\n'));
    }

    const existing = await recouvrementRepository.getById(id);

    if (!existing) {
      throw new Error('Recouvrement introuvable.');
    }

    return recouvrementRepository.update(id, input);
  },

  async delete(id: number) {
    const existing = await recouvrementRepository.getById(id);

    if (!existing) {
      throw new Error('Recouvrement introuvable.');
    }

    return recouvrementRepository.delete(id);
  },

  getAll: recouvrementRepository.getAll,
  getById: recouvrementRepository.getById,
  getTotal: recouvrementRepository.getTotal,
  getTotalByPeriod: recouvrementRepository.getTotalByPeriod,
};

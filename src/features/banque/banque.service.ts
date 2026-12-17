
import { banqueRepository } from './banque.repository';
import type { BanqueOperationInput } from '../../types';

export const banqueService = {
  validate(input: BanqueOperationInput): string[] {
    const errors: string[] = [];

    if (!input.operation_date) {
      errors.push('La date de l’opération est obligatoire.');
    }

    if (
      !Number.isFinite(input.credit_amount) ||
      input.credit_amount < 0
    ) {
      errors.push('Le montant du crédit est invalide.');
    }

    if (
      !Number.isFinite(input.withdrawal_amount) ||
      input.withdrawal_amount < 0
    ) {
      errors.push('Le montant du retrait est invalide.');
    }

    if (
      input.credit_amount === 0 &&
      input.withdrawal_amount === 0
    ) {
      errors.push('Un crédit ou un retrait est obligatoire.');
    }

    if (
      input.initial_balance !== undefined &&
      (!Number.isFinite(input.initial_balance) ||
        input.initial_balance < 0)
    ) {
      errors.push('Le solde initial est invalide.');
    }

    return errors;
  },

  async create(input: BanqueOperationInput) {
    const errors = this.validate(input);

    if (errors.length) {
      throw new Error(errors.join('\n'));
    }

    return banqueRepository.create(input);
  },

  async update(id: number, input: BanqueOperationInput) {
    if (!Number.isInteger(id) || id <= 0) {
      throw new Error('Identifiant invalide.');
    }

    const errors = this.validate(input);

    if (errors.length) {
      throw new Error(errors.join('\n'));
    }

    return banqueRepository.update(id, input);
  },

  async delete(id: number) {
    return banqueRepository.delete(id);
  },

  getAll: banqueRepository.getAll,
  getById: banqueRepository.getById,
  getCurrentBalance: banqueRepository.getCurrentBalance,
  getSummary: banqueRepository.getSummary,
};

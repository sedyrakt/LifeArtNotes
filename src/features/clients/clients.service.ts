
import { clientsRepository } from './clients.repository';
import type { Client, ClientInput } from '../../types';

function validate(input: ClientInput): string | null {
  if (!input.name?.trim()) {
    return 'Ampidiro ny anaran’ny client.';
  }

  if (
    input.email?.trim() &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())
  ) {
    return 'Tsy marina ny adresse email.';
  }

  return null;
}

export const clientsService = {
  async create(input: ClientInput): Promise<number> {
    const error = validate(input);
    if (error) throw new Error(error);

    return clientsRepository.create(input);
  },

  async update(id: number, input: ClientInput): Promise<void> {
    if (!id || id <= 0) throw new Error('Client invalide.');

    const error = validate(input);
    if (error) throw new Error(error);

    const existing = await clientsRepository.getById(id);
    if (!existing) throw new Error('Tsy hita ilay client.');

    await clientsRepository.update(id, input);
  },

  async getById(id: number): Promise<Client | null> {
    return clientsRepository.getById(id);
  },

  async getAll(search = ''): Promise<Client[]> {
    return clientsRepository.getAll(search);
  },

  async delete(id: number): Promise<void> {
    const existing = await clientsRepository.getById(id);
    if (!existing) throw new Error('Tsy hita ilay client.');

    await clientsRepository.delete(id);
  },

  async count(): Promise<number> {
    return clientsRepository.count();
  },
};

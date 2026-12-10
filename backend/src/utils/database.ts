import type { DatabaseClient } from '../config/database.js';

export async function rollbackTransaction(client: DatabaseClient): Promise<void> {
  try {
    await client.query('ROLLBACK');
  } catch (error) {
    console.error('Failed to roll back database transaction:', error);
  }
}

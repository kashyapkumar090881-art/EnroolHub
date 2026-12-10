import { Pool, types, type QueryResultRow } from 'pg';
import { env } from './env.js';

type QueryRow = Record<string, any>;

types.setTypeParser(20, Number);

export interface QueryResult<Row = QueryRow> {
  rows: Row[];
  rowCount: number;
}

export interface DatabaseClient {
  query<Row extends QueryResultRow = QueryRow>(
    sql: string,
    values?: readonly unknown[]
  ): Promise<QueryResult<Row>>;
  release(): void;
}

const pool = new Pool({
  connectionString: env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  max: 5,
  idleTimeoutMillis: 10_000,
  connectionTimeoutMillis: 10_000
});

function normalizeResult<Row extends QueryResultRow>(
  result: { rows: Row[]; rowCount: number | null }
): QueryResult<Row> {
  return {
    rows: result.rows,
    rowCount: result.rowCount ?? result.rows.length
  };
}

export const database = {
  async query<Row extends QueryResultRow = QueryRow>(
    sql: string,
    values: readonly unknown[] = []
  ): Promise<QueryResult<Row>> {
    const result = await pool.query<Row>(sql, [...values]);
    return normalizeResult(result);
  },

  async connect(): Promise<DatabaseClient> {
    const client = await pool.connect();
    return {
      query: async <Row extends QueryResultRow = QueryRow>(
        sql: string,
        values: readonly unknown[] = []
      ): Promise<QueryResult<Row>> => {
        const result = await client.query<Row>(sql, [...values]);
        return normalizeResult(result);
      },
      release: () => client.release()
    };
  },

  async end(): Promise<void> {
    await pool.end();
  }
};

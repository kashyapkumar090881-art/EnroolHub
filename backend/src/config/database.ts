import Sqlite from 'better-sqlite3';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from './env.js';

type SqliteValue = string | number | bigint | null | Uint8Array;
type QueryRow = Record<string, any>;

export interface QueryResult<Row = QueryRow> {
  rows: Row[];
  rowCount: number;
}

export interface DatabaseClient {
  query<Row = QueryRow>(sql: string, values?: readonly SqliteValue[]): Promise<QueryResult<Row>>;
  release(): void;
}

const backendRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const databasePath = env.DATABASE_PATH === ':memory:'
  ? env.DATABASE_PATH
  : isAbsolute(env.DATABASE_PATH)
    ? env.DATABASE_PATH
    : resolve(backendRoot, env.DATABASE_PATH);
const databaseDirectory = dirname(databasePath);
if (databasePath !== ':memory:') {
  mkdirSync(databaseDirectory, { recursive: true });
}

const connection = new Sqlite(databasePath);
connection.pragma('foreign_keys = ON');
connection.pragma('busy_timeout = 5000');
if (databasePath !== ':memory:') {
  connection.pragma('journal_mode = WAL');
}

const workspaceRoot = resolve(backendRoot, '..');
connection.exec(readFileSync(resolve(workspaceRoot, 'database', 'schema.sql'), 'utf8'));

const seedMarker = connection.prepare(
  "SELECT value FROM database_metadata WHERE key = 'demo_seed_version'"
).get();
if (!seedMarker) {
  const seedSql = readFileSync(resolve(workspaceRoot, 'database', 'seed.sql'), 'utf8');
  connection.transaction(() => {
    connection.exec(seedSql);
    connection.prepare(
      "INSERT INTO database_metadata (key, value) VALUES ('demo_seed_version', '1')"
    ).run();
  }).immediate();
}

class AsyncMutex {
  private tail: Promise<void> = Promise.resolve();

  async acquire(): Promise<() => void> {
    const previous = this.tail;
    let unlock = (): void => {};
    this.tail = new Promise<void>((resolveLock) => {
      unlock = resolveLock;
    });
    await previous;
    return unlock;
  }
}

const mutex = new AsyncMutex();

function decodeJsonColumns(row: QueryRow): QueryRow {
  for (const [key, value] of Object.entries(row)) {
    if ((key.endsWith('_json') || key === 'documents') && typeof value === 'string') {
      row[key] = JSON.parse(value);
    }
  }
  return row;
}

function execute<Row = QueryRow>(
  sql: string,
  values: readonly SqliteValue[] = []
): QueryResult<Row> {
  const statement = connection.prepare(sql);
  if (statement.reader) {
    const rows = statement.all(...values).map((row) => decodeJsonColumns(row as QueryRow)) as Row[];
    return { rows, rowCount: rows.length };
  }
  const result = statement.run(...values);
  return { rows: [], rowCount: result.changes };
}

export const database = {
  async query<Row = QueryRow>(
    sql: string,
    values: readonly SqliteValue[] = []
  ): Promise<QueryResult<Row>> {
    const unlock = await mutex.acquire();
    try {
      return execute<Row>(sql, values);
    } finally {
      unlock();
    }
  },

  async connect(): Promise<DatabaseClient> {
    const unlock = await mutex.acquire();
    let released = false;
    return {
      query: async <Row = QueryRow>(
        sql: string,
        values: readonly SqliteValue[] = []
      ): Promise<QueryResult<Row>> => execute<Row>(sql, values),
      release: () => {
        if (!released) {
          released = true;
          unlock();
        }
      }
    };
  },

  async end(): Promise<void> {
    connection.close();
  }
};

import { AsyncLocalStorage } from "node:async_hooks";
import type { Database as BetterSqliteDatabase } from "better-sqlite3";
import type { DatabaseClient } from "./databaseTypes.js";

class AsyncMutex {
  private tail = Promise.resolve();

  async run<T>(operation: () => Promise<T> | T): Promise<T> {
    const previous = this.tail;
    let release!: () => void;
    this.tail = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous;
    try {
      return await operation();
    } finally {
      release();
    }
  }
}

/** Adapts one injected SQLite handle without opening or initializing application storage. */
export function adaptSqliteDatabase(database: BetterSqliteDatabase): DatabaseClient {
  const mutex = new AsyncMutex();
  const transactionContext = new AsyncLocalStorage<{ nextSavepoint: number }>();
  const execute = <T>(operation: () => T): Promise<T> =>
    transactionContext.getStore() ? Promise.resolve(operation()) : mutex.run(operation);

  const client: DatabaseClient = {
    prepare(sql) {
      return {
        all: (...values) => client.all(sql, values),
        get: (...values) => client.get(sql, values),
        run: (...values) => client.run(sql, values),
      };
    },
    all: <Row extends object = Record<string, unknown>>(
      sql: string,
      values: readonly unknown[] = []
    ) => execute(() => database.prepare(sql).all(...values) as unknown as Row[]),
    get: <Row extends object = Record<string, unknown>>(
      sql: string,
      values: readonly unknown[] = []
    ) => execute(() => database.prepare(sql).get(...values) as unknown as Row | undefined),
    run: (sql, values = []) =>
      execute(() => ({ changes: database.prepare(sql).run(...values).changes })),
    transaction: (operation) => {
      const run = () => {
        const context = transactionContext.getStore();
        if (context) {
          const savepoint = `nested_${context.nextSavepoint++}`;
          database.exec(`SAVEPOINT ${savepoint}`);
          return transactionContext.run(context, async () => {
            try {
              const result = await operation(client);
              database.exec(`RELEASE SAVEPOINT ${savepoint}`);
              return result;
            } catch (error) {
              database.exec(`ROLLBACK TO SAVEPOINT ${savepoint}`);
              database.exec(`RELEASE SAVEPOINT ${savepoint}`);
              throw error;
            }
          });
        }
        return mutex.run(async () => {
          database.exec("BEGIN IMMEDIATE");
          try {
            const result = await transactionContext.run({ nextSavepoint: 0 }, () =>
              operation(client)
            );
            database.exec("COMMIT");
            return result;
          } catch (error) {
            database.exec("ROLLBACK");
            throw error;
          }
        });
      };
      return Object.assign(run, { immediate: run });
    },
  };
  return client;
}

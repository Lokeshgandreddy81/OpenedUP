export interface DatabaseResult {
  changes: number;
}

export type DatabaseTransaction<T> = (() => Promise<T>) & {
  immediate: () => Promise<T>;
};

export interface DatabaseClient {
  prepare(sql: string): {
    all<Row extends object = Record<string, unknown>>(...values: unknown[]): Promise<Row[]>;
    get<Row extends object = Record<string, unknown>>(
      ...values: unknown[]
    ): Promise<Row | undefined>;
    run(...values: unknown[]): Promise<DatabaseResult>;
  };
  all<Row extends object = Record<string, unknown>>(
    sql: string,
    values?: readonly unknown[]
  ): Promise<Row[]>;
  get<Row extends object = Record<string, unknown>>(
    sql: string,
    values?: readonly unknown[]
  ): Promise<Row | undefined>;
  run(sql: string, values?: readonly unknown[]): Promise<DatabaseResult>;
  transaction<T>(operation: (database: DatabaseClient) => Promise<T>): DatabaseTransaction<T>;
}

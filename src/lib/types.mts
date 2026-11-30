// Types shared by the linter modules.
export type Level = 'error' | 'warning';
export type Dialect = 'postgres' | 'sqlite' | 'mysql' | 'mssql' | 'oracle' | 'db2';
export interface AddExtra {
  level?: Level;
  line?: number;
}
// Reports a finding for the statement being read.
export type AddFinding = (rule: string, message: string, extra?: AddExtra) => void;
// Column names per table.
export type Schema = Map<string, Set<string>>;

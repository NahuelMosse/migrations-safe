export type Level = 'error' | 'warning';
export type Dialect = 'postgres' | 'sqlite' | 'mysql' | 'mssql' | 'oracle' | 'db2';
export interface AddExtra {
    level?: Level;
    line?: number;
}
export type AddFinding = (rule: string, message: string, extra?: AddExtra) => void;
export type Schema = Map<string, Set<string>>;

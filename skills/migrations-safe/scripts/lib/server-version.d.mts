import type { Dialect } from './types.mjs';
import type { MssqlEdition } from './mssql.mjs';
import type { OracleEdition } from './oracle.mjs';
import type { MysqlFlavor } from './mysql.mjs';
export interface ServerVersion {
    dialect: Dialect;
    major: number;
    minor: number | null;
    patch: number | null;
    label: string;
    flavor?: MysqlFlavor;
}
export type Edition = MssqlEdition | OracleEdition;
export type EditionDialect = 'mssql' | 'oracle';
export interface ProjectServerVersion {
    version: ServerVersion;
    evidence: string;
    conflict: string[] | null;
}
export declare const DEFAULT_SERVER_VERSION: Partial<Record<Dialect, string>>;
export declare const EDITIONS: Record<EditionDialect, readonly Edition[]>;
export declare const DEFAULT_EDITION: Record<EditionDialect, Edition>;
export declare const parseServerVersion: (dialect: Dialect, text: unknown) => ServerVersion | null;
export declare const serverVersionOrThrow: (dialect: Dialect, text: unknown) => ServerVersion;
export declare const editionOrThrow: (dialect: Dialect, text: unknown) => Edition;
export declare const versionAtLeast: (v: Pick<ServerVersion, 'major' | 'minor' | 'patch'>, major: number, minor?: number, patch?: number) => boolean;
export declare const projectServerVersion: (path: string, dialect: Dialect, limit?: number) => ProjectServerVersion | null;

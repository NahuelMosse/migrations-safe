import type { LocatedHint } from './dialect-hints.mjs';
import type { Markers } from './parse.mjs';
import type { Dialect } from './types.mjs';
export type RunnerId = 'prisma' | 'drizzle' | 'flyway' | 'liquibase' | 'goose' | 'dbmate' | 'golang-migrate' | 'atlas' | 'alembic' | 'django' | 'knex' | 'rails' | 'efcore' | 'dbup' | 'sqlpackage' | 'raw';
export interface Profile {
    id: string;
    label: string;
    downs: boolean;
    wraps: boolean | 'multi';
    order: 'strict' | 'lenient' | 'graph';
    foreignKeys: 'on' | 'off';
    generatesSql: boolean;
    layout: string;
    manifests: RegExp[];
    config: string[];
    hint?: string;
    separators: string[];
}
type ProfileSpec = Omit<Profile, 'id' | 'separators'> & {
    separators?: string[];
};
export interface DetectedRunner {
    id: RunnerId;
    evidence: string;
}
export interface ProjectDialect {
    dialect: Dialect | null;
    evidence: string | null;
    tier: number;
    declared?: boolean;
    strong?: boolean;
    conflict?: string[] | null;
    ambiguous?: string[];
    hints?: LocatedHint[];
    dir?: string;
}
export interface ResolvedDecision {
    dialect: Dialect;
    source: 'option' | 'directive' | 'declared' | 'inferred' | 'syntax' | 'assumed';
    evidence?: string | null;
    conflict?: string[] | null;
    syntax?: Dialect | null;
    project?: Dialect;
}
export interface AmbiguousDecision {
    dialect: null;
    source: 'ambiguous';
    ambiguous: string[];
}
export type DialectDecision = ResolvedDecision | AmbiguousDecision;
export declare const PROFILES: Record<string, ProfileSpec>;
export declare const RUNNER_IDS: string[];
export declare const DIALECTS: string[];
export declare const profileOf: (id: string) => Profile;
export declare const isDialect: (d: string | null | undefined) => d is Dialect;
export declare const runnerFromMarkers: (markers: Markers | null | undefined) => DetectedRunner | null;
export declare const runnerFromName: (fileName: string) => DetectedRunner | null;
export type ProjectRunnerCache = Map<string, DetectedRunner | null>;
export declare const detectRunner: (path: string, { markers, fileName, cache }?: {
    markers?: Markers | null;
    fileName?: string;
    cache?: ProjectRunnerCache;
}) => DetectedRunner;
export declare const wrapsFor: (profile: Profile, dialect: string | null | undefined) => "multi" | boolean;
export declare const wrapsFile: (profile: Profile, { noTransaction, statements, dialect }?: {
    noTransaction?: boolean;
    statements?: number;
    dialect?: string | null;
}) => boolean;
export declare const projectDialect: (path: string) => ProjectDialect | null;
export declare const sniffDialect: (sql: string) => Dialect;
export declare const sniffMarkers: (sql: string) => Dialect;
export declare const compatibleEngines: (sql: string) => Set<Dialect> | null;
export declare const fileDialectDirective: (sql: string) => string | undefined;
export declare const resolveDialect: (sql: string, { dialect, projectDialect }?: {
    dialect?: string | null;
    projectDialect?: string | null;
}) => Dialect;
export declare const decideDialect: (sql: string, { dialect, project }?: {
    dialect?: string | null;
    project?: ProjectDialect | null;
}) => DialectDecision;
export {};

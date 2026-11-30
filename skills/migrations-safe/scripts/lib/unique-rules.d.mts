import type { AddExtra } from './types.mjs';
export interface UniqueOptions {
    texts: string[];
    add: (k: number, rule: string, message: string, extra?: AddExtra) => void;
}
export declare const uniqueOnNullable: ({ texts, add }: UniqueOptions) => void;

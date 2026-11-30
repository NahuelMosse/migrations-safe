export declare const REORG_UNIT_LIMIT = 3;
export declare const REORG_STATEMENT: RegExp;
export declare const INPLACE: RegExp;
export declare const LOCK_TIMEOUT: RegExp;
export declare const COMMIT: RegExp;
export declare const reorgRecommended: (action: string) => 'DROP COLUMN' | 'SET NOT NULL' | 'DROP NOT NULL' | 'SET DATA TYPE' | null;

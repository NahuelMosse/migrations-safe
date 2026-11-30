export declare const usage: (name: string) => string;
export interface RehearseCliIo {
    out?: (line: string) => void;
    err?: (line: string) => void;
    name?: string;
}
export declare const runRehearseCli: (argv: string[], { out, err, name }?: RehearseCliIo) => Promise<number>;

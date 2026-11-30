import { existsSync, readdirSync, readFileSync } from 'node:fs';
// The text of a file, or '' when it cannot be read.
export const readText = (path) => {
    try {
        return readFileSync(path, 'utf8');
    }
    catch {
        return '';
    }
};
// The entries of a directory, or null when it cannot be listed (missing, or not a directory).
export const listDirOrNull = (dir) => {
    try {
        return readdirSync(dir);
    }
    catch {
        return null;
    }
};
// The entries of a directory, or [] when it cannot be listed.
export const listDir = (dir) => listDirOrNull(dir) ?? [];
// The first of the files that does not exist, if any.
export const firstMissing = (files) => files.find((f) => !existsSync(f));

import { existsSync, readdirSync, readFileSync } from 'node:fs';

// The text of a file, or '' when it cannot be read.
export const readText = (path: string): string => {
  try {
    return readFileSync(path, 'utf8');
  } catch {
    return '';
  }
};

// The entries of a directory, or null when it cannot be listed (missing, or not a directory).
export const listDirOrNull = (dir: string): string[] | null => {
  try {
    return readdirSync(dir);
  } catch {
    return null;
  }
};

// The entries of a directory, or [] when it cannot be listed.
export const listDir = (dir: string): string[] => listDirOrNull(dir) ?? [];

// The first of the files that does not exist, if any.
export const firstMissing = (files: string[]): string | undefined => files.find((f) => !existsSync(f));

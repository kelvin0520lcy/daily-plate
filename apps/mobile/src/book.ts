import type { Order, Goals, Profile } from "@diary/core";
import type { Diary } from "./features/diary/model";

export interface Library {
  list(includePhotos?: boolean, limit?: number): Order[];
  save(order: Order): void;
  remove(id: string, version: number): void;
}
export interface Targets {
  effective(day: string): Goals;
  /** Reads the saved goals once, to look up several days. */
  lookup(): (day: string) => Goals;
  set(goals: Goals): void;
  history(): Goals[];
}
export interface ProfileStore {
  read(): Profile | undefined;
  save(profile: Profile): void;
  remove(): void;
}
/** What the app calls the person. It stays in this diary on this phone. */
export interface PersonStore {
  name(): string | undefined;
  /** An empty name removes it. A new one is greeted on the next visit to Today. */
  rename(name: string): void;
  /** The last day that began with a greeting. */
  greeted(): string | undefined;
  greet(day: string): void;
}
export type PendingRestore = {
  count: number;
  orders: number;
  goals: number;
  apply(): void;
};
export interface Archive {
  secure?: SecureArchive;
  exportFile(format: "json" | "csv"): Promise<boolean>;
  pick(): Promise<PendingRestore | null>;
  reset(): Promise<void>;
}
export interface Book {
  diary: Diary;
  library: Library;
  goals: Targets;
  profile: ProfileStore;
  person: PersonStore;
  archive: Archive;
}

export type PortablePreview = PendingRestore & {
  current?: { count: number; first: string | null; last: string | null };
  photos: number;
  profile: boolean;
  from?: string;
  to?: string;
  discard(): void;
};
export type LockedFile = {
  unlock: (password: string) => Promise<PortablePreview>;
};
export interface SecureArchive {
  save(password: string): Promise<void>;
  pick(): Promise<LockedFile | null>;
}

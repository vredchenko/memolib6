/**
 * The ids of the signed-in user's system rows: the two folders every library
 * hangs from, and the tags behind Starred and Pinned.
 *
 * Each account has its own set, so these are not constants: they arrive with
 * the library (`hydrate()` in the database) and are filled in before anything
 * renders. Read a property where you need it; do not copy the values at
 * module load, when they are still empty.
 */
export interface SystemIds {
  root: string;
  userspace: string;
  tagStarred: string;
  tagPinned: string;
}

export const SYSTEM_IDS: SystemIds = {
  root: "",
  userspace: "",
  tagStarred: "",
  tagPinned: "",
};

/** Called once per library load, with the ids the database reported. */
export function setSystemIds(ids: SystemIds): void {
  for (const key of ["root", "userspace", "tagStarred", "tagPinned"] as const) {
    if (!ids[key]) throw new Error(`the library has no ${key} system row`);
  }
  Object.assign(SYSTEM_IDS, ids);
}

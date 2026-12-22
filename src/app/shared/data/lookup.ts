import { Signal, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { EMPTY, Observable, catchError, from, mergeMap } from 'rxjs';

type Id = string | null | undefined;

/** Loads the records behind a set of ids, each one once. Records that cannot be read are left out. */
export function lookup<T extends { id: string }>(
  ids: Signal<readonly Id[]>,
  getById: (id: string) => Observable<T>,
): Signal<ReadonlyMap<string, T>> {
  const requested = new Set<string>();
  const found = signal<ReadonlyMap<string, T>>(new Map());

  toObservable(ids)
    .pipe(
      mergeMap((batch) =>
        from(
          batch.filter((id): id is string => {
            if (!id || requested.has(id)) return false;
            requested.add(id);
            return true;
          }),
        ),
      ),
      mergeMap((id) => getById(id).pipe(catchError(() => EMPTY)), 6),
      takeUntilDestroyed(),
    )
    .subscribe((item) => found.update((map) => new Map(map).set(item.id, item)));

  return found.asReadonly();
}

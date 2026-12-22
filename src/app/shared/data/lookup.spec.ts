import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { lookup } from './lookup';

describe('lookup', () => {
  it('loads each id once and skips records that cannot be read', () => {
    const calls: string[] = [];
    const ids = signal<(string | null)[]>(['a', 'a', null, 'gone']);
    const found = TestBed.runInInjectionContext(() =>
      lookup(ids, (id) => {
        calls.push(id);
        return id === 'gone' ? throwError(() => new Error('404')) : of({ id });
      }),
    );

    TestBed.tick();
    ids.set(['a', 'b']);
    TestBed.tick();

    expect(calls).toEqual(['a', 'gone', 'b']);
    expect([...found().keys()]).toEqual(['a', 'b']);
  });
});

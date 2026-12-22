import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { TokenService } from '@core/auth/token.service';
import { AlertService } from '@core/services/alert.service';
import { appConfig } from '../../../app.config';
import { WarehousesService } from '../../warehouses/data/warehouses.service';
import { UsersService } from '../data/users.service';
import { UserWarehouses } from './user-warehouses';

describe('UserWarehouses', () => {
  it('grants a ticked warehouse and takes back an unticked one', async () => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: () => ({
        matches: false,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }),
    });
    const setWarehouses = vi.fn((..._: unknown[]) => of({}));
    TestBed.configureTestingModule({
      providers: [
        ...appConfig.providers,
        { provide: AlertService, useValue: { success: () => undefined } },
        {
          provide: UsersService,
          useValue: {
            getById: () => of({ id: 'u2', firstName: 'S', lastName: 'T' }),
            getWarehouses: () => of({ warehouseIds: ['old'] }),
            setWarehouses,
          },
        },
        {
          provide: WarehousesService,
          useValue: {
            list: () =>
              of({
                items: [
                  { id: 'old', code: 'OLD', name: 'Old' },
                  { id: 'new', code: 'NEW', name: 'New' },
                ],
              }),
          },
        },
      ],
    });
    TestBed.inject(TokenService).setUser({
      id: 'u1',
      firstName: 'A',
      lastName: 'B',
      email: 'a@b.c',
      phoneNumber: '',
      role: { id: 'r1', name: 'Custom' },
      permissions: ['users.write'],
    });
    const fixture = TestBed.createComponent(UserWarehouses);
    fixture.componentRef.setInput('id', 'u2');
    await fixture.whenStable();
    const page: HTMLElement = fixture.nativeElement;
    const boxes = [...page.querySelectorAll<HTMLInputElement>('input[type=checkbox]')];
    expect(boxes.map((box) => box.checked)).toEqual([true, false]);

    boxes.forEach((box) => box.click());
    [...page.querySelectorAll('button')]
      .find((button) => button.textContent?.trim() === 'Save access')!
      .click();

    expect(setWarehouses).toHaveBeenCalledExactlyOnceWith('u2', { warehouseIds: ['new'] });
  });
});

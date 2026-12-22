import { TestBed } from '@angular/core/testing';
import { TUI_INPUT_DATE_OPTIONS } from '@taiga-ui/kit';
import { TuiDay } from '@taiga-ui/cdk';
import { appConfig } from './app.config';

describe('date input values', () => {
  it('are the API yyyy-MM-dd strings in both directions', () => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: () => ({
        matches: false,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }),
    });
    TestBed.configureTestingModule({ providers: appConfig.providers });
    const { valueTransformer } = TestBed.inject(TUI_INPUT_DATE_OPTIONS);

    const day = valueTransformer.fromControlValue('2026-12-22');
    expect(day).toEqual(new TuiDay(2026, 11, 22));
    expect(valueTransformer.toControlValue(day)).toBe('2026-12-22');

    expect(valueTransformer.fromControlValue(null)).toBeNull();
    expect(valueTransformer.toControlValue(null)).toBeNull();
  });
});

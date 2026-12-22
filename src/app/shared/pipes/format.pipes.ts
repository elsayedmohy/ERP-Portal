import { Pipe, PipeTransform } from '@angular/core';
import { formatDateTime, formatMoney } from '@shared/utils/format';

@Pipe({ name: 'money' })
export class MoneyPipe implements PipeTransform {
  readonly transform = formatMoney;
}

@Pipe({ name: 'dateTime' })
export class DateTimePipe implements PipeTransform {
  readonly transform = formatDateTime;
}

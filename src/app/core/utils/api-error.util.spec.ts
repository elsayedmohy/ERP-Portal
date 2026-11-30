import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { toApiErrorResponse } from './api-error.util';

function problem(status: number, body: Record<string, unknown>, headers?: HttpHeaders) {
  return new HttpErrorResponse({ status, error: body, headers });
}

describe('toApiErrorResponse', () => {
  it('returns the first validation message and keeps the field', () => {
    const error = problem(400, {
      title: 'One or more validation errors occurred.',
      errors: { Email: ['Email is required.'], Password: ['Password is required.'] },
    });

    const result = toApiErrorResponse(error);

    expect(result.message).toBe('Email is required.');
    expect(result.errors?.[0].field).toBe('Email');
    expect(result.status).toBe(400);
  });

  it('keeps a business detail and code for a 409 conflict', () => {
    const result = toApiErrorResponse(
      problem(409, {
        title: 'Conflict',
        detail: 'Order was changed by another user.',
        code: 'order_changed',
      }),
    );

    expect(result.message).toBe('Order was changed by another user.');
    expect(result.code).toBe('order_changed');
  });

  it('uses a friendly message for a 403 without a useful body', () => {
    const result = toApiErrorResponse(problem(403, { title: 'Forbidden', detail: '403 Forbidden' }));
    expect(result.message).toBe('You do not have permission to do that.');
  });

  it('adds Retry-After seconds to a 429 message', () => {
    const result = toApiErrorResponse(
      problem(
        429,
        { title: 'Too Many Requests' },
        new HttpHeaders({ 'Retry-After': '30' }),
      ),
    );

    expect(result.status).toBe(429);
    expect(result.title).toBe('Too Many Requests');
    expect(result.retryAfterSeconds).toBe(30);
    expect(result.message).toContain('30 seconds');
  });

  it('reads the correlation id from the response header', () => {
    const result = toApiErrorResponse(
      problem(
        500,
        { title: 'Server error' },
        new HttpHeaders({ 'x-correlation-id': 'corr-123' }),
      ),
    );

    expect(result.correlationId).toBe('corr-123');
  });
});

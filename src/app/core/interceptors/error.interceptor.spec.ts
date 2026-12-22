import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AlertService } from '@core/services/alert.service';
import { errorInterceptor } from './error.interceptor';

describe('errorInterceptor', () => {
  it('says how long to wait when there were too many requests, once for a burst', () => {
    const error = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        { provide: AlertService, useValue: { error } },
      ],
    });
    const http = TestBed.inject(HttpClient);
    for (const path of ['/a', '/b']) {
      http.get(path).subscribe({ error: () => undefined });
      TestBed.inject(HttpTestingController)
        .expectOne(path)
        .flush(null, {
          status: 429,
          statusText: 'Too Many Requests',
          headers: { 'Retry-After': '10' },
        });
    }

    expect(error).toHaveBeenCalledExactlyOnceWith('Too many requests. Try again in 10 seconds.');
  });
});

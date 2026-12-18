import {
  HttpClient,
  HttpErrorResponse,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { type MockInstance, vi } from 'vitest';

import { errorInterceptor } from './error.interceptor';

describe('errorInterceptor', () => {
  const endpoint = '/api/v1/traders';
  const observationUrl = `${endpoint}/101`;

  let client: HttpClient;
  let http: HttpTestingController;
  let consoleError: MockInstance<typeof console.error>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    client = TestBed.inject(HttpClient);
    http = TestBed.inject(HttpTestingController);
    consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleError.mockRestore();
    http.verify();
  });

  it('passes a successful response through without logging an error', async () => {
    const body = { id: 101, value: 12500.75 };
    const result = firstValueFrom(client.get(observationUrl, { observe: 'response' }));
    http.expectOne({ method: 'GET', url: observationUrl }).flush(body);

    await expect(result).resolves.toMatchObject({ status: 200, body });
    expect(consoleError).not.toHaveBeenCalled();
  });

  it.each([
    {
      url: `${endpoint}/not-a-number`,
      status: 400,
      statusText: 'Bad Request',
      body: { status: 400, error: 'Bad Request', path: `${endpoint}/not-a-number` },
    },
    {
      url: `${endpoint}/999`,
      status: 404,
      statusText: 'Not Found',
      body: {
        type: 'about:blank',
        title: 'Not Found',
        status: 404,
        detail: 'Trade observation not found with id: 999',
      },
    },
    {
      url: observationUrl,
      status: 500,
      statusText: 'Internal Server Error',
      body: { status: 500, error: 'Internal Server Error', path: observationUrl },
    },
  ])(
    'logs HTTP $status and propagates the original body',
    async ({ url, status, statusText, body }) => {
      const result = firstValueFrom(client.get(url));
      const request = http.expectOne({ method: 'GET', url });
      request.flush(structuredClone(body), { status, statusText });

      await expect(result).rejects.toBeInstanceOf(HttpErrorResponse);
      await expect(result).rejects.toMatchObject({ status, statusText, url });
      await expect(result).rejects.toHaveProperty('error', body);
      expect(consoleError).toHaveBeenCalledExactlyOnceWith('HTTP Error:', status);
    },
  );

  it('logs and propagates a connection failure with status 0', async () => {
    const networkError = new ProgressEvent('error');
    const result = firstValueFrom(client.get(observationUrl));
    const request = http.expectOne({ method: 'GET', url: observationUrl });
    request.error(networkError);

    await expect(result).rejects.toBeInstanceOf(HttpErrorResponse);
    await expect(result).rejects.toMatchObject({ status: 0, url: observationUrl });
    await expect(result).rejects.toHaveProperty('error', networkError);
    expect(consoleError).toHaveBeenCalledExactlyOnceWith('HTTP Error:', 0);
  });
});

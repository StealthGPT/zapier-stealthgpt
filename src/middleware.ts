import type {
  AfterResponseMiddleware,
  BeforeRequestMiddleware,
  HttpResponse,
  ZObject,
} from 'zapier-platform-core';

const includeApiToken: BeforeRequestMiddleware = (request, _z, bundle) => {
  const apiToken = bundle.authData?.apiToken;
  if (apiToken) {
    request.headers = request.headers ?? {};
    request.headers['api-token'] = apiToken;
  }
  return request;
};

interface ApiErrorBody {
  message?: string;
  error?: { message?: string } | string;
  info?: Array<{ message?: string; path?: string[] }>;
}

function extractMessage(response: HttpResponse, fallback: string): string {
  const data = response.data as ApiErrorBody | undefined;
  if (data) {
    if (typeof data.message === 'string' && data.message) {
      const details = (data.info ?? [])
        .map((item) => item?.message)
        .filter((m): m is string => Boolean(m))
        .join('; ');
      return details ? `${data.message} (${details})` : data.message;
    }
    const { error } = data;
    if (typeof error === 'string' && error) {
      return error;
    }
    if (
      error &&
      typeof error === 'object' &&
      typeof error.message === 'string'
    ) {
      return error.message;
    }
  }
  return response.content?.slice(0, 300) || fallback;
}

const handleErrors: AfterResponseMiddleware = (response, z: ZObject) => {
  // Callers that opt into `skipThrowForStatus` (e.g. the run-status search
  // probing endpoints) handle non-2xx responses themselves.
  if (response.skipThrowForStatus || response.status < 400) {
    return response;
  }

  if (response.status === 401) {
    throw new z.errors.RefreshAuthError(
      'Your StealthGPT API token is invalid or expired. Please reconnect your account.',
    );
  }

  if (response.status === 402) {
    throw new z.errors.Error(
      extractMessage(
        response,
        'Payment required: insufficient credits or no payment method on file.',
      ),
      'PaymentRequired',
      response.status,
    );
  }

  if (response.status === 429) {
    const retryAfter = Number(response.getHeader('retry-after')) || 60;
    throw new z.errors.ThrottledError(
      extractMessage(response, 'Rate limited by StealthGPT.'),
      retryAfter,
    );
  }

  if (response.status >= 500) {
    throw new z.errors.Error(
      extractMessage(response, 'StealthGPT server error. Please try again.'),
      'ServerError',
      response.status,
    );
  }

  throw new z.errors.Error(
    extractMessage(response, 'Request to StealthGPT failed.'),
    'RequestError',
    response.status,
  );
};

export const befores = [includeApiToken];
export const afters = [handleErrors];

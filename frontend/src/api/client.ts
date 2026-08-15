export interface ApiError {
  status: number;
  code: string;
  message: string;
  details?: any;
}

class ApiClient {
  private baseUrl = (import.meta.env.VITE_API_URL as string) || '/api/v1';

  private getAccessToken(): string | null {
    return localStorage.getItem('access_token');
  }

  private getRefreshToken(): string | null {
    return localStorage.getItem('refresh_token');
  }

  public setTokens(accessToken: string, refreshToken?: string): void {
    localStorage.setItem('access_token', accessToken);
    if (refreshToken) {
      localStorage.setItem('refresh_token', refreshToken);
    }
  }

  public clearTokens(): void {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('user');
  }

  private async refreshAccessToken(): Promise<string | null> {
    const refreshToken = this.getRefreshToken();
    if (!refreshToken) return null;

    try {
      const response = await fetch(`${this.baseUrl}/auth/refresh`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ refreshToken }),
      });

      if (!response.ok) {
        this.clearTokens();
        return null;
      }

      const data = await response.json();
      const newAccessToken = data.access_token || data.accessToken;
      const newRefreshToken = data.refresh_token || data.refreshToken;

      if (newAccessToken) {
        this.setTokens(newAccessToken, newRefreshToken);
        return newAccessToken;
      }
      return null;
    } catch {
      this.clearTokens();
      return null;
    }
  }

  public async request<T = any>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;
    const token = this.getAccessToken();

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string>),
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    let response: Response;
    try {
      response = await fetch(url, {
        ...options,
        headers,
      });
    } catch (networkErr: any) {
      console.error('[API Network Error]:', networkErr);
      throw {
        status: 0,
        code: 'NETWORK_ERROR',
        message: 'Cannot connect to server. Please check your network connection or verify that the backend API is online.',
      } as ApiError;
    }

    // Auto-refresh token on 401 if refreshToken exists
    if (response.status === 401 && this.getRefreshToken()) {
      const newToken = await this.refreshAccessToken();
      if (newToken) {
        headers['Authorization'] = `Bearer ${newToken}`;
        try {
          response = await fetch(url, {
            ...options,
            headers,
          });
        } catch (retryErr: any) {
          throw {
            status: 0,
            code: 'NETWORK_ERROR',
            message: 'Connection failed during authentication refresh.',
          } as ApiError;
        }
      }
    }

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const fallbackMsg =
        response.status === 429
          ? 'Too many requests. Please slow down and try again shortly.'
          : response.status === 409
          ? 'An account with this email or username already exists.'
          : response.status === 404
          ? 'Requested resource not found.'
          : response.status >= 500
          ? 'Server encountered an internal error. Please try again.'
          : 'Request failed. Please check your input.';

      const error: ApiError = {
        status: response.status,
        code: data.code || data.error_code || 'REQUEST_FAILED',
        message: data.message || data.error || fallbackMsg,
        details: data.details,
      };
      throw error;
    }

    return data as T;
  }

  public get<T = any>(endpoint: string, options?: RequestInit): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: 'GET' });
  }

  public post<T = any>(endpoint: string, body?: any, options?: RequestInit): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  public put<T = any>(endpoint: string, body?: any, options?: RequestInit): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'PUT',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  public patch<T = any>(endpoint: string, body?: any, options?: RequestInit): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'PATCH',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  public delete<T = any>(endpoint: string, body?: any, options?: RequestInit): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'DELETE',
      body: body ? JSON.stringify(body) : undefined,
    });
  }
}

export const api = new ApiClient();

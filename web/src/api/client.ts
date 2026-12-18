import { webEnv } from '../config/env'

class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message)
  }
}

function getToken() {
  return localStorage.getItem('token')
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken()
  const res = await apiRequest(path, options)
  const text = await res.text()
  const data = text ? JSON.parse(text) : null

  if (!res.ok) {
    if (res.status === 401 && token) {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
    }
    throw new ApiError(res.status, data?.error || 'error', data?.message || 'Erro inesperado')
  }
  return data as T
}

export function apiRequest(path: string, options: RequestInit = {}) {
  const headers = new Headers(options.headers)
  const token = getToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (options.body && !(options.body instanceof FormData)) headers.set('Content-Type', 'application/json')
  return fetch(`${webEnv.apiUrl}/api${path}`, { ...options, headers })
}

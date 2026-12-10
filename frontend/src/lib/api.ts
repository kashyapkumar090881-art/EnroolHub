import type {
  ApplicationDraftResponse,
  ApplicationListResponse,
  AnalyticsSummary,
  LoginResponse,
  ProgramListResponse,
  Program,
  ReviewApplication,
  User
} from './types';

// Use the same-origin API rewrite in production; override this for local development if needed.
const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';
const TOKEN_KEY = 'enrollhub.accessToken';

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
    public readonly details?: { path: string; message: string }[]
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function saveToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const token = getToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(
      'Could not reach the admissions service. Check that the backend is running.',
      0,
      'NETWORK_ERROR'
    );
  }

  const payload = await response.json().catch(() => null) as
    | { error?: { code?: string; message?: string; details?: { path: string; message: string }[] } }
    | T
    | null;
  if (!response.ok) {
    const error = payload && typeof payload === 'object' && 'error' in payload
      ? payload.error
      : undefined;
    throw new ApiError(
      error?.message || `Request failed (${response.status}).`,
      response.status,
      error?.code,
      error?.details
    );
  }
  return payload as T;
}

export const api = {
  login: (email: string, password: string) =>
    request<LoginResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    }),

  register: (name: string, email: string, password: string) =>
    request<LoginResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password })
    }),

  currentUser: () => request<{ user: User }>('/auth/me'),

  programs: () => request<ProgramListResponse>('/programs'),

  myApplications: () => request<ApplicationListResponse>('/applications/mine'),

  saveDraft: (programId: string | number, personalDetails: object, academicDetails: object) =>
    request<ApplicationDraftResponse>('/applications', {
      method: 'POST',
      body: JSON.stringify({
        program_id: Number(programId),
        personal_details: personalDetails,
        academic_details: academicDetails
      })
    }),

  uploadDocument: (applicationId: string | number, docType: string, file: File) => {
    const formData = new FormData();
    formData.append('doc_type', docType);
    formData.append('file', file);
    return request<{ document: { id: string | number } }>(
      `/applications/${applicationId}/documents`,
      { method: 'POST', body: formData }
    );
  },

  submitApplication: (applicationId: string | number) =>
    request<{ application: { id: string | number; status: string } }>(
      `/applications/${applicationId}/submit`,
      { method: 'POST' }
    ),

  reviewApplications: (filters: { status?: string; program_id?: string } = {}) => {
    const query = new URLSearchParams();
    if (filters.status) query.set('status', filters.status);
    if (filters.program_id) query.set('program_id', filters.program_id);
    const queryString = query.toString();
    const suffix = queryString ? `?${queryString}` : '';
    return request<{ applications: ReviewApplication[] }>(`/review/applications${suffix}`);
  },

  analyticsSummary: () => request<AnalyticsSummary>('/analytics/summary'),

  verifyDocument: (documentId: string | number, status: 'verified' | 'rejected', remarks?: string) =>
    request<{ document: { id: string | number; verification_status: string; remarks: string | null } }>(
      `/review/documents/${documentId}`,
      { method: 'PATCH', body: JSON.stringify({ status, remarks }) }
    ),

  finalizeApplication: (
    applicationId: string | number,
    decision: 'approved' | 'waitlisted' | 'rejected',
    reviewerNotes?: string
  ) =>
    request<{ application: { id: string | number; status: string; reviewer_notes: string | null } }>(
      `/review/applications/${applicationId}/decision`,
      { method: 'POST', body: JSON.stringify({ decision, reviewer_notes: reviewerNotes }) }
    ),

  documentFile: async (documentId: string | number): Promise<Blob> => {
    const headers = new Headers();
    const token = getToken();
    if (token) headers.set('Authorization', `Bearer ${token}`);

    let response: Response;
    try {
      response = await fetch(`${API_BASE}/documents/${documentId}/file`, { headers });
    } catch {
      throw new ApiError('Could not reach the admissions service.', 0, 'NETWORK_ERROR');
    }
    if (!response.ok) {
      const payload = await response.json().catch(() => null) as
        | { error?: { code?: string; message?: string } }
        | null;
      throw new ApiError(
        payload?.error?.message || `Document request failed (${response.status}).`,
        response.status,
        payload?.error?.code
      );
    }
    return response.blob();
  },

  createProgram: (program: Omit<Program, 'id'>) =>
    request<{ program: Program }>('/programs', {
      method: 'POST',
      body: JSON.stringify(program)
    }),

  updateProgram: (programId: string | number, changes: Partial<Omit<Program, 'id'>>) =>
    request<{ program: Program }>(`/programs/${programId}`, {
      method: 'PATCH',
      body: JSON.stringify(changes)
    })
};

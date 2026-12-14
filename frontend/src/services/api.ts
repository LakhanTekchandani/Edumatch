import type { DimensionRatings, Institute, Review, ReviewEligibilityState, StudentAssociation, User, VerificationDocument } from '../types';

const configuredBase = import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, '') || '/api';
const base = /^https?:\/\/[^/?#]+$/i.test(configuredBase) ? `${configuredBase}/api` : configuredBase;
const tokenKey = 'edumatch_session';
export const getToken = () => sessionStorage.getItem(tokenKey);
export const setToken = (token?: string) => token
  ? sessionStorage.setItem(tokenKey, token)
  : sessionStorage.removeItem(tokenKey);

export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong. Try again.';

async function request<T>(path: string, method = 'GET', data?: unknown): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (data !== undefined) headers['Content-Type'] = 'application/json';
  let result: Response;
  try {
    result = await fetch(`${base}${path}`, { method, headers, body: data === undefined ? undefined : JSON.stringify(data) });
  } catch {
    throw new ApiError(0, 'Could not connect to EduMatch. Check your connection and try again.');
  }
  const body = result.headers.get('content-type')?.includes('application/json') ? await result.json() : undefined;
  if (!result.ok) {
    if (result.status === 401 && token && token === getToken() && !['/auth/login', '/auth/register'].includes(path)) {
      window.dispatchEvent(new Event('edumatch:session-expired'));
    }
    const message = [502, 503, 504].includes(result.status)
      ? 'The EduMatch backend is temporarily unavailable. Try again when the API is back online.'
      : 'The request failed. Try again.';
    throw new ApiError(result.status, body?.message ?? message);
  }
  if (result.status === 204 || result.status === 201 && body === undefined) return undefined as T;
  if (body === undefined) throw new ApiError(0, 'EduMatch API URL is not configured correctly.');
  return body as T;
}

type AccountRole = 'student' | 'institute';
export type AuthPurpose = 'registration' | 'login';
type Credentials = { email: string; password: string; role: AccountRole };
type ReviewData = { overallRating: number; writtenReview: string; dimensions: DimensionRatings };
type VerificationSubmission = {
  repName: string;
  repDesignation: string;
  officialWebsite: string;
  city: string;
  address: string;
  state: string;
  mode: Institute['mode'];
  proofs: File[];
};

function readProof(file: File): Promise<{ name: string; data: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ name: file.name, data: String(reader.result) });
    reader.onerror = () => reject(new Error(`Could not read ${file.name}.`));
    reader.readAsDataURL(file);
  });
}

export const api = {
  register: (data: Credentials & { fullName: string; mobileNumber: string }) =>
    request<{ purpose: AuthPurpose }>('/auth/register', 'POST', data),
  login: (data: Credentials) => request<{ purpose: AuthPurpose }>('/auth/login', 'POST', data),
  verifyAccount: (data: { email: string; code: string; purpose: AuthPurpose }) =>
    request<{ token: string; user: User }>('/auth/verify', 'POST', data),
  session: () => request<User>('/auth/session'),
  updateAccount: (data: { name: string; mobile: string }) => request<User>('/auth/session', 'PATCH', data),
  requestReset: (email: string) => request('/auth/forgot-password', 'POST', { email }),
  resetPassword: (data: { email: string; password: string; code: string }) => request('/auth/reset-password', 'POST', data),

  getInstitutes: (params?: Record<string, string | number | undefined>) => {
    const query = new URLSearchParams();
    Object.entries(params ?? {}).forEach(([key, value]) => {
      if (value !== undefined && value !== '') query.set(key, String(value));
    });
    return request<Institute[]>(`/institutes?${query}`);
  },
  getInstituteById: async (id: string) => {
    try {
      return await request<Institute>(`/institutes/${id}`);
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return null;
      throw error;
    }
  },
  getOwnInstitute: () => request<Institute>('/institute/profile'),
  updateInstitute: async (profile: Institute, photoFiles: File[] = []) => request<Institute>('/institute/profile', 'PATCH', {
    ...profile, photoFiles: await Promise.all(photoFiles.map(readProof))
  }),
  getReviewsForInstitute: (id: string) => request<Review[]>(`/reviews/institutes/${id}`),
  getOwnInstituteReviews: () => request<Review[]>('/reviews/institute/mine'),
  getReviewsByStudent: () => request<Review[]>('/reviews/mine'),
  checkEligibility: (id: string) =>
    request<{ state: ReviewEligibilityState; association?: StudentAssociation; reason?: string }>(`/reviews/institutes/${id}/eligibility`),
  sendOTP: (id: string) => request<void>(`/reviews/institutes/${id}/otp`, 'POST'),
  verifyOTP: (id: string, code: string) => request<{ reviewGrant: string }>(`/reviews/institutes/${id}/otp/verify`, 'POST', { code }),
  submitReview: (id: string, data: ReviewData & { reviewGrant: string }) => request<Review>(`/reviews/institutes/${id}`, 'POST', data),
  voteHelpful: (id: string, helpful: boolean) => request<{ success: boolean; newCount: number; helpful: boolean }>(`/reviews/${id}/helpful`, 'PUT', { helpful }),
  reportReview: (id: string, reason: string, explanation?: string) => request<void>(`/reviews/${id}/report`, 'POST', { reason, explanation }),
  editReview: (id: string, data: ReviewData) => request<Review>(`/reviews/${id}`, 'PATCH', data),
  deleteReview: (id: string) => request<void>(`/reviews/${id}`, 'DELETE'),
  respondToReview: (id: string, responseText: string, officialRole: string) =>
    request<Review>(`/reviews/institute/${id}/response`, 'PUT', { responseText, officialRole }),

  getStudentAssociations: () => request<StudentAssociation[]>('/institute/associations'),
  addStudentAssociation: (data: { studentName: string; studentEmail: string; courseName: string; batchYear: string }) =>
    request<StudentAssociation>('/institute/associations', 'POST', data),
  updateAssociation: (id: string, data: Partial<Pick<StudentAssociation, 'studentName' | 'courseName' | 'batchYear' | 'status'>>) =>
    request<StudentAssociation>(`/institute/associations/${id}`, 'PATCH', data),
  getVerificationDoc: () => request<VerificationDocument | null>('/institute/verification'),
  submitVerificationDocs: async (data: VerificationSubmission) => request<VerificationDocument>('/institute/verification', 'POST', {
    ...data, proofs: await Promise.all(data.proofs.map(readProof))
  }),
  getShortlist: () => request<string[]>('/shortlist'),
  setShortlisted: (id: string, saved: boolean) => request<void>(`/shortlist/${id}`, saved ? 'PUT' : 'DELETE'),
};

import { apiRequest } from '@/lib/api-client';

export type User = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  employee_no: string | null;
  status: 'active' | 'suspended';
  roles: string[];
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
};

export type Profile = {
  user: User;
  roles: string[];
  permissions: string[];
};

export type LoginResponse = Profile & {
  token: string;
  token_type: 'Bearer';
  expires_at: string | null;
};

export type LoginInput = {
  email: string;
  password: string;
  device_name: string;
};

export function login(input: LoginInput) {
  return apiRequest<LoginResponse>('/auth/login', { method: 'POST', body: input });
}

export function fetchProfile(token: string) {
  return apiRequest<Profile>('/auth/me', { token });
}

export function logout(token: string) {
  return apiRequest<null>('/auth/logout', { method: 'POST', token });
}

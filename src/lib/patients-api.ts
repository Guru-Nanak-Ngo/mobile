import { apiRequest } from '@/lib/api-client';

/** See backend docs/patients.md. */

export type Patient = {
  id: string;
  patient_no: string;
  first_name: string;
  last_name: string;
  full_name: string;
  gender: 'male' | 'female' | 'other' | null;
  date_of_birth: string | null;
  age: number | null;
  phone: string | null;
};

/** Matches first/last/other names, phone, patient number or exact national ID. */
export function searchPatients(query: string, token: string, perPage = 20) {
  return apiRequest<Patient[]>(`/patients?q=${encodeURIComponent(query)}&per_page=${perPage}`, {
    token,
  });
}

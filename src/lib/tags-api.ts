import { apiRequest } from '@/lib/api-client';
import type { Visit } from '@/lib/visits-api';

/** See backend docs/patient-tags.md. */

export type TagStatus = 'available' | 'assigned' | 'lost' | 'retired';

export type ScanAlert = { level: 'info' | 'warning' | 'danger'; message: string };

export type ScannedPatient = {
  id: string;
  patient_no: string;
  full_name: string;
  gender: 'male' | 'female' | 'other' | null;
  date_of_birth: string | null;
  age: number | null;
  phone: string | null;
};

export type TodayAppointment = {
  id: string;
  reference: string;
  start_at: string;
  status: { value: string; label: string };
  department: string;
  practitioner: string;
  queue_number: number | null;
};

export type TagScanResult = {
  tag: { id: string; code: string; status: TagStatus; has_rfid: boolean };
  /** null when the tag isn't paired (available, lost or retired). */
  patient: ScannedPatient | null;
  visit: Visit | null;
  appointments_today: TodayAppointment[];
  alerts: ScanAlert[];
};

/** Identify a patient from whatever the scanner produced; the server normalises the value. */
export function scanTag(value: string, token: string) {
  return apiRequest<TagScanResult>('/tags/scan', {
    method: 'POST',
    body: { value, purpose: 'reception' },
    token,
  });
}

export type PairTagInput = { value: string; replace?: boolean } & (
  | { visit_id: string }
  | { patient_id: string; open_visit?: boolean }
);

export function pairTag(input: PairTagInput, token: string) {
  return apiRequest<unknown>('/tags/pair', { method: 'POST', body: input, token });
}

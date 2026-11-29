import { File } from 'expo-file-system';

import { apiRequest } from '@/lib/api-client';

/** See backend docs/consultations.md ("Take Notes"). */

export type ConsultationStatus =
  | 'awaiting_consent'
  | 'recording'
  | 'paused'
  | 'processing'
  | 'draft_ready'
  | 'failed'
  | 'signed'
  | 'cancelled';

export type ConsultationLanguage = 'en-KE' | 'sw-KE';

export const ConsultationLanguages: { value: ConsultationLanguage; label: string }[] = [
  { value: 'en-KE', label: 'English' },
  { value: 'sw-KE', label: 'Kiswahili' },
];

export type TranscriptSegment = {
  sequence: number;
  source: 'audio' | 'typed';
  text: string;
  duration_ms: number | null;
  confidence: number | null;
  received_at: string;
};

export type ConsultationNotes = {
  chief_complaint?: string | null;
  history_of_present_illness?: string | null;
  examination?: string | null;
  assessment?: string | null;
  diagnoses?: { description: string; icd10?: string | null; certainty?: string | null }[];
  plan?: string | null;
  medications?: {
    name: string;
    dose?: string | null;
    route?: string | null;
    frequency?: string | null;
    duration?: string | null;
  }[];
  investigations?: string[];
  follow_up?: string | null;
  patient_advice?: string | null;
  red_flags?: string[];
  missing_information?: string[];
};

export type Consultation = {
  id: string;
  status: ConsultationStatus;
  language: ConsultationLanguage | null;
  appointment?: { id: string; reference: string; start_at: string; status: string };
  patient?: {
    id: string;
    patient_no: string;
    full_name: string;
    gender: 'male' | 'female' | 'other' | null;
    age: number | null;
  };
  practitioner?: { id: string; name: string };
  context?: {
    visit_no: string;
    triage: {
      status?: string;
      priority?: string | null;
      chief_complaint?: string | null;
      early_warning_score?: number | null;
      flags?: { message: string }[];
    } | null;
    latest_vitals: {
      temperature_c?: number | null;
      pulse_bpm?: number | null;
      blood_pressure?: { display?: string | null } | null;
      spo2?: number | null;
    } | null;
  };
  consent: { confirmed: boolean; confirmed_at: string | null };
  started_at: string;
  ended_at: string | null;
  next_sequence?: number;
  transcript?: { text: string; segments: TranscriptSegment[] };
  draft_notes: ConsultationNotes | null;
  final_notes: ConsultationNotes | null;
  ai: { model: string | null; generated_at: string | null; error: string | null };
  signed: { by: string | null; at: string } | null;
  allowed_actions: string[];
};

export type AudioChunkResult = {
  sequence: number;
  text: string;
  duplicate: boolean;
  next_sequence: number;
};

/** The signed-in doctor's current session. 404 means there's nothing to join yet. */
export function getActiveConsultation(token: string) {
  return apiRequest<Consultation>('/consultations/active', { token });
}

export function getConsultation(id: string, token: string) {
  return apiRequest<Consultation>(`/consultations/${id}`, { token });
}

export function getAppointmentConsultation(appointmentId: string, token: string) {
  return apiRequest<Consultation>(`/appointments/${appointmentId}/consultation`, { token });
}

/** Moves a checked-in appointment to in_progress and opens its consultation (patient must be triaged). */
export function startAppointment(appointmentId: string, token: string) {
  return apiRequest<unknown>(`/appointments/${appointmentId}/start`, { method: 'POST', token });
}

export function confirmConsent(id: string, language: ConsultationLanguage, token: string) {
  return apiRequest<Consultation>(`/consultations/${id}/consent`, {
    method: 'POST',
    body: { confirmed: true, language },
    token,
  });
}

/**
 * Streaming endpoint: one 16 kHz mono 16-bit WAV chunk. Re-sending a stored `sequence`
 * returns 200 with `duplicate: true`, so retries are safe.
 */
export function uploadAudioChunk(
  id: string,
  chunk: { uri: string; sequence: number; durationMs: number },
  token: string,
) {
  const file = new File(chunk.uri);
  const form = new FormData();
  // Expo SDK 58's global fetch (expo/fetch) encodes multipart parts from `bytes()` and throws
  // "Unsupported FormDataPart implementation" for a bare { uri } descriptor. React Native's
  // fetch (EXPO_PUBLIC_USE_RN_FETCH) reads `uri` instead. This part carries both.
  const part = {
    uri: file.uri,
    name: `chunk-${String(chunk.sequence).padStart(4, '0')}.wav`,
    type: 'audio/wav',
    bytes: () => file.bytes(),
  };
  form.append('chunk', part as unknown as Blob);
  form.append('sequence', String(chunk.sequence));
  form.append('duration_ms', String(Math.min(30_000, Math.round(chunk.durationMs))));

  return apiRequest<AudioChunkResult>(`/consultations/${id}/audio`, { method: 'POST', body: form, token });
}

export function pauseConsultation(id: string, token: string) {
  return apiRequest<Consultation>(`/consultations/${id}/pause`, { method: 'POST', token });
}

export function resumeConsultation(id: string, token: string) {
  return apiRequest<Consultation>(`/consultations/${id}/resume`, { method: 'POST', token });
}

/** 202 → `processing` (poll until `draft_ready` / `failed`); 200 → `draft_ready` with a blank form. */
export function stopConsultation(id: string, token: string) {
  return apiRequest<Consultation>(`/consultations/${id}/stop`, { method: 'POST', token });
}

/** Regenerate the AI draft (e.g. after `failed`). Returns 202; poll for the result. */
export function regenerateDraft(id: string, token: string) {
  return apiRequest<Consultation>(`/consultations/${id}/draft`, { method: 'POST', token });
}

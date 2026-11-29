import { apiRequest } from '@/lib/api-client';

/** See backend docs/visits.md. */

export type VisitType = 'outpatient' | 'inpatient' | 'emergency';

export type Visit = {
  id: string;
  visit_no: string;
  type: VisitType;
  status: 'active' | 'checked_out';
  location: string | null;
  department: { slug: string; name: string } | null;
  practitioner: { id: string; name: string } | null;
  opened_at: string;
  allowed_actions: string[];
};


/** Returns the patient's existing active visit instead if they already have one. */
export function openVisit(input: { patient_id: string; type: VisitType; location?: string }, token: string) {
  return apiRequest<Visit>('/visits', { method: 'POST', body: input, token });
}

import { apiRequest } from '@/lib/api-client';

/** See backend docs/appointments.md. Only the fields the app uses are typed. */

export type AppointmentSummary = {
  id: string;
  reference: string;
  status: { value: string; label: string };
  start_at: string;
  queue_number: number | null;
};

/** Only `approved` appointments on their day can be checked in; the fee must be settled. */
export function checkInAppointment(id: string, token: string) {
  return apiRequest<AppointmentSummary>(`/appointments/${id}/check-in`, { method: 'POST', token });
}

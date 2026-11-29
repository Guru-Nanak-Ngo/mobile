import { apiRequest } from '@/lib/api-client';
import type { ScanAlert } from '@/lib/tags-api';

/** See backend docs/lab.md → "Verify the patient at the lab (scan)". */

export type LabOrderSummary = {
  id: string;
  order_no: string;
  priority: string;
  status: string;
  tests: { code: string; name: string; status: string; specimen_type: string | null }[];
};

export type LabScanResult = {
  /** null when no lab_order_id is sent (identification only, which is how this app uses it). */
  match: boolean | null;
  tag: { code: string; status: 'available' | 'assigned' | 'lost' | 'retired' };
  /** null when the wristband is unpaired (patient not admitted), lost or retired. */
  patient: {
    id: string;
    patient_no: string;
    full_name: string;
    gender: 'male' | 'female' | 'other' | null;
    date_of_birth: string | null;
    age: number | null;
  } | null;
  open_orders: LabOrderSummary[];
  alerts: ScanAlert[];
};

/** Identify the patient wearing a wristband at the lab. 404 = tag not registered. */
export function labScan(value: string, token: string) {
  return apiRequest<LabScanResult>('/lab/scan', { method: 'POST', body: { value }, token });
}

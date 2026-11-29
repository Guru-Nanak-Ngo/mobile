import { apiRequest } from '@/lib/api-client';
import type { Visit } from '@/lib/visits-api';

/** See backend docs/reception-checkout.md. */

export type CheckoutCard = { code: string; status: string; has_rfid: boolean };

export type CheckoutIssue = {
  code: string;
  message: string;
  bill_id?: string;
  amount?: number;
  reference?: string;
};

export type CheckoutPreview = {
  patient: {
    id: string;
    patient_no: string;
    full_name: string;
    gender: 'male' | 'female' | 'other' | null;
    age: number | null;
    phone: string | null;
  };
  visit: Visit;
  cards: CheckoutCard[];
  can_checkout: boolean;
  /** Checkout is refused while any blocker remains (e.g. `unpaid_bill`). */
  blockers: CheckoutIssue[];
  /** Allowed, but tell the patient (`open_prescription`, `open_lab_order`, `consultation_open`). */
  warnings: CheckoutIssue[];
};

export type CheckoutResult = {
  checked_out: true;
  visit: Visit & { closed_at: string | null };
  released_cards: CheckoutCard[];
  warnings: CheckoutIssue[];
};

/** Step 1: preview what's still open for the card's visit. Changes nothing. */
export function previewCheckout(value: string, token: string) {
  return apiRequest<CheckoutPreview>('/visits/checkout/scan', {
    method: 'POST',
    body: { value, confirm: false },
    token,
  });
}

/** Step 2: check the visit out and unpair (release) every card paired to it. */
export function confirmCheckout(value: string, token: string) {
  return apiRequest<CheckoutResult>('/visits/checkout/scan', {
    method: 'POST',
    body: { value, confirm: true },
    token,
  });
}

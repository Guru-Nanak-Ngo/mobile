import { ScanTabScreen } from '@/components/navigation/scan-tab-screen';

/** Receptionist "Check out": scan the card when the patient leaves. */
export default function CheckoutTab() {
  return (
    <ScanTabScreen mode="checkout" title="Check out patient" subtitle="Scan the card to check out and free it" />
  );
}

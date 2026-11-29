import { ScanTabScreen } from '@/components/navigation/scan-tab-screen';

/** Lab technician "Verify": confirm the wristband belongs to an admitted patient. */
export default function VerifyTab() {
  return (
    <ScanTabScreen mode="lab" title="Verify patient" subtitle="Confirm the patient is admitted before sampling" />
  );
}

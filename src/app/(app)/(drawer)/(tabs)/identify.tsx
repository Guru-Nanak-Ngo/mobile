import { ScanTabScreen } from '@/components/navigation/scan-tab-screen';
import { useAppActions } from '@/hooks/use-app-actions';

/** Receptionist "Check in" / doctor "Scan": identify the patient from their wristband. */
export default function IdentifyTab() {
  const action = useAppActions().byKey('identify');
  return (
    <ScanTabScreen
      mode="standard"
      title={action?.title ?? 'Scan patient'}
      subtitle="Scan the wristband to identify the patient"
    />
  );
}

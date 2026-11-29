import { Drawer } from 'expo-router/drawer';

import { AppDrawerContent } from '@/components/navigation/app-drawer-content';
import { useTheme } from '@/hooks/use-theme';

/** Side drawer (profile, shortcuts, Sign out) wrapping the role-based tab bar. */
export default function DrawerLayout() {
  const theme = useTheme();

  return (
    <Drawer
      drawerContent={(props) => <AppDrawerContent {...props} />}
      screenOptions={{
        headerShown: false,
        drawerType: 'front',
        drawerStyle: { backgroundColor: theme.background },
      }}>
      <Drawer.Screen name="(tabs)" />
    </Drawer>
  );
}

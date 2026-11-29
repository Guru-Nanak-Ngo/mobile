export const ApiBaseUrl =
  process.env.EXPO_PUBLIC_API_URL ?? 'https://nanak-api.techlup.co.ke/api/v1';


/** Roles allowed to use this app. Others are signed out right after login. */
export const AllowedRoles = ['receptionist', 'doctor', 'lab_technician', 'super_admin'] as const;

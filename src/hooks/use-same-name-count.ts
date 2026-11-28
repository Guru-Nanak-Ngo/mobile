import { useEffect, useState } from 'react';

import { searchPatients } from '@/lib/patients-api';

function normalizeName(name: string) {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * How many *other* registered patients share this exact full name, so staff can be
 * warned to double-check identity. Returns null while loading or if the lookup fails.
 *
 * The registry search matches individual name fields, so we search on the first name
 * and compare full names client-side.
 */
export function useSameNameCount(patientId: string, fullName: string, token: string | null) {
  const [result, setResult] = useState<{ patientId: string; count: number } | null>(null);

  useEffect(() => {
    const firstName = fullName.trim().split(/\s+/)[0];
    if (!token || !firstName) return;

    let cancelled = false;
    searchPatients(firstName, token, 100)
      .then((patients) => {
        if (cancelled) return;
        const target = normalizeName(fullName);
        const count = patients.filter(
          (patient) => patient.id !== patientId && normalizeName(patient.full_name) === target,
        ).length;
        setResult({ patientId, count });
      })
      .catch(() => {
        // Non-critical: the identity card still shows name + DOB for manual confirmation.
      });

    return () => {
      cancelled = true;
    };
  }, [patientId, fullName, token]);

  return result?.patientId === patientId ? result.count : null;
}

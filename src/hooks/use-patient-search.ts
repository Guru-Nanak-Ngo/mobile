import { useRef, useState } from 'react';

import { ApiError } from '@/lib/api-client';
import { searchPatients, type Patient } from '@/lib/patients-api';

const DEBOUNCE_MS = 350;
const MIN_QUERY_LENGTH = 2;

type SearchStatus = 'idle' | 'loading' | 'done' | 'error';

/** Debounced patient registry search, driven from the input's onChangeText. */
export function usePatientSearch(token: string | null) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Patient[]>([]);
  const [status, setStatus] = useState<SearchStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const latestRequest = useRef(0);

  function search(text: string) {
    setQuery(text);
    const term = text.trim();
    const requestId = ++latestRequest.current;

    if (term.length < MIN_QUERY_LENGTH || !token) {
      setResults([]);
      setStatus('idle');
      return;
    }

    setStatus('loading');
    setTimeout(async () => {
      if (requestId !== latestRequest.current) return;
      try {
        const patients = await searchPatients(term, token);
        if (requestId !== latestRequest.current) return;
        setResults(patients);
        setStatus('done');
      } catch (err) {
        if (requestId !== latestRequest.current) return;
        setError(err instanceof ApiError ? err.message : 'Search failed. Try again.');
        setStatus('error');
      }
    }, DEBOUNCE_MS);
  }

  return { query, results, status, error, search };
}

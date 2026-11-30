"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { getAuth, onIdTokenChanged } from 'firebase/auth';
import { useAuth } from '@/hooks/useAuth';
import { firebaseApp } from '@/lib/firebase/firebase';
import { watchCloudChanges, type RecordKind } from '@/services/cloudRecords';

const CloudRecordsContext = createContext<Partial<Record<RecordKind, number>>>({});

export function CloudRecordsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [revisions, setRevisions] = useState<Partial<Record<RecordKind, number>>>({});
  const id = user?.id;

  useEffect(() => {
    if (!firebaseApp || !id) return;
    let stopRecords: (() => void) | undefined;
    const stopAuth = onIdTokenChanged(getAuth(firebaseApp), firebaseUser => {
      stopRecords?.();
      if (firebaseUser?.uid !== id) return;
      stopRecords = watchCloudChanges(kinds => {
        setRevisions(previous => {
          const next = { ...previous };
          for (const kind of kinds) next[kind] = (next[kind] ?? 0) + 1;
          return next;
        });
      }, error => console.warn('Se interrumpió la sincronización de NutriCare.', error.message));
    });
    return () => { stopAuth(); stopRecords?.(); };
  }, [id]);

  return <CloudRecordsContext.Provider value={revisions}>{children}</CloudRecordsContext.Provider>;
}

export function useCloudRevision(...kinds: RecordKind[]) {
  const revisions = useContext(CloudRecordsContext);
  return (kinds.length ? kinds : Object.keys(revisions) as RecordKind[])
    .reduce((total, kind) => total + (revisions[kind] ?? 0), 0);
}

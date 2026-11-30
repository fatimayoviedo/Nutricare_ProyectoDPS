"use client";

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { getAuth } from 'firebase/auth';
import { firebaseApp } from '@/lib/firebase/firebase';
import { authService } from '@/services/authService';
import { useAuth } from '@/hooks/useAuth';
import { getErrorMessage } from '@/utils/errorHandler';

export function EmailVerificationBanner() {
  return <Suspense fallback={null}><VerificationNotice /></Suspense>;
}

function VerificationNotice() {
  const { user } = useAuth();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const result = useSearchParams().get('verification');
  const initialMessage = result === 'sent'
    ? 'Firebase aceptó el envío. Revisa tu bandeja de entrada y la carpeta de correo no deseado.'
    : result === 'retry'
      ? 'La cuenta se creó, pero no se confirmó el envío automático. Pulsa “Enviar enlace” para intentarlo de nuevo.'
      : '';
  const notice = message || initialMessage;
  if (!user || user.role !== 'patient' || !firebaseApp || getAuth(firebaseApp).currentUser?.emailVerified) return null;
  async function act(refresh: boolean) {
    setBusy(true);
    try {
      if (refresh) { await authService.refreshVerification(); window.location.reload(); }
      else { await authService.sendVerification(); setMessage('Enlace enviado. Revisa también la carpeta de correo no deseado.'); }
    } catch (error) { setMessage(getErrorMessage(error)); }
    finally { setBusy(false); }
  }
  return <aside className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm" aria-label="Verificación de correo">
    <p className="font-bold">Verifica tu correo para consultar los expedientes que te compartan.</p>
    <p className="mt-1">Tu nutricionista debe registrar el mismo correo que usaste en esta cuenta.</p>
    <div className="mt-3 flex flex-wrap gap-4"><button disabled={busy} className="font-bold underline disabled:opacity-50" onClick={() => void act(false)}>Enviar enlace</button><button disabled={busy} className="font-bold underline disabled:opacity-50" onClick={() => void act(true)}>Ya verifiqué mi correo</button></div>
    {notice && <p role="status" className="mt-3">{notice}</p>}
  </aside>;
}

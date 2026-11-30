
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { useAuth } from "@/hooks/useAuth";

import type { UserRole } from "@/types";

export default function SeleccionarRolPage() {
  const router = useRouter();

  const {
    user,
    loading,
    completeGoogleProfile,
    logout,
  } = useAuth();

  const [role, setRole] = useState<UserRole | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (loading) return;

    if (!user) {
      router.replace("/login");
      return;
    }

    if (!user.needsRoleSelection) {
      router.replace("/dashboard");
    }
  }, [loading, user, router]);

  async function saveRole() {
    if (saving || !role || !user?.needsRoleSelection) return;

    setSaving(true);
    setError(null);

    try {
      await completeGoogleProfile(role);
      router.replace("/dashboard");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "No se pudo completar el registro."
      );
    } finally {
      setSaving(false);
    }
  }

  async function switchAccount() {
    try {
      await logout();
      router.replace("/login");
    } catch {
      setError("No se pudo cerrar la sesión.");
    }
  }

  if (loading || !user || !user.needsRoleSelection) {
    return (
      <p className="text-center text-sm">
        Verificando tu cuenta...
      </p>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-bold text-[var(--primary)]">
          Configuración inicial
        </p>

        <h1 className="mt-2 text-3xl font-extrabold">
          ¡Bienvenido a NutriCare!
        </h1>

        <p className="mt-3 text-sm text-[var(--ink-muted)]">
          Selecciona cómo utilizarás la aplicación.
          Esta configuración se guardará en tu perfil.
        </p>
      </div>

      <div className="rounded-xl bg-[var(--surface-muted)] p-4">
        <p className="font-semibold">{user.name}</p>
        <p className="text-sm text-[var(--ink-muted)]">
          {user.email}
        </p>
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      <form
        onSubmit={(event) => {
          event.preventDefault();
          void saveRole();
        }}
        className="space-y-4"
      >
        <label className="flex cursor-pointer gap-3 rounded-xl border p-4">
          <input
            type="radio"
            name="role"
            value="patient"
            checked={role === "patient"}
            onChange={() => setRole("patient")}
          />

          <span>
            <strong className="block">Soy paciente</strong>
            <span className="mt-1 block text-sm text-[var(--ink-muted)]">
              Consultar mis planes, registrar comidas
              y revisar mi progreso nutricional.
            </span>
          </span>
        </label>

        <label className="flex cursor-pointer gap-3 rounded-xl border p-4">
          <input
            type="radio"
            name="role"
            value="nutritionist"
            checked={role === "nutritionist"}
            onChange={() => setRole("nutritionist")}
          />

          <span>
            <strong className="block">
              Soy nutricionista
            </strong>
            <span className="mt-1 block text-sm text-[var(--ink-muted)]">
              Administrar expedientes, registrar
              mediciones y asignar planes alimenticios.
            </span>
          </span>
        </label>

        <Button
          type="submit"
          fullWidth
          disabled={saving || !role}
        >
          {saving
            ? "Guardando perfil..."
            : "Continuar"}
        </Button>
      </form>

      <Button
        type="button"
        variant="ghost"
        fullWidth
        disabled={saving}
        onClick={() => void switchAccount()}
      >
        Usar otra cuenta
      </Button>
    </div>
  );
}

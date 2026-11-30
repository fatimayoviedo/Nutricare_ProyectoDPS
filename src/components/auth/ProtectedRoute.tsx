
"use client";

import { Fragment, useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";

import { useAuth } from "@/hooks/useAuth";
import { Spinner } from "@/components/ui/Spinner";

import type { UserRole } from "@/types";

export function ProtectedRoute({
  children,
  allowedRoles,
}: {
  children: ReactNode;
  allowedRoles?: UserRole[];
}) {
  const { loading, user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const needsRoleSelection =
    Boolean(user?.needsRoleSelection);

  const authorized = Boolean(
    user &&
    !needsRoleSelection &&
    (!allowedRoles || allowedRoles.includes(user.role))
  );

  useEffect(() => {
    if (loading) return;

    if (!user) {
      router.replace(
        `/login?redirect=${encodeURIComponent(pathname)}`
      );
      return;
    }

    if (needsRoleSelection) {
      router.replace("/seleccionar-rol");
      return;
    }

    if (!authorized) {
      router.replace("/dashboard");
    }
  }, [
    authorized,
    loading,
    needsRoleSelection,
    pathname,
    router,
    user,
  ]);

  if (loading || !authorized) {
    return (
      <div className="grid min-h-screen place-items-center">
        <Spinner label="Verificando acceso" />
      </div>
    );
  }

  return <Fragment key={user?.id}>{children}</Fragment>;
}

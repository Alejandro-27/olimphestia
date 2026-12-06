"use client";

import { useEffect, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

interface MercadoPagoBrickProps {
  preferenceId: string;
  onStatusChange?: (status: "approved" | "rejected" | "pending") => void;
}

export function MercadoPagoBrick({ preferenceId, onStatusChange }: MercadoPagoBrickProps) {
  const [error, setError] = useState<string | null>(null);
  const publicKey = process.env.NEXT_PUBLIC_MP_PUBLIC_KEY as string | undefined;

  useEffect(() => {
    if (!preferenceId) return;

    if (!publicKey) {
      setError("Public key de Mercado Pago no configurada");
      return;
    }

    const Mercadopago = window as unknown as {
      Mercadopago: new (key: string) => {
        bricks: () => {
          create: (type: string, element: string, opts: unknown) => void;
        };
      };
    };

    if (Mercadopago.Mercadopago) {
      const mp = new Mercadopago.Mercadopago(publicKey);
      const bricks = mp.bricks();

      bricks.create("wallet", "bricks-container", {
        initialization: {
          preferenceId,
        },
        callbacks: {
          onError: (error: unknown) => {
            setError(
              (error as { message?: string })?.message ?? "Error al cargar la pasarela de pago",
            );
          },
        },
      });
      return;
    }

    const script = document.createElement("script");
    script.src = "https://sdk.mercadopago.com/js/v2";
    script.async = true;
    script.onload = () => {
      const mp = new Mercadopago.Mercadopago(publicKey);
      const bricks = mp.bricks();

      bricks.create("wallet", "bricks-container", {
        initialization: {
          preferenceId,
        },
        callbacks: {
          onError: (error: unknown) => {
            setError(
              (error as { message?: string })?.message ?? "Error al cargar la pasarela de pago",
            );
          },
        },
      });
    };
    script.onerror = () => {
      setError("No se pudo cargar el SDK de Mercado Pago");
    };
    document.head.appendChild(script);

    return () => {
      document.head.removeChild(script);
    };
  }, [preferenceId, publicKey]);

  // Leer parametros de retorno de MP (auto_return redirige aqui)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const status = params.get("mp_status");
    const paymentId = params.get("payment_id");

    if (status === "approved" && paymentId && onStatusChange) {
      onStatusChange("approved");
    } else if (status === "rejected" && onStatusChange) {
      onStatusChange("rejected");
    } else if (status === "pending" && onStatusChange) {
      onStatusChange("pending");
    }
  }, [onStatusChange]);

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Error de pago</AlertTitle>
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  return <div id="bricks-container" className="w-full h-[500px]" />;
}

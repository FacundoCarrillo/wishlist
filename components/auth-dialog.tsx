"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Loader2, Lock, Mail, Sparkles, Wand2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";

interface AuthDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AuthDialog({ open, onOpenChange }: AuthDialogProps) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSendingMagicLink, setIsSendingMagicLink] = useState(false);

  async function handlePasswordAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanEmail = email.trim();

    if (!cleanEmail || !cleanEmail.includes("@")) {
      toast.error("Ingresá un correo electrónico válido.");
      return;
    }

    if (password.length < 6) {
      toast.error("La contraseña debe tener al menos 6 caracteres.");
      return;
    }

    setIsLoading(true);
    try {
      const supabase = createClient();

      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });

        if (error) {
          toast.error("No pudimos iniciar sesión", {
            description:
              error.message === "Invalid login credentials"
                ? "Correo o contraseña incorrectos."
                : error.message,
          });
          return;
        }

        toast.success("¡Bienvenido de vuelta!", {
          description: "Sincronizando tus listas y precios con la nube...",
        });
        setPassword("");
        onOpenChange(false);
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });

        if (error) {
          toast.error("No se pudo crear la cuenta", {
            description: error.message,
          });
          return;
        }

        if (data.session) {
          toast.success("¡Cuenta creada con éxito!", {
            description: "Tus productos ahora se sincronizan en Supabase.",
          });
          setPassword("");
          onOpenChange(false);
        } else {
          toast.success("Revisá tu correo electrónico", {
            description:
              "Te enviamos un enlace de confirmación para activar tu cuenta.",
          });
          onOpenChange(false);
        }
      }
    } catch {
      toast.error("Error inesperado al conectar con Supabase Auth.");
    } finally {
      setIsLoading(false);
    }
  }

  async function handleMagicLink() {
    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      toast.error("Escribí tu correo arriba para recibir el enlace mágico.");
      return;
    }

    setIsSendingMagicLink(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOtp({
        email: cleanEmail,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) {
        toast.error("No se pudo enviar el enlace", {
          description: error.message,
        });
        return;
      }

      toast.success("Enlace mágico enviado", {
        description: `Revisá la bandeja de entrada de ${cleanEmail}.`,
      });
      onOpenChange(false);
    } catch {
      toast.error("Error al solicitar el enlace mágico.");
    } finally {
      setIsSendingMagicLink(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mb-1 flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Sparkles className="size-4" />
          </div>
          <DialogTitle>Sincronizá tu PrecioRadar</DialogTitle>
          <DialogDescription>
            Guardá tus carpetas en la nube, mantené tus productos desde
            cualquier dispositivo y prepará alertas de bajada de precio.
          </DialogDescription>
        </DialogHeader>

        <Tabs
          value={mode}
          onValueChange={(val) => {
            if (val === "signin" || val === "signup") {
              setMode(val);
            }
          }}
          className="mt-1"
        >
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="signin">Iniciar sesión</TabsTrigger>
            <TabsTrigger value="signup">Crear cuenta</TabsTrigger>
          </TabsList>

          <TabsContent value={mode} className="mt-4">
            <form onSubmit={handlePasswordAuth} className="space-y-3">
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tu@email.com"
                  className="h-10 pl-9"
                  required
                />
              </div>

              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="password"
                  autoComplete={
                    mode === "signin" ? "current-password" : "new-password"
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Contraseña (mínimo 6 caracteres)"
                  className="h-10 pl-9"
                  required
                />
              </div>

              <Button
                type="submit"
                size="lg"
                className="h-10 w-full"
                disabled={isLoading || isSendingMagicLink}
              >
                {isLoading && <Loader2 className="size-4 animate-spin" />}
                {mode === "signin" ? "Entrar a mi cuenta" : "Registrarme gratis"}
              </Button>
            </form>

            <div className="relative my-4">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t" />
              </div>
              <div className="relative flex justify-center text-[11px] uppercase">
                <span className="bg-popover px-2 text-muted-foreground">
                  o acceso rápido
                </span>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={handleMagicLink}
              disabled={isLoading || isSendingMagicLink}
            >
              {isSendingMagicLink ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Wand2 className="size-4" />
              )}
              Enviar enlace mágico al email
            </Button>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

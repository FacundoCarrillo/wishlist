"use client";

import { useState, type FormEvent } from "react";
import { FolderPlus } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface NewCollectionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existingCollections: string[];
  onCreate: (name: string) => void;
}

export function NewCollectionDialog({
  open,
  onOpenChange,
  existingCollections,
  onCreate,
}: NewCollectionDialogProps) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleaned = name.trim();

    if (cleaned.length < 2) {
      setError("El nombre debe tener al menos 2 caracteres.");
      return;
    }

    if (cleaned.length > 28) {
      setError("Usá un nombre corto (máximo 28 caracteres).");
      return;
    }

    const duplicate = ["Todas", ...existingCollections].some(
      (col) => col.toLowerCase() === cleaned.toLowerCase()
    );
    if (duplicate) {
      setError("Ya tenés una colección con ese nombre.");
      return;
    }

    onCreate(cleaned);
    setName("");
    setError(null);
    onOpenChange(false);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          setName("");
          setError(null);
        }
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FolderPlus className="size-4 text-primary" />
            Nueva lista o carpeta
          </DialogTitle>
          <DialogDescription>
            Organizá tus productos por objetivo (ej. «Viaje», «Navidad»,
            «Oficina» o «Regalos»).
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1.5">
            <Input
              autoFocus
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Ej: Viaje a Europa, Regalos Mamá..."
              maxLength={28}
              aria-label="Nombre de la colección"
            />
            {error && <p className="text-xs text-destructive">{error}</p>}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit">Crear lista</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

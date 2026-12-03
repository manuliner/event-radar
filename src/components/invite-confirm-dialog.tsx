"use client";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

type InviteConfirmDialogProps = {
  open: boolean;
  friendLabel: string | null;
  loading: boolean;
  onConfirm: () => void;
  onDecline: () => void;
};

export function InviteConfirmDialog({
  open,
  friendLabel,
  loading,
  onConfirm,
  onDecline,
}: InviteConfirmDialogProps) {
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !loading) onDecline();
      }}
    >
      <AlertDialogContent className="sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle>Einladung annehmen?</AlertDialogTitle>
          <AlertDialogDescription>
            {friendLabel
              ? `Mit ${friendLabel} als Freunde verbinden? Dann seht ihr unter Gemeinsam, wohin ihr beide wollt.`
              : "Diese Einladung annehmen und als Freunde verbinden?"}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={loading} onClick={onDecline}>
            Ablehnen
          </AlertDialogCancel>
          <Button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className="bg-[var(--ink)] text-[var(--canvas)] hover:bg-[var(--signal)]"
          >
            {loading ? "Verbinde…" : "Verbinden"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

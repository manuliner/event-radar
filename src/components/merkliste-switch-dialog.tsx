"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { merklisteSwitchPrompt } from "@/packages/merkliste/switch";

type MerklisteSwitchDialogProps = {
  open: boolean;
  label: string | null;
  onChoose: (adopt: boolean) => void;
};

export function MerklisteSwitchDialog({
  open,
  label,
  onChoose,
}: MerklisteSwitchDialogProps) {
  const prompt = merklisteSwitchPrompt(label);
  const [title, ...rest] = prompt.split("? ");
  const description = rest.length > 0 ? rest.join("? ") : prompt;

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onChoose(false);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}?</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => onChoose(false)}>
            Hier bleiben
          </AlertDialogCancel>
          <AlertDialogAction onClick={() => onChoose(true)}>
            Wechseln
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

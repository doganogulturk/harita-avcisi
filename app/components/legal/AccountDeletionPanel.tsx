"use client";

import { messages } from "@/lib/i18n";
import Link from "next/link";
import { useState } from "react";
import { DeleteAccountDialog } from "../DeleteAccountDialog";
import { usePlayer } from "@/lib/hooks/usePlayer";

/**
 * Hesap Silme sayfasının sonundaki silme kutusu. Hesabı silme oyunun ana ekranında durmaz (orada görünmesi insanı silmeye
 * yöneltir); ana menüdeki hesap menüsü (profil resmi) → Hesap silme ile bu sayfaya gelinir. Giriş yapılmışsa kutu çıkar, onay penceresinden
 * sonra hesap silinir. Giriş yapılmamışsa (ya da sayfa mağaza kaydından açıldıysa) yalnızca sayfanın metni kalır.
 */
export function AccountDeletionPanel() {
  const [player, , isLoaded] = usePlayer();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isDeleted, setIsDeleted] = useState(false);
  const text = messages().deletion;

  if (isDeleted) {
    return (
      <div className="mt-6 rounded-2xl border border-emerald-300/40 bg-emerald-400/15 p-4 sm:p-5">
        <p className="!mt-0 font-bold text-white">{text.deleted}</p>
        <p>
          {text.sessionClosed}
          <Link href="/">{text.backToGame}</Link>
        </p>
      </div>
    );
  }

  if (!isLoaded || !player) return null;

  return (
    <div className="mt-6 rounded-2xl border border-rose-300/40 bg-rose-500/15 p-4 sm:p-5">
      <p className="!mt-0 font-bold text-white">{text.signedInAs(player.name)}</p>
      <p>{text.canDelete}</p>
      <button
        className="mt-3 rounded-full bg-rose-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-rose-700 focus-visible:ring-2 focus-visible:ring-rose-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b3a5b] focus-visible:outline-none"
        onClick={() => setIsDialogOpen(true)}
        type="button"
      >
        {text.deleteButton}
      </button>

      {isDialogOpen && (
        <DeleteAccountDialog
          onClose={() => setIsDialogOpen(false)}
          onDeleted={() => {
            setIsDialogOpen(false);
            setIsDeleted(true);
          }}
          player={player}
        />
      )}
    </div>
  );
}

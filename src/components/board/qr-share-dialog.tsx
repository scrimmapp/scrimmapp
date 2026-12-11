"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { MessageSquare, Link2 } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";

export function QrShareDialog({
  open,
  onClose,
  url,
  title,
}: {
  open: boolean;
  onClose: () => void;
  url: string;
  title: string;
}) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const showToast = useToast();

  useEffect(() => {
    if (!open || qrDataUrl) return;
    // Dark-on-white regardless of theme: phone cameras read high-contrast codes most reliably.
    QRCode.toDataURL(url, { width: 520, margin: 1, errorCorrectionLevel: "M", color: { dark: "#0f1a12", light: "#ffffff" } })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(null));
  }, [open, url, qrDataUrl]);

  async function handleCopy() {
    await navigator.clipboard?.writeText(url);
    showToast("Link copied");
  }

  const smsBody = encodeURIComponent(`${title} · find scrimmages on ScrimmApp ${url}`);

  return (
    <Dialog open={open} onClose={onClose} title="Share via QR code" className="max-w-sm">
      <div className="space-y-3 text-center">
        <p className="text-[13px] font-semibold text-ink-2">Point another phone&apos;s camera at this code to open the listing.</p>
        <div className="mx-auto flex aspect-square w-full max-w-[260px] items-center justify-center rounded-card border border-rule bg-white p-3">
          {qrDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- generated data URL, nothing for next/image to optimize
            <img src={qrDataUrl} alt={`QR code linking to ${title}`} className="h-full w-full" />
          ) : (
            <span className="text-[12px] text-muted">Generating…</span>
          )}
        </div>
        <p className="truncate text-[12px] text-muted">{title}</p>
        <div className="grid grid-cols-2 gap-2">
          <a
            href={`sms:?&body=${smsBody}`}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-control border border-rule-2 bg-paper text-[13px] font-bold text-ink-2 transition-colors hover:bg-surface-2"
          >
            <MessageSquare size={15} strokeWidth={2.2} />
            Text it
          </a>
          <button
            type="button"
            onClick={handleCopy}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-control border border-rule-2 bg-paper text-[13px] font-bold text-ink-2 transition-colors hover:bg-surface-2"
          >
            <Link2 size={15} strokeWidth={2.2} />
            Copy link
          </button>
        </div>
      </div>
    </Dialog>
  );
}

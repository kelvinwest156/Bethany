import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Check, Share2, Maximize2, Globe, Lock, QrCode } from 'lucide-react';
import type { LiveRoomVisibility } from '../types';

export function formatRoomPin(code: string): string {
  const digits = String(code || '').replace(/[^A-Za-z0-9]/g, '');
  if (digits.length === 6) {
    return `${digits.slice(0, 3)} ${digits.slice(3)}`;
  }
  return digits;
}

export function buildRoomJoinUrl(code: string): string {
  if (typeof window === 'undefined') return `/?joinPin=${code}`;
  const origin = window.location.origin;
  const cleanPath = window.location.pathname.replace(/\/+$/, '');
  return `${origin}${cleanPath}/?joinPin=${encodeURIComponent(code)}`;
}

export function buildRoomWatchUrl(code: string): string {
  if (typeof window === 'undefined') return `/?watchPin=${code}`;
  const origin = window.location.origin;
  const cleanPath = window.location.pathname.replace(/\/+$/, '');
  return `${origin}${cleanPath}/?watchPin=${encodeURIComponent(code)}`;
}

interface QRCodeCardProps {
  code: string;
  gateName: string;
  title: string;
  visibility: LiveRoomVisibility;
  variant?: 'compact' | 'projector';
  onOpenProjector?: () => void;
  onToast: (msg: string) => void;
}

export const QRCodeCard: React.FC<QRCodeCardProps> = ({
  code,
  gateName,
  title,
  visibility,
  variant = 'compact',
  onOpenProjector,
  onToast,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedPin, setCopiedPin] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const joinUrl = buildRoomJoinUrl(code);
  const formattedPin = formatRoomPin(code);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(joinUrl, {
      width: variant === 'projector' ? 360 : 220,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#111315',
        light: '#FFFFFF',
      },
    })
      .then((dataUrl) => {
        if (active) setQrDataUrl(dataUrl);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [joinUrl, variant]);

  async function handleCopyPin() {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedPin(true);
      onToast(`PIN ${formattedPin} copied!`);
      window.setTimeout(() => setCopiedPin(false), 1800);
    } catch {
      onToast(`Room PIN: ${formattedPin}`);
    }
  }

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopiedLink(true);
      onToast('Invite link copied — share in your fellowship chat!');
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      onToast(joinUrl);
    }
  }

  async function handleShareInvite() {
    const shareText = `Join "${title}" (${gateName}) on Bethany Live!\nRoom PIN: ${formattedPin}\n${joinUrl}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${title} — Bethany Live`,
          text: `Join our live Bible game! PIN: ${formattedPin}`,
          url: joinUrl,
        });
        return;
      }
      await navigator.clipboard.writeText(shareText);
      onToast('Invite message copied — paste in WhatsApp or group chat!');
    } catch {
      // User cancelled share sheet
    }
  }

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(
    `🔥 Join "${title}" (${gateName}) on Bethany Live!\nRoom PIN: ${formattedPin}\nTap to join instantly: ${joinUrl}`
  )}`;

  if (variant === 'projector') {
    return (
      <div className="text-center space-y-5">
        <div className="flex items-center justify-center gap-2 flex-wrap">
          <span className="px-3 py-1 rounded-full bg-[#F7F6F2] text-xs font-semibold text-[#111315]">
            🏛️ {gateName}
          </span>
          <span
            className={`px-3 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1 ${
              visibility === 'open'
                ? 'bg-[#E8F1EC] text-[#1F4B38]'
                : 'bg-[#FEF3C7] text-[#92400E]'
            }`}
          >
            {visibility === 'open' ? (
              <>
                <Globe className="w-3 h-3" /> Open Campus Room
              </>
            ) : (
              <>
                <Lock className="w-3 h-3" /> Private Invite
              </>
            )}
          </span>
        </div>

        {/* Crisp Scannable QR Frame */}
        <div className="inline-flex flex-col items-center p-5 rounded-[28px] bg-[#F7F6F2] border border-black/[0.06]">
          <div className="w-56 h-56 sm:w-64 sm:h-64 rounded-2xl bg-white p-3 shadow-sm flex items-center justify-center">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`QR code to join room ${formattedPin}`}
                className="w-full h-full object-contain rounded-lg"
              />
            ) : (
              <QrCode className="w-16 h-16 text-[#6E7178] animate-pulse" />
            )}
          </div>
          <div className="mt-4 space-y-0.5">
            <div className="micro-label">Scan QR or Enter PIN</div>
            <div className="font-mono-code text-4xl sm:text-5xl font-extrabold tracking-[0.14em] text-[#111315]">
              {formattedPin}
            </div>
          </div>
        </div>

        <div className="text-[11px] font-mono-code text-[#6E7178] bg-[#F7F6F2] px-3.5 py-2 rounded-full truncate max-w-full">
          {joinUrl}
        </div>

        {/* Action Pills */}
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <button
            type="button"
            onClick={handleCopyPin}
            className="px-4 py-2.5 rounded-full bg-[#111315] hover:bg-[#27272A] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
          >
            {copiedPin ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedPin ? 'PIN Copied' : 'Copy PIN'}
          </button>

          <button
            type="button"
            onClick={handleCopyLink}
            className="px-4 py-2.5 rounded-full bg-[#F7F6F2] hover:bg-[#EFECE6] text-[#111315] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5 text-[#1F4B38]" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedLink ? 'Link Copied' : 'Copy Link'}
          </button>

          <button
            type="button"
            onClick={handleShareInvite}
            className="px-4 py-2.5 rounded-full bg-[#1F4B38] hover:bg-[#173A2B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
          >
            <Share2 className="w-3.5 h-3.5" /> Share
          </button>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2.5 rounded-full bg-[#E8F1EC] hover:bg-[#D7E8DF] text-[#1F4B38] text-xs font-semibold inline-flex items-center gap-1.5 transition"
          >
            WhatsApp
          </a>
        </div>
      </div>
    );
  }

  // COMPACT INLINE CARD FOR LOBBY
  return (
    <div className="rounded-[24px] bg-[#F7F6F2] border border-black/[0.06] p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-5 text-left">
      <button
        type="button"
        onClick={onOpenProjector}
        title="Open Big Screen QR Code"
        className="group relative w-36 h-36 sm:w-40 sm:h-40 rounded-2xl bg-white p-2.5 shadow-sm border border-black/[0.05] shrink-0 flex items-center justify-center cursor-pointer transition hover:scale-[1.02]"
      >
        {qrDataUrl ? (
          <img
            src={qrDataUrl}
            alt={`Scan to join room ${formattedPin}`}
            className="w-full h-full object-contain rounded-md"
          />
        ) : (
          <QrCode className="w-10 h-10 text-[#6E7178] animate-pulse" />
        )}
        {onOpenProjector && (
          <span className="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-[#111315]/85 text-white flex items-center justify-center opacity-90 group-hover:opacity-100 transition shadow">
            <Maximize2 className="w-3.5 h-3.5" />
          </span>
        )}
      </button>

      <div className="flex-1 min-w-0 space-y-3 text-center sm:text-left">
        <div className="flex items-center justify-center sm:justify-start gap-1.5 flex-wrap">
          <span className="px-2.5 py-0.5 rounded-full bg-white text-[11px] font-semibold text-[#111315] border border-black/[0.05]">
            🏛️ {gateName}
          </span>
          <span
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 ${
              visibility === 'open'
                ? 'bg-[#E8F1EC] text-[#1F4B38]'
                : 'bg-[#FEF3C7] text-[#92400E]'
            }`}
          >
            {visibility === 'open' ? (
              <>
                <Globe className="w-3 h-3" /> Open
              </>
            ) : (
              <>
                <Lock className="w-3 h-3" /> Private
              </>
            )}
          </span>
        </div>

        <div>
          <div className="micro-label">6-Digit Room PIN</div>
          <button
            type="button"
            onClick={handleCopyPin}
            className="font-mono-code text-3xl sm:text-4xl font-extrabold tracking-[0.14em] text-[#111315] hover:text-[#1F4B38] transition cursor-pointer"
          >
            {formattedPin}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
          {onOpenProjector && (
            <button
              type="button"
              onClick={onOpenProjector}
              className="px-3.5 py-2 rounded-full bg-[#111315] hover:bg-[#27272A] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
            >
              <Maximize2 className="w-3.5 h-3.5" /> Big Screen QR
            </button>
          )}
          <button
            type="button"
            onClick={handleCopyLink}
            className="px-3.5 py-2 rounded-full bg-white hover:bg-[#EFECE6] border border-black/[0.06] text-[#111315] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5 text-[#1F4B38]" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedLink ? 'Copied' : 'Copy Link'}
          </button>
          <button
            type="button"
            onClick={handleShareInvite}
            className="px-3.5 py-2 rounded-full bg-[#1F4B38] hover:bg-[#173A2B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
          >
            <Share2 className="w-3.5 h-3.5" /> Share
          </button>
        </div>
      </div>
    </div>
  );
};

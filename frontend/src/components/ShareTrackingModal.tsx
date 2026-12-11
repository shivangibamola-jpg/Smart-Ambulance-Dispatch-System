import React, { useState } from 'react';
import { EmergencyRequest } from '../types';
import {
  Share2,
  Copy,
  Check,
  MessageSquare,
  Phone,
  ExternalLink,
  X,
  Radio,
  Send
} from 'lucide-react';

interface ShareTrackingModalProps {
  emergency: EmergencyRequest;
  onClose: () => void;
}

export const ShareTrackingModal: React.FC<ShareTrackingModalProps> = ({ emergency, onClose }) => {
  const [copied, setCopied] = useState(false);
  const token = emergency.tracking_token;
  const trackingUrl = emergency.tracking_url || `${window.location.origin}/track/${token || ''}`;

  const messageText = `Emergency Ambulance Tracking (${emergency.emergency_code}): Live updates on your approaching ambulance: ${trackingUrl}`;

  const handleCopy = () => {
    navigator.clipboard.writeText(trackingUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const whatsappUrl = `https://wa.me/${emergency.contact_number.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(messageText)}`;
  const smsUrl = `sms:${emergency.contact_number.replace(/[^0-9]/g, '')}?body=${encodeURIComponent(messageText)}`;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 space-y-5 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center shadow-xs">
              <Share2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900">Share Live Tracking Link</h3>
              <p className="text-xs text-slate-500 font-mono">
                Caller: {emergency.patient_name || 'Emergency Caller'} ({emergency.contact_number})
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
          <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
            Public Tracking URL (No Login Required)
          </span>
          <div className="flex items-center space-x-2">
            <input
              type="text"
              readOnly
              value={trackingUrl}
              className="flex-1 text-xs font-mono bg-white border border-slate-200 rounded-lg px-2.5 py-2 text-slate-700 select-all focus:outline-none"
            />
            <button
              onClick={handleCopy}
              className={`px-3 py-2 text-xs font-bold rounded-lg flex items-center space-x-1 transition ${
                copied ? 'bg-emerald-600 text-white' : 'bg-slate-900 hover:bg-slate-800 text-white'
              }`}
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>

        {/* Instant Share Channels: WhatsApp & SMS */}
        <div className="space-y-2">
          <p className="text-xs font-bold text-slate-700">Dispatch to Patient / Caller Phone:</p>
          <div className="grid grid-cols-2 gap-2.5">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center space-x-2 p-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs transition"
            >
              <Send className="w-4 h-4" />
              <span>Send WhatsApp</span>
            </a>

            <a
              href={smsUrl}
              className="flex items-center justify-center space-x-2 p-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs transition"
            >
              <MessageSquare className="w-4 h-4" />
              <span>Send SMS Link</span>
            </a>
          </div>
        </div>

        {/* Preview Link */}
        <div className="pt-1 border-t border-slate-100 flex items-center justify-between text-xs">
          <span className="text-slate-400 text-[11px]">Preview caller tracking interface:</span>
          <a
            href={trackingUrl}
            target="_blank"
            rel="noreferrer"
            className="text-blue-600 hover:text-blue-800 font-semibold flex items-center space-x-1"
          >
            <span>Open in New Tab</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    </div>
  );
};

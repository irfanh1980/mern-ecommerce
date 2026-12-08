import { useState } from 'react';
import { MapPin, CreditCard, MessageSquare, Check, X } from 'lucide-react';

const BUYER_QUICK_REPLIES = [
  { label: 'Is this still available?', icon: MessageSquare },
  { label: 'Can you do a lower price?', icon: CreditCard },
  { label: 'When can I pick it up?', icon: MapPin },
  { label: 'Is the price negotiable?', icon: CreditCard },
];

const SELLER_QUICK_REPLIES = [
  { label: 'Yes, still available', icon: Check },
  { label: 'Price is firm', icon: X },
  { label: 'Available for pickup at...', icon: MapPin },
  { label: 'I can meet halfway', icon: MapPin },
];

export default function QuickActions({
  isBuyer,
  onSendQuickReply,
  onInsertAddress,
  onInsertSwish,
  savedAddress,
  savedSwish,
  disabled,
}) {
  const replies = isBuyer ? BUYER_QUICK_REPLIES : SELLER_QUICK_REPLIES;

  if (disabled) return null;

  return (
    <div className="bg-white border-t border-gray-100 p-3 space-y-3">
      {/* Quick Reply Chips */}
      <div className="flex gap-2 overflow-x-auto whitespace-nowrap pb-1">
        {replies.map((reply, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => onSendQuickReply(reply.label)}
            disabled={disabled}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 disabled:opacity-50 transition-colors"
          >
            <reply.icon size={14} />
            {reply.label}
          </button>
        ))}
      </div>

      {/* Saved Info Chips */}
      {(savedAddress || savedSwish) && (
        <div className="flex flex-wrap gap-2 pt-2 border-t border-gray-100">
          {savedAddress && (
            <button
              type="button"
              onClick={onInsertAddress}
              disabled={disabled}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 disabled:opacity-50 transition-colors"
            >
              <MapPin size={14} />
              Insert my address
            </button>
          )}
          {savedSwish && (
            <button
              type="button"
              onClick={onInsertSwish}
              disabled={disabled}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-green-700 bg-green-50 hover:bg-green-100 disabled:opacity-50 transition-colors"
            >
              <CreditCard size={14} />
              Insert my Swish
            </button>
          )}
        </div>
      )}
    </div>
  );
}
import { useState, useRef, useEffect } from 'react';

export default function MessageInput({ onSend, disabled }) {
  const [content, setContent] = useState('');
  const [isMobile, setIsMobile] = useState(false);
  const textareaRef = useRef(null);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`;
    }
  }, [content]);

  const handleSubmit = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!content.trim()) return;
      onSend(content.trim());
      setContent('');
    }
  };

  return (
    <form onSubmit={(e) => e.preventDefault()} className="flex items-end gap-2 bg-white p-4 border-t border-gray-200">
      <div className="flex-1 relative">
        <textarea
          ref={textareaRef}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          onKeyDown={handleSubmit}
          placeholder={isMobile ? 'Write a message...' : 'Write a message... (Enter to send, Shift+Enter for new line)'}
          disabled={disabled}
          rows={1}
          className="w-full rounded-2xl border border-gray-300 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none bg-gray-50 disabled:bg-gray-100 disabled:cursor-not-allowed"
          style={{ minHeight: '44px', maxHeight: '120px' }}
        />
        {content.trim() && (
          <div className="absolute bottom-2 right-2 text-xs text-gray-400 pointer-events-none">
            Enter to send • Shift+Enter for new line
          </div>
        )}
      </div>
      <button
        type="button"
        onClick={() => {
          if (!content.trim()) return;
          onSend(content.trim());
          setContent('');
        }}
        disabled={!content.trim() || disabled}
        className="rounded-xl bg-blue-600 px-6 py-3 text-sm font-medium text-white disabled:opacity-50 disabled:cursor-not-allowed hover:bg-blue-700 transition-colors flex-shrink-0"
      >
        Send
      </button>
    </form>
  );
}
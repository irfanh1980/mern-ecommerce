export default function MessageBubble({
  message,
  currentUserId,
  showTimestamp = true,
  isGroupStart = true,
  isGroupEnd = true,
  showDateDivider = false,
  dateLabel = '',
}) {
  const isSentByMe = message.sender._id === currentUserId || message.sender === currentUserId;

  const formatTime = (date) =>
    new Date(date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const formatDate = (date) => {
    const d = new Date(date);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (d.toDateString() === today.toDateString()) return 'Today';
    if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const timeStr = formatTime(message.createdAt);
  const dateStr = formatDate(message.createdAt);

  return (
    <>
      {showDateDivider && isGroupStart && (
        <div className="flex justify-center mb-4">
          <span className="px-3 py-0.5 rounded-full text-xs text-gray-500 bg-gray-100">
            {dateLabel || dateStr}
          </span>
        </div>
      )}
      <div
        className={`flex ${isSentByMe ? 'justify-end' : 'justify-start'} ${
          isGroupEnd ? 'mb-3' : 'mb-1'
        }`}
      >
        <div
          className={`max-w-[80%] px-4 py-3 rounded-2xl ${
            isSentByMe
              ? 'bg-blue-600 text-white rounded-tr-none'
              : 'bg-gray-100 text-gray-900 rounded-tl-none'
          } ${!isGroupEnd ? 'rounded-br-none' : ''} ${!isGroupStart ? 'rounded-tr-none' : ''}`}
        >
          <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</p>
          {isGroupEnd && (
            <span
              className={`flex items-center gap-1 text-xs mt-1.5 ${
                isSentByMe ? 'text-blue-200' : 'text-gray-500'
              }`}
            >
              {timeStr}
              {isSentByMe && message.read && (
                <>
                  <span aria-label="Delivered">✓</span>
                  <span aria-label="Read">✓</span>
                </>
              )}
              {isSentByMe && !message.read && <span aria-label="Sent">✓</span>}
            </span>
          )}
        </div>
      </div>
    </>
  );
}
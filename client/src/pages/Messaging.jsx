import { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import { io } from 'socket.io-client';
import ConversationListItem from '../components/messaging/ConversationListItem.jsx';
import MessageBubble from '../components/messaging/MessageBubble.jsx';
import MessageInput from '../components/messaging/MessageInput.jsx';
import QuickActions from '../components/messaging/QuickActions.jsx';
import { ArrowLeft, Menu, X, MoreVertical, Trash2, ChevronRight, Tag, MapPin, CreditCard, Check, X as XIcon } from 'lucide-react';

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000';

// Helper to clean display name
const cleanDisplayName = (name) => {
  if (!name) return 'Unknown';
  return name.replace(/\s*\(THE ADMIN\)$/i, '').trim();
};

// Helper to get initials
const getInitials = (name) => {
  if (!name) return '?';
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0].toUpperCase())
    .join('');
};

export default function Messaging() {
  const { user, api } = useAuth();
  const navigate = useNavigate();
  const [conversations, setConversations] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);
  const [sending, setSending] = useState(false);
  const [newConversationLoading, setNewConversationLoading] = useState(false);
  const messagesEndRef = useRef(null);
  const socketRef = useRef(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const [showConversationList, setShowConversationList] = useState(true);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [showOfferModal, setShowOfferModal] = useState(false);
  const [offerAmount, setOfferAmount] = useState('');
  const [savedAddress, setSavedAddress] = useState('');
  const [savedSwish, setSavedSwish] = useState('');
  const [isBuyer, setIsBuyer] = useState(true);
  const [showSafetyBanner, setShowSafetyBanner] = useState(true);
  const [mounted, setMounted] = useState(false);

  // Track window width for responsive behavior
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    setMounted(true);
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Keep a ref for activeConversation so the socket listener always knows the current value
  const activeConversationRef = useRef(activeConversation);
  useEffect(() => {
    activeConversationRef.current = activeConversation;
  }, [activeConversation]);

  // Initialize socket connection ONCE on mount to prevent duplicate event listeners
  useEffect(() => {
    fetchConversations();
    fetchUnreadCount();

    const token = localStorage.getItem('token');
    if (token) {
      socketRef.current = io(API, {
        auth: { token },
      });

      socketRef.current.on('newMessage', (message) => {
        if (activeConversationRef.current && message.conversation === activeConversationRef.current._id) {
          setMessages((prev) => {
            const exists = prev.some((msg) => msg._id === message._id);
            if (exists) return prev;
            return [...prev, message];
          });
          api.post(`/api/conversations/${activeConversationRef.current._id}/messages/read`);
        } else {
          fetchConversations();
          fetchUnreadCount();
        }
      });

      socketRef.current.on('unreadCountUpdate', () => {
        fetchConversations();
        fetchUnreadCount();
      });

      socketRef.current.on('messagesRead', () => {
        fetchConversations();
      });
    }

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    };
  }, []);

  // Auto-select conversation from URL thread param
  useEffect(() => {
    const threadId = searchParams.get('thread');
    if (threadId && conversations.length > 0 && !activeConversation) {
      const found = conversations.find((c) => c._id === threadId);
      if (found) setActiveConversation(found);
    }
  }, [conversations, searchParams, activeConversation]);
  useEffect(() => {
    if (activeConversation) {
      fetchMessages(activeConversation._id);
      socketRef.current?.emit('joinConversation', activeConversation._id);
      // On mobile, hide conversation list when a conversation is selected
      if (isMobile) setShowConversationList(false);
    }
    return () => {
      if (activeConversation && socketRef.current) {
        socketRef.current.emit('leaveConversation', activeConversation._id);
      }
    };
  }, [activeConversation, isMobile]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

const fetchConversations = async () => {
    try {
      const { data } = await api.get('/api/conversations');
      setConversations(data.data);
    } catch (err) {
      console.error('Failed to fetch conversations', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchUnreadCount = async () => {
    try {
      const { data } = await api.get('/api/conversations/unread-count');
      setUnreadCount(data.unreadCount);
    } catch (err) {
      console.error('Failed to fetch unread count', err);
    }
  };

  const fetchMessages = async (conversationId) => {
    setLoading(true);
    try {
      const { data } = await api.get(`/api/conversations/${conversationId}/messages`);
      setMessages(data.data);
    } catch (err) {
      console.error('Failed to fetch messages', err);
    } finally {
      setLoading(false);
    }
  };

   const handleSelectConversation = async (conversation) => {
    setActiveConversation(conversation);
    setMessages([]);
    setLoading(true);
    setSearchParams({ thread: conversation._id });
  };
   
  const handleSendMessage = async (content) => {
    if (!activeConversation) return;
    setSending(true);
    try {
      const { data } = await api.post(`/api/conversations/${activeConversation._id}/messages`, { content });
      setMessages((prev) => {
        const exists = prev.some((msg) => msg._id === data.data._id);
        if (exists) return prev;
        return [...prev, data.data];
      });
    } catch (err) {
      console.error('Failed to send message', err);
    } finally {
      setSending(false);
    }
  };

  const handleStartConversation = async (listingId, recipientId) => {
    setNewConversationLoading(true);
    try {
      const { data } = await api.post('/api/conversations', { listingId, recipientId });
      setActiveConversation(data.data);
      setMessages([]);
      setLoading(false);
      setNewConversationLoading(false);
      fetchConversations();
    } catch (err) {
      setNewConversationLoading(false);
      console.error('Failed to start conversation', err);
    }
  };

  // Fetch saved address and Swish from user profile
  useEffect(() => {
    if (user) {
      try {
        const profile = JSON.parse(localStorage.getItem('userProfile') || '{}');
        if (profile.address?.street) {
          const parts = [
            profile.address.street,
            profile.address.city,
            profile.address.zipCode,
            profile.address.country,
          ].filter(Boolean);
          setSavedAddress(parts.join(', '));
        }
        if (profile.swishNumber) {
          setSavedSwish(profile.swishNumber);
        }
      } catch (e) {
        // ignore
      }
    }
  }, [user]);

  // Determine if current user is buyer in this conversation
  useEffect(() => {
    if (activeConversation?.listing) {
     const sellerId = activeConversation.listing.seller?._id || activeConversation.listing.seller;
     const isListingOwner = String(sellerId) === String(user?._id);
     setIsBuyer(!isListingOwner);
    }
  }, [activeConversation, user]);

  const handleSendQuickReply = (text) => {
    handleSendMessage(text);
  };

  const handleInsertAddress = () => {
    if (savedAddress) {
      handleSendMessage(`Pickup address: ${savedAddress}`);
    }
  };

  const handleInsertSwish = () => {
    if (savedSwish) {
      handleSendMessage(`My Swish: ${savedSwish}`);
    }
  };

  const handleMakeOffer = async () => {
    if (!offerAmount || !activeConversation) return;
    try {
      await api.post(`/api/conversations/${activeConversation._id}/offer`, { amount: Number(offerAmount) });
      setMessages((prev) => [...prev, {
        _id: `temp-${Date.now()}`,
        content: `💰 Offer: ${offerAmount} ${activeConversation.listing?.currency || 'SEK'}`,
        sender: { _id: user._id, name: 'You' },
        createdAt: new Date().toISOString(),
        read: false,
      }]);
      setShowOfferModal(false);
      setOfferAmount('');
    } catch (err) {
      console.error('Failed to make offer', err);
    }
  };

  const handleMarkReserved = async () => {
    if (!activeConversation?.listing) return;
    try {
      await api.put(`/api/products/${activeConversation.listing._id}`, { status: 'Reserved' });
      setActiveConversation((prev) => prev ? { ...prev, listing: { ...prev.listing, status: 'Reserved' } } : null);
      setShowMenu(false);
    } catch (err) {
      console.error('Failed to mark reserved', err);
    }
  };

  const handleMarkSold = async () => {
    if (!activeConversation?.listing) return;
    try {
      await api.put(`/api/products/${activeConversation.listing._id}`, { status: 'Sold' });
      setActiveConversation((prev) => prev ? { ...prev, listing: { ...prev.listing, status: 'Sold' } } : null);
      setShowMenu(false);
    } catch (err) {
      console.error('Failed to mark sold', err);
    }
  };

  const handleBackToList = () => {
    setActiveConversation(null);
    setShowConversationList(true);
    setShowMenu(false);
    setShowOfferModal(false);
  };

  if (!user || !mounted) return null;

  // Navbar height is ~64px (py-3 = 12+12 + content), safety banner ~48px when visible
  const navbarHeight = 64;
  const safetyBannerHeight = activeConversation && messages.length === 0 && showSafetyBanner ? 48 : 0;
  const headerOffset = navbarHeight + safetyBannerHeight;

  return (
    <div className="h-screen flex flex-col bg-white">
      {/* Main Navbar - Fixed at top */}
       <header className={`border-b border-gray-200 bg-white px-6 py-4 pt-6 sm:pt-4 shadow-sm sticky top-[64px] z-40 ${activeConversation ? 'hidden md:block' : ''}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {/* Mobile: hamburger to open conversation list when not in a conversation */}
            {isMobile && !activeConversation && (
              <button
                type="button"
                onClick={() => setShowConversationList(true)}
                className="p-2 rounded-lg hover:bg-gray-100 text-gray-600 lg:hidden"
                aria-label="Open conversations"
              >
                <Menu size={24} />
              </button>
            )}
            {/* Mobile: back button when in a conversation */}
            {/* Removed duplicate; handled in chat header */}
            <div className="mt-1">
              <h1 className="text-lg font-semibold text-gray-900">Messages</h1>
              <p className="text-sm text-gray-500">
                {activeConversation ? '' : 'Select a conversation to start messaging'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
          </div>
        </div>
      </header>

      {/* Safety Banner - Shows on new/empty conversations */}
      {activeConversation && messages.length === 0 && showSafetyBanner && (
        <div className="bg-yellow-50 border-b border-yellow-100 px-4 py-2 sticky top-[64px] z-30">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-sm text-yellow-800">
              <svg className="flex-shrink-0 h-5 w-5" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
              Keep communication in E-Market and inspect items before paying.
            </div>
            <button
              type="button"
              onClick={() => setShowSafetyBanner(false)}
              className="text-yellow-600 hover:text-yellow-800 text-sm font-medium"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Main content area - flex-1 fills remaining viewport */}
       <div className="flex-1 overflow-hidden flex relative" style={{ height: 'calc(100dvh - 64px)' }}>
        {/* ===== SIDEBAR / CONVERSATION LIST ===== */}
        {/* Mobile: slide-over drawer | Desktop: fixed sidebar */}
        <aside
          className={`flex flex-col transition-transform duration-300 ease-in-out z-20 ${
            isMobile
              ? showConversationList
                ? 'fixed inset-y-0 left-0 w-80 bg-white shadow-xl translate-x-0'
                : 'fixed inset-y-0 left-0 w-80 bg-white shadow-xl -translate-x-full'
              : 'w-80 border-r border-gray-200 bg-white flex-col'
          }`}
          style={{ top: `${navbarHeight + safetyBannerHeight}px`, height: `calc(100vh - ${navbarHeight + safetyBannerHeight}px)` }}
        >
          <div className="px-4 py-3 border-b border-gray-100 flex-shrink-0 md:mt-6">
          </div>
          {loading ? (
            <div className="p-4 flex-shrink-0">
              <div className="h-4 w-24 animate-pulse rounded bg-gray-200 mb-2" />
              <div className="h-4 w-48 animate-pulse rounded bg-gray-200" />
            </div>
          ) : conversations.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-6">
              <p className="text-sm text-gray-500">No conversations yet.</p>
            </div>
          ) : (
            <ul className="divide-y divide-gray-100 overflow-y-auto flex-1 min-h-0 mt-20">
              {conversations.map((c) => (
                <ConversationListItem
                  key={c._id}
                  conversation={c}
                  currentUserId={user._id}
                  onSelect={handleSelectConversation}
                  active={activeConversation?._id === c._id}
                />
              ))}
            </ul>
          )}
        </aside>

        {/* Mobile backdrop */}
        {isMobile && showConversationList && (
          <div
            className="fixed inset-0 z-10 bg-black/50 lg:hidden"
            onClick={() => setShowConversationList(false)}
            aria-hidden="true"
            style={{ top: `${navbarHeight + safetyBannerHeight}px`, height: `calc(100vh - ${navbarHeight + safetyBannerHeight}px)` }}
          />
        )}

        {/* ===== CHAT VIEW ===== */}
         <div className="flex-1 flex flex-col bg-white min-w-0" style={{ height: 'calc(100dvh - 64px)' }}>
          {/* Empty state - no conversation selected */}
          {!activeConversation ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-6">
              <div className="h-16 w-16 rounded-full bg-gray-200 flex items-center justify-center text-xl mb-3">
                💬
              </div>
              <h3 className="text-lg font-semibold text-gray-900">Select a conversation</h3>
              <p className="text-sm text-gray-500 mt-1">
                Choose a conversation from the list to start messaging.
              </p>
            </div>
          ) : (
            <div className="flex-1 flex flex-col min-h-0">
              {/* Chat Header - Sticky at top of chat area */}
               <header className="border-b border-gray-200 bg-white px-3 py-2 sticky top-[64px] z-30 flex-shrink-0">
                 <div className="flex items-center justify-between gap-2 mt-6">
                  {/* Back button - mobile AND desktop */}
                  <button
                    type="button"
                    onClick={handleBackToList}
                     className="p-2 rounded-lg hover:bg-gray-100 text-gray-600 transition-colors mt-1 md:hidden"
                    aria-label="Back to conversations"
                  >
                    <ArrowLeft size={isMobile ? 24 : 20} />
                  </button>
                  
                  {/* User avatar/initials */}
                   <div className="flex-shrink-0 ml-1 hidden md:block">
                    {(() => {
                      const otherParticipant = activeConversation.participants?.find(p => p._id !== user._id);
                      const avatar = otherParticipant?.avatar;
                      const name = cleanDisplayName(otherParticipant?.name);
                      return avatar ? (
                        <img src={avatar} alt={name} className="h-10 w-10 rounded-full object-cover ring-2 ring-white" />
                      ) : (
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 text-blue-700 font-medium ring-2 ring-white">
                          {getInitials(name)}
                        </div>
                      );
                    })()}
                  </div>
                  
                  {/* User name + listing card */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1.5">
                      <p className="font-semibold text-gray-900 truncate">
                        {cleanDisplayName(activeConversation.participants?.find(p => p._id !== user._id)?.name) || 'Conversation'}
                      </p>
                      {/* Verified/Seller badge */}
                      {(() => {
                        const otherParticipant = activeConversation.participants?.find(p => p._id !== user._id);
                        if (otherParticipant?.isVerified) {
                          return (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700">
                              <span aria-hidden="true">✓</span> Verified
                            </span>
                          );
                        }
                        if (otherParticipant?.role === 'Seller' || otherParticipant?.role === 'Both') {
                          return (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
                              Seller
                            </span>
                          );
                        }
                        return null;
                      })()}
                    </div>
                    
                    {/* Clickable Listing Card */}
                    {activeConversation.listing && (
                      <Link
                        to={`/products/${activeConversation.listing._id}`}
                        className="block group"
                      >
                         <div className="flex flex-row sm:flex-row sm:items-center gap-3 p-2.5 rounded-xl bg-gray-50 border border-gray-100 hover:bg-gray-100 hover:border-gray-200 transition-colors">
                          {/* Thumbnail */}
                          <div className="flex-shrink-0 h-14 w-14 rounded-lg overflow-hidden bg-gray-100">
                            {activeConversation.listing.images?.[0]?.url ? (
                              <img
                                src={activeConversation.listing.images[0].url}
                                alt={activeConversation.listing.title}
                                className="h-full w-full object-cover"
                              />
                            ) : activeConversation.listing.images?.[0] ? (
                              <img
                                src={activeConversation.listing.images[0]}
                                alt={activeConversation.listing.title}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center bg-gray-100 text-gray-400 text-xs">
                                No image
                              </div>
                            )}
                          </div>
                          
                          {/* Listing info */}
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-gray-900 truncate group-hover:text-blue-600 transition-colors">
                              {activeConversation.listing.title}
                            </p>
                            <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 mt-1">
                               <span className="text-sm font-semibold text-blue-600 whitespace-nowrap">
                                 {Number(activeConversation.listing.price).toLocaleString()} {activeConversation.listing.currency === 'SEK' ? 'kr' : activeConversation.listing.currency.toUpperCase()}
                               </span>
                              {/* Status pill */}
                              {(() => {
                                const status = activeConversation.listing.status || (activeConversation.listing.isActive ? 'Available' : 'Sold');
                                const statusConfig = {
                                  Available: { bg: 'bg-green-100', text: 'text-green-700', label: 'Available' },
                                  Reserved: { bg: 'bg-yellow-100', text: 'text-yellow-700', label: 'Reserved' },
                                  Sold: { bg: 'bg-gray-100', text: 'text-gray-600', label: 'Sold' },
                                  Pending: { bg: 'bg-blue-100', text: 'text-blue-700', label: 'Pending' },
                                };
                                const config = statusConfig[status] || statusConfig.Available;
                                return (
                                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${config.bg} ${config.text}`}>
                                    {config.label}
                                  </span>
                                );
                              })()}
                            </div>
                          </div>
                          
                          {/* Chevron indicator */}
                          <ChevronRight className="flex-shrink-0 h-5 w-5 text-gray-400 group-hover:text-gray-600 transition-colors" />
                        </div>
                      </Link>
                    )}
                    
                    {/* Desktop breadcrumb */}
                    {!isMobile && !activeConversation.listing && (
                      <span className="text-xs text-gray-400 hidden lg:inline-flex items-center gap-1">
                        <span>Messages</span>
                        <span>/</span>
                        <span className="text-gray-900 font-medium truncate max-w-[200px]">
                          {cleanDisplayName(activeConversation.participants?.find(p => p._id !== user._id)?.name) || 'Conversation'}
                        </span>
                      </span>
                    )}
                  </div>
                  
                  {/* Menu with Clear, Offer, Reserve options */}
                  <div className="relative flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => setShowMenu(!showMenu)}
                      className="p-2 rounded-lg hover:bg-gray-100 text-gray-500 transition-colors"
                      aria-label="More options"
                    >
                      <MoreVertical size={20} />
                    </button>
                    {showMenu && (
                      <>
                        <div className="fixed inset-0 z-20" onClick={() => setShowMenu(false)} />
                        <div className="absolute right-0 top-full mt-1 z-30 w-48 rounded-lg border border-gray-200 bg-white shadow-lg py-1">
                          {activeConversation.listing && !isBuyer && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setShowMenu(false);
                                  setShowOfferModal(true);
                                }}
                                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-blue-600 hover:bg-blue-50"
                              >
                                <Tag size={16} />
                                Make offer
                              </button>
                              <button
                                type="button"
                                onClick={handleMarkReserved}
                                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-yellow-600 hover:bg-yellow-50"
                              >
                                <Check size={16} />
                                Mark as Reserved
                              </button>
                              <button
                                type="button"
                                onClick={handleMarkSold}
                                className="w-full flex items-center gap-2 px-3 py-2 text-sm text-green-600 hover:bg-green-50"
                              >
                                <Check size={16} />
                                Mark as Sold
                              </button>
                              <div className="border-t border-gray-100 my-1" />
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setShowMenu(false);
                              setShowClearConfirm(true);
                            }}
                            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                          >
                            <Trash2 size={16} />
                            Clear conversation
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </header>

              {/* Messages Area - Only this scrolls */}
              <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4 min-h-0" style={{ minHeight: 0 }}>
                {loading ? (
                  <div className="flex flex-col items-center justify-center h-full">
                    <div className="h-4 w-24 animate-pulse rounded bg-gray-200 mb-2" />
                    <div className="h-4 w-48 animate-pulse rounded bg-gray-200" />
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-center py-12">
                    <div className="h-12 w-12 rounded-full bg-gray-100 flex items-center justify-center text-2xl mb-3">
                      💬
                    </div>
                    <p className="text-sm text-gray-500">No messages yet. Start the conversation!</p>
                  </div>
                ) : (
                  <>
                    {(() => {
                      const grouped = [];
                      let currentGroup = [];
                      let lastDate = '';

                      messages.forEach((msg, idx) => {
                        const msgDate = new Date(msg.createdAt).toDateString();
                        const isSameSender = currentGroup.length > 0 &&
                          ((msg.sender._id === currentGroup[currentGroup.length - 1].sender._id) ||
                            (msg.sender === currentGroup[currentGroup.length - 1].sender));
                        const isSameMinute = currentGroup.length > 0 &&
                          new Date(msg.createdAt).getTime() - new Date(currentGroup[currentGroup.length - 1].createdAt).getTime() < 60000;

                        const showDateDivider = msgDate !== lastDate;
                        if (showDateDivider) lastDate = msgDate;

                        if (isSameSender && isSameMinute) {
                          currentGroup.push(msg);
                        } else {
                          if (currentGroup.length > 0) {
                            grouped.push({ messages: [...currentGroup], showDateDivider: grouped.length === 0 || showDateDivider, dateLabel: showDateDivider ? (() => {
                              const d = new Date(currentGroup[0].createdAt);
                              const today = new Date();
                              const yesterday = new Date(today);
                              yesterday.setDate(yesterday.getDate() - 1);
                              if (d.toDateString() === today.toDateString()) return 'Today';
                              if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
                              return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
                            })() : '' });
                          }
                          currentGroup = [msg];
                        }
                      });
                      if (currentGroup.length > 0) {
                        grouped.push({ messages: [...currentGroup], showDateDivider: grouped.length === 0 || lastDate !== new Date(currentGroup[0].createdAt).toDateString(), dateLabel: (() => {
                          const d = new Date(currentGroup[0].createdAt);
                          const today = new Date();
                          const yesterday = new Date(today);
                          yesterday.setDate(yesterday.getDate() - 1);
                          if (d.toDateString() === today.toDateString()) return 'Today';
                          if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
                          return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
                        })() });
                      }

                      return grouped.flatMap((group, gIdx) =>
                        group.messages.map((msg, mIdx) => (
                          <MessageBubble
                            key={msg._id}
                            message={msg}
                            currentUserId={user._id}
                            showTimestamp={mIdx === group.messages.length - 1}
                            isGroupStart={mIdx === 0}
                            isGroupEnd={mIdx === group.messages.length - 1}
                            showDateDivider={group.showDateDivider && mIdx === 0}
                            dateLabel={group.dateLabel}
                          />
                        ))
                      );
                    })()}
                    <div ref={messagesEndRef} />
                  </>
                )}
              </div>

              {/* Message Input - Fixed at bottom */}
              <div className="border-t border-gray-200 bg-white sticky bottom-0 z-20 flex-shrink-0">
                {isBuyer && (
                  <QuickActions
                    isBuyer={isBuyer}
                    onSendQuickReply={handleSendQuickReply}
                    onInsertAddress={handleInsertAddress}
                    onInsertSwish={handleInsertSwish}
                    savedAddress={savedAddress}
                    savedSwish={savedSwish}
                    disabled={sending}
                  />
                )}
                <MessageInput
                  onSend={handleSendMessage}
                  disabled={sending}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Make Offer Modal */}
      {showOfferModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 text-blue-600">
                <Tag size={20} />
              </div>
              <h3 className="text-lg font-semibold text-gray-900">Make an offer</h3>
            </div>
            <p className="text-sm text-gray-600 mb-6">
              Send an offer for <span className="font-medium">{activeConversation.listing?.title}</span> (listed at {activeConversation.listing?.price} {activeConversation.listing?.currency === 'SEK' ? 'kr' : activeConversation.listing?.currency.toLowerCase()}).
            </p>
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">Your offer (SEK)</label>
              <input
                type="number"
                value={offerAmount}
                onChange={(e) => setOfferAmount(e.target.value)}
                min="1"
                max={activeConversation.listing?.price || 999999}
                placeholder="e.g., 200"
                className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                autoFocus
              />
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowOfferModal(false)}
                className="flex-1 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleMakeOffer}
                disabled={!offerAmount}
                className="flex-1 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50 hover:bg-blue-700 transition-colors"
              >
                Send offer
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* Clear conversation confirmation modal */}
      {showClearConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-red-100 text-red-600">
                <Trash2 size={20} />
              </div>
              <h3 className="text-lg font-semibold text-gray-900">Clear conversation?</h3>
            </div>
            <p className="text-sm text-gray-600 mb-6">
              This will permanently delete all messages in this conversation. This action cannot be undone.
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowClearConfirm(false)}
                className="flex-1 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!activeConversation) return;
                  await api.delete(`/api/conversations/${activeConversation._id}/messages`);
                  setMessages([]);
                  setConversations((prev) => prev.filter((c) => c._id !== activeConversation._id));
                  setActiveConversation(null);
                  setShowConversationList(true);
                  setShowClearConfirm(false);
                  setShowMenu(false);
                }}
                className="flex-1 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-red-700 transition-colors"
              >
                Clear conversation
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
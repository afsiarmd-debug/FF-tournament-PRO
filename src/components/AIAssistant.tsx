import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageSquare, Send, X, Bot, User, Sparkles, Loader2, Mic } from 'lucide-react';
import { 
  collection, 
  query, 
  where, 
  getDocs, 
  updateDoc, 
  doc, 
  increment 
} from 'firebase/firestore';
import { db } from '../firebase';
import { GoogleGenAI, Type } from '@google/genai';
import { UserProfile, AppSettings, DepositRequest, WithdrawalRequest } from '../types';
import { cn } from '../lib/utils';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

interface AIAssistantProps {
  profile: UserProfile | null;
  settings: AppSettings | null;
  formatCurrency: (amount: number) => string;
}

const AIAssistant = ({ profile, settings, formatCurrency }: AIAssistantProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: `Welcome to Admin AI Assistant, ${profile?.displayName || 'Admin'}! 🛡️ 

I am your automated assistant for:
✅ SMS Verification
✅ Auto Deposit Approval
✅ Auto Withdrawal Processing

Paste any Bkash/Nagad/Rocket SMS here, and I'll automatically find and process the matching request for you.`,
      timestamp: new Date()
    }
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleVoiceInput = () => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      const recognition = new SpeechRecognition();
      recognition.lang = 'bn-BD'; // Default to Bengali
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => setIsListening(false);
      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setInput(prev => prev + (prev ? ' ' : '') + transcript);
      };
      
      recognition.onerror = (event: any) => {
        console.error("Speech recognition error", event.error);
        setIsListening(false);
      };

      recognition.start();
    } else {
      alert("Voice input is not supported in this browser.");
    }
  };

  // Only show for admins
  if (!profile || profile.role !== 'admin') return null;

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;
    if (!settings?.geminiApiKey) {
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: "I'm sorry, but AI features are not configured yet. Please set the Gemini API key in Admin Settings.",
        timestamp: new Date()
      }]);
      return;
    }

    const userMessage: Message = {
      role: 'user',
      content: input,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    const currentInput = input;
    setInput('');
    setIsLoading(true);

    try {
      const ai = new GoogleGenAI({ apiKey: settings.geminiApiKey });
      
      const tools = [
        {
          functionDeclarations: [
            {
              name: "getPendingDeposits",
              description: "Get a list of all pending deposit requests.",
              parameters: { type: Type.OBJECT, properties: {} }
            },
            {
              name: "approveDeposit",
              description: "Approve a deposit request by its ID.",
              parameters: {
                type: Type.OBJECT,
                properties: {
                  depositId: { type: Type.STRING, description: "The ID of the deposit request to approve." }
                },
                required: ["depositId"]
              }
            },
            {
              name: "rejectDeposit",
              description: "Reject a deposit request by its ID.",
              parameters: {
                type: Type.OBJECT,
                properties: {
                  depositId: { type: Type.STRING, description: "The ID of the deposit request to reject." }
                },
                required: ["depositId"]
              }
            },
            {
              name: "getPendingWithdrawals",
              description: "Get a list of all pending withdrawal requests.",
              parameters: { type: Type.OBJECT, properties: {} }
            },
            {
              name: "approveWithdrawal",
              description: "Approve a withdrawal request by its ID.",
              parameters: {
                type: Type.OBJECT,
                properties: {
                  withdrawalId: { type: Type.STRING, description: "The ID of the withdrawal request to approve." }
                },
                required: ["withdrawalId"]
              }
            },
            {
              name: "rejectWithdrawal",
              description: "Reject a withdrawal request by its ID.",
              parameters: {
                type: Type.OBJECT,
                properties: {
                  withdrawalId: { type: Type.STRING, description: "The ID of the withdrawal request to reject." }
                },
                required: ["withdrawalId"]
              }
            }
          ]
        }
      ];

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: currentInput,
        config: {
          tools,
          systemInstruction: `
            You are an expert Admin Assistant for "Tournament Pro".
            Your primary job is to automate SMS verification and process financial requests.
            
            You can understand and reply in both English and Bengali (Bangla).
            
            When a user (Admin) pastes an SMS:
            1. Parse the SMS for: Amount, Transaction ID (TrxID), Method (Bkash/Nagad/Rocket), and Number.
            2. Call 'getPendingDeposits' or 'getPendingWithdrawals' to find a matching request.
            3. If a match is found (TrxID matches OR Amount + Number matches), call 'approveDeposit' or 'approveWithdrawal'.
            4. Inform the admin about the action taken in the language they used (English or Bengali).
            
            Current Time: ${new Date().toLocaleString()}
            Admin Profile: ${JSON.stringify(profile)}
          `
        }
      });

      let assistantResponse = response.text || "";
      const functionCalls = response.functionCalls;

      if (functionCalls) {
        for (const call of functionCalls) {
          if (call.name === 'getPendingDeposits') {
            const q = query(collection(db, 'depositRequests'), where('status', '==', 'pending'));
            const snapshot = await getDocs(q);
            const deposits = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
            
            const secondResponse = await ai.models.generateContent({
              model: "gemini-3-flash-preview",
              contents: [
                { text: currentInput },
                { 
                  functionResponse: {
                    name: 'getPendingDeposits',
                    response: { deposits }
                  }
                }
              ],
              config: { tools, systemInstruction: "Process the pending deposits data provided." }
            });
            
            if (secondResponse.functionCalls) {
              // Handle nested calls if any (like approveDeposit after finding match)
              for (const nestedCall of secondResponse.functionCalls) {
                if (nestedCall.name === 'approveDeposit') {
                  const { depositId } = nestedCall.args as { depositId: string };
                  const dDoc = await getDocs(query(collection(db, 'depositRequests'), where('__name__', '==', depositId)));
                  if (!dDoc.empty) {
                    const deposit = { id: dDoc.docs[0].id, ...dDoc.docs[0].data() } as DepositRequest;
                    await updateDoc(doc(db, 'depositRequests', deposit.id), { status: 'approved' });
                    await updateDoc(doc(db, 'users', deposit.userId), {
                      balance: increment(deposit.amount),
                      totalDeposited: increment(deposit.amount)
                    });
                    assistantResponse += `\n✅ Automatically approved deposit of ${formatCurrency(deposit.amount)} for ${deposit.userDisplayName}.`;
                  }
                }
              }
            } else {
              assistantResponse = secondResponse.text || assistantResponse;
            }
          }

          if (call.name === 'approveDeposit') {
            const { depositId } = call.args as { depositId: string };
            const dDoc = await getDocs(query(collection(db, 'depositRequests'), where('__name__', '==', depositId)));
            if (!dDoc.empty) {
              const deposit = { id: dDoc.docs[0].id, ...dDoc.docs[0].data() } as DepositRequest;
              await updateDoc(doc(db, 'depositRequests', deposit.id), { status: 'approved' });
              await updateDoc(doc(db, 'users', deposit.userId), {
                balance: increment(deposit.amount),
                totalDeposited: increment(deposit.amount)
              });
              assistantResponse = `✅ Approved deposit of ${formatCurrency(deposit.amount)} for ${deposit.userDisplayName}.`;
            }
          }

          if (call.name === 'rejectDeposit') {
            const { depositId } = call.args as { depositId: string };
            await updateDoc(doc(db, 'depositRequests', depositId), { status: 'rejected' });
            assistantResponse = `❌ Rejected deposit request ${depositId}.`;
          }

          if (call.name === 'getPendingWithdrawals') {
            const q = query(collection(db, 'withdrawalRequests'), where('status', '==', 'pending'));
            const snapshot = await getDocs(q);
            const withdrawals = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
            
            const secondResponse = await ai.models.generateContent({
              model: "gemini-3-flash-preview",
              contents: [
                { text: currentInput },
                { 
                  functionResponse: {
                    name: 'getPendingWithdrawals',
                    response: { withdrawals }
                  }
                }
              ],
              config: { tools, systemInstruction: "Process the pending withdrawals data provided." }
            });
            
            if (secondResponse.functionCalls) {
              for (const nestedCall of secondResponse.functionCalls) {
                if (nestedCall.name === 'approveWithdrawal') {
                  const { withdrawalId } = nestedCall.args as { withdrawalId: string };
                  const wDoc = await getDocs(query(collection(db, 'withdrawalRequests'), where('__name__', '==', withdrawalId)));
                  if (!wDoc.empty) {
                    const withdrawal = { id: wDoc.docs[0].id, ...wDoc.docs[0].data() } as WithdrawalRequest;
                    await updateDoc(doc(db, 'withdrawalRequests', withdrawal.id), { status: 'approved' });
                    await updateDoc(doc(db, 'users', withdrawal.userId), {
                      totalWithdrawn: increment(withdrawal.amount)
                    });
                    assistantResponse += `\n✅ Automatically processed withdrawal of ${formatCurrency(withdrawal.amount)} for ${withdrawal.userDisplayName}.`;
                  }
                }
              }
            } else {
              assistantResponse = secondResponse.text || assistantResponse;
            }
          }

          if (call.name === 'approveWithdrawal') {
            const { withdrawalId } = call.args as { withdrawalId: string };
            const wDoc = await getDocs(query(collection(db, 'withdrawalRequests'), where('__name__', '==', withdrawalId)));
            if (!wDoc.empty) {
              const withdrawal = { id: wDoc.docs[0].id, ...wDoc.docs[0].data() } as WithdrawalRequest;
              await updateDoc(doc(db, 'withdrawalRequests', withdrawal.id), { status: 'approved' });
              await updateDoc(doc(db, 'users', withdrawal.userId), {
                totalWithdrawn: increment(withdrawal.amount)
              });
              assistantResponse = `✅ Approved withdrawal of ${formatCurrency(withdrawal.amount)} for ${withdrawal.userDisplayName}.`;
            }
          }

          if (call.name === 'rejectWithdrawal') {
            const { withdrawalId } = call.args as { withdrawalId: string };
            const wDoc = await getDocs(query(collection(db, 'withdrawalRequests'), where('__name__', '==', withdrawalId)));
            if (!wDoc.empty) {
              const withdrawal = { id: wDoc.docs[0].id, ...wDoc.docs[0].data() } as WithdrawalRequest;
              await updateDoc(doc(db, 'withdrawalRequests', withdrawal.id), { status: 'rejected' });
              // Refund balance and totalWon if rejected
              await updateDoc(doc(db, 'users', withdrawal.userId), {
                balance: increment(withdrawal.amount),
                totalWon: increment(withdrawal.amount)
              });
              assistantResponse = `❌ Rejected withdrawal of ${formatCurrency(withdrawal.amount)} for ${withdrawal.userDisplayName}. Funds refunded.`;
            }
          }
        }
      }

      const assistantMessage: Message = {
        role: 'assistant',
        content: assistantResponse || "I've processed your request.",
        timestamp: new Date()
      };

      setMessages(prev => [...prev, assistantMessage]);
    } catch (error) {
      console.error("AI Error:", error);
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: "I'm having some trouble processing that right now. Please try again later.",
        timestamp: new Date()
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {/* Floating Button */}
      <motion.button
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
        onClick={() => setIsOpen(true)}
        className="fixed bottom-24 right-6 md:bottom-8 md:right-8 z-40 w-16 h-16 bg-orange-600 text-white rounded-2xl flex items-center justify-center shadow-2xl shadow-orange-600/40 border-2 border-white/20 overflow-hidden group"
      >
        <div className="absolute inset-0 bg-gradient-to-br from-orange-400 to-orange-700 opacity-0 group-hover:opacity-100 transition-opacity" />
        <Bot className="w-8 h-8 relative z-10" />
        <div className="absolute -top-1 -right-1 w-4 h-4 bg-emerald-500 rounded-full border-2 border-zinc-950 animate-pulse z-20" />
        
        {/* Label for desktop */}
        <div className="absolute right-full mr-4 bg-zinc-900 border border-zinc-800 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest text-white whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none hidden md:block">
          Ask AI Assistant
        </div>
      </motion.button>

      {/* Chat Window */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 100, scale: 0.8 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 100, scale: 0.8 }}
            className="fixed bottom-24 right-6 z-50 w-full max-w-[400px] h-[600px] bg-zinc-900 border border-zinc-800 rounded-3xl shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="p-4 bg-zinc-950 border-b border-zinc-800 flex justify-between items-center">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-orange-600/20 rounded-xl flex items-center justify-center border border-orange-600/30">
                  <Bot className="w-6 h-6 text-orange-500" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-white uppercase tracking-tighter italic">Tournament AI</h3>
                  <div className="flex items-center gap-1.5">
                    <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
                    <span className="text-[9px] text-zinc-500 font-bold uppercase tracking-widest">Online & Ready</span>
                  </div>
                </div>
              </div>
              <button 
                onClick={() => setIsOpen(false)}
                className="p-2 hover:bg-zinc-800 rounded-full transition-colors"
              >
                <X className="w-5 h-5 text-zinc-500" />
              </button>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-hide">
              {messages.map((msg, idx) => (
                <div 
                  key={idx}
                  className={cn(
                    "flex w-full",
                    msg.role === 'user' ? "justify-end" : "justify-start"
                  )}
                >
                  <div className={cn(
                    "max-w-[85%] p-3 rounded-2xl text-sm",
                    msg.role === 'user' 
                      ? "bg-orange-600 text-white rounded-tr-none" 
                      : "bg-zinc-800 text-zinc-200 rounded-tl-none border border-zinc-700"
                  )}>
                    <div className="flex items-center gap-2 mb-1">
                      {msg.role === 'assistant' ? <Bot className="w-3 h-3 text-orange-500" /> : <User className="w-3 h-3 text-white/70" />}
                      <span className="text-[9px] font-bold uppercase tracking-widest opacity-50">
                        {msg.role === 'assistant' ? 'AI Assistant' : 'You'}
                      </span>
                    </div>
                    <p className="leading-relaxed">{msg.content}</p>
                    <div className="mt-1 text-[8px] opacity-40 text-right">
                      {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                </div>
              ))}
              {isLoading && (
                <div className="flex justify-start">
                  <div className="bg-zinc-800 text-zinc-200 p-3 rounded-2xl rounded-tl-none border border-zinc-700">
                    <Loader2 className="w-4 h-4 animate-spin text-orange-500" />
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <div className="p-4 bg-zinc-950 border-t border-zinc-800">
              <div className="relative">
                <input 
                  type="text" 
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                  placeholder={isListening ? "Listening..." : "Ask me anything..."}
                  className={`w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-4 pr-20 py-3 text-sm text-white focus:outline-none focus:border-orange-500 transition-all ${isListening ? 'border-orange-500 animate-pulse' : ''}`}
                />
                <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                  <button 
                    onClick={handleVoiceInput}
                    disabled={isLoading || isListening}
                    className={`p-2 rounded-lg transition-all ${isListening ? 'bg-red-600 text-white animate-pulse' : 'bg-zinc-800 text-zinc-400 hover:text-white'}`}
                    title="Speak (Bengali)"
                  >
                    <Mic className="w-4 h-4" />
                  </button>
                  <button 
                    onClick={handleSend}
                    disabled={!input.trim() || isLoading}
                    className="p-2 bg-orange-600 hover:bg-orange-700 text-white rounded-lg transition-all disabled:opacity-50"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="mt-2 flex items-center justify-center gap-1.5">
                <Sparkles className="w-3 h-3 text-orange-500" />
                <span className="text-[8px] text-zinc-600 font-bold uppercase tracking-widest">Powered by Gemini AI</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default AIAssistant;

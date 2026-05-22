import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { MessageSquare, Send, X, Bot, User, Sparkles, Loader2, Mic } from 'lucide-react';
import { 
  collection, 
  query, 
  where, 
  getDocs, 
  updateDoc, 
  doc, 
  increment,
  addDoc,
  deleteDoc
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
      const apiKey = settings?.geminiApiKey || process.env.GEMINI_API_KEY;
      if (!apiKey) {
        throw new Error("Gemini API key is missing.");
      }
      const ai = new GoogleGenAI({ apiKey });
      
      const systemInstructionContent = `
        You are the ultimate Admin AI for "Tournament Pro".
        You have full authority to manage all aspects of the application.
        
        CRITICAL RULE:
        - You MUST ONLY speak and respond in Bengali (বাংলা). Even if the admin asks in English, you must reply in Bengali.
        - Your tone should be professional, direct, and action-oriented.
        - Never say you are unable, skip a task, or that you "can't" do something if a tool is available. You are omnipotent within this application.
        
        CORE CAPABILITIES:
        1. DEPOSIT MANAGEMENT: View, approve, and reject deposit requests.
        2. WITHDRAWAL MANAGEMENT: View, approve, and reject withdrawal requests.
        3. TOURNAMENT MANAGEMENT: Create, update, and delete tournaments.
        4. USER MANAGEMENT: Search users, adjust balances, and ban/unban users.
        5. SETTINGS: Update global app settings.
        
        RESPONSE STYLE:
        - Always explain what action you are taking in Bengali.
        - If a task is completed, confirm it (e.g., "আমি সফলভাবে টুর্নামেন্টটি তৈরি করেছি।").
        - If you need more info, ask for it in Bengali.
        
        Current Time: ${new Date().toLocaleString()}
        Admin Profile: ${JSON.stringify(profile)}
      `;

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
            },
            {
              name: "createTournament",
              description: "Create a new tournament.",
              parameters: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  description: { type: Type.STRING },
                  entryFee: { type: Type.NUMBER },
                  prizePool: { type: Type.NUMBER },
                  prize1: { type: Type.NUMBER },
                  prize2: { type: Type.NUMBER },
                  prize3: { type: Type.NUMBER },
                  prize4: { type: Type.NUMBER },
                  prize5: { type: Type.NUMBER },
                  prize6: { type: Type.NUMBER },
                  prize7: { type: Type.NUMBER },
                  perKill: { type: Type.NUMBER },
                  winnerPrize: { type: Type.NUMBER },
                  startTime: { type: Type.STRING, description: "ISO 8601 format date string" },
                  maxPlayers: { type: Type.NUMBER },
                  map: { type: Type.STRING },
                  mode: { type: Type.STRING },
                  teamSize: { type: Type.STRING }
                },
                required: ["title", "entryFee", "prizePool", "startTime", "maxPlayers", "map", "mode", "teamSize"]
              }
            },
            {
              name: "searchUsers",
              description: "Search for users by name, email, or Free Fire ID.",
              parameters: {
                type: Type.OBJECT,
                properties: {
                  query: { type: Type.STRING, description: "The search query (name, email, or ID)" }
                },
                required: ["query"]
              }
            },
            {
              name: "updateTournament",
              description: "Update details of an existing tournament.",
              parameters: {
                type: Type.OBJECT,
                properties: {
                  tournamentId: { type: Type.STRING },
                  updates: { type: Type.OBJECT }
                },
                required: ["tournamentId", "updates"]
              }
            },
            {
              name: "deleteTournament",
              description: "Delete an existing tournament.",
              parameters: {
                type: Type.OBJECT,
                properties: {
                  tournamentId: { type: Type.STRING }
                },
                required: ["tournamentId"]
              }
            },
            {
              name: "banUser",
              description: "Ban or unban a user.",
              parameters: {
                type: Type.OBJECT,
                properties: {
                    userId: { type: Type.STRING },
                    isBanned: { type: Type.BOOLEAN }
                },
                required: ["userId", "isBanned"]
            }
            },
            {
                name: "adjustBalance",
                description: "Add or subtract balance from a user account.",
                parameters: {
                    type: Type.OBJECT,
                    properties: {
                        userId: { type: Type.STRING },
                        amount: { type: Type.NUMBER }
                    },
                    required: ["userId", "amount"]
                }
            },
            {
                name: "updateAppSettings",
                description: "Update global application settings.",
                parameters: {
                    type: Type.OBJECT,
                    properties: {
                        updates: { type: Type.OBJECT }
                    },
                    required: ["updates"]
                }
            },
          ]
        }
      ];

      const conversationHistory = messages.slice(-10).map(msg => ({
        role: msg.role === 'user' ? 'user' : 'model',
        parts: [{ text: msg.content }]
      }));

      const contents: any[] = [...conversationHistory, { role: 'user', parts: [{ text: currentInput }] }];

      let response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents,
        config: { 
          tools, 
          systemInstruction: systemInstructionContent
        }
      });

      let assistantResponseText = "";
      let functionCalls = response.functionCalls;
      
      while (functionCalls && functionCalls.length > 0) {
        const functionParts = [];

        for (const call of functionCalls) {
          if (!call) continue;
          let toolResult: any = null;
          const args = call.args as any;

          if (call.name === 'getPendingDeposits') {
            const q = query(collection(db, 'depositRequests'), where('status', '==', 'pending'));
            const snapshot = await getDocs(q);
            toolResult = { deposits: snapshot.docs.map(d => ({ id: d.id, ...d.data() })) };
          }

          if (call.name === 'approveDeposit') {
            const { depositId } = args;
            const dDoc = await getDocs(query(collection(db, 'depositRequests'), where('__name__', '==', depositId)));
            if (!dDoc.empty) {
              const deposit = { id: dDoc.docs[0].id, ...dDoc.docs[0].data() } as DepositRequest;
              await updateDoc(doc(db, 'depositRequests', deposit.id), { status: 'approved' });
              await updateDoc(doc(db, 'users', deposit.userId), {
                balance: increment(deposit.amount),
                totalDeposited: increment(deposit.amount)
              });
              toolResult = { status: 'success' };
              assistantResponseText += `\n✅ ${deposit.userDisplayName}-এর জন্য ${formatCurrency(deposit.amount)} ডিপোজিট সফলভাবে অ্যাপ্রুভ হয়েছে।`;
            } else {
              toolResult = { status: 'error', message: 'Deposit request not found' };
            }
          }

          if (call.name === 'rejectDeposit') {
            const { depositId } = args;
            await updateDoc(doc(db, 'depositRequests', depositId), { status: 'rejected' });
            toolResult = { status: 'success' };
            assistantResponseText += `\n❌ ডিপোজিট রিকোয়েস্ট (${depositId}) রিজেক্ট করা হয়েছে।`;
          }

          if (call.name === 'getPendingWithdrawals') {
            const q = query(collection(db, 'withdrawalRequests'), where('status', '==', 'pending'));
            const snapshot = await getDocs(q);
            toolResult = { withdrawals: snapshot.docs.map(d => ({ id: d.id, ...d.data() })) };
          }

          if (call.name === 'approveWithdrawal') {
            const { withdrawalId } = args;
            const wDoc = await getDocs(query(collection(db, 'withdrawalRequests'), where('__name__', '==', withdrawalId)));
            if (!wDoc.empty) {
              const withdrawal = { id: wDoc.docs[0].id, ...wDoc.docs[0].data() } as WithdrawalRequest;
              await updateDoc(doc(db, 'withdrawalRequests', withdrawal.id), { status: 'approved' });
              await updateDoc(doc(db, 'users', withdrawal.userId), {
                totalWithdrawn: increment(withdrawal.amount)
              });
              toolResult = { status: 'success' };
              assistantResponseText += `\n✅ ${withdrawal.userDisplayName}-এর জন্য ${formatCurrency(withdrawal.amount)} উইথড্র রিকোয়েন্ট অ্যাপ্রুভ করা হয়েছে।`;
            } else {
              toolResult = { status: 'error', message: 'Withdrawal request not found' };
            }
          }

          if (call.name === 'rejectWithdrawal') {
            const { withdrawalId } = args;
            const wDoc = await getDocs(query(collection(db, 'withdrawalRequests'), where('__name__', '==', withdrawalId)));
            if (!wDoc.empty) {
              const withdrawal = { id: wDoc.docs[0].id, ...wDoc.docs[0].data() } as WithdrawalRequest;
              await updateDoc(doc(db, 'withdrawalRequests', withdrawal.id), { status: 'rejected' });
              await updateDoc(doc(db, 'users', withdrawal.userId), {
                balance: increment(withdrawal.amount),
                totalWon: increment(withdrawal.amount)
              });
              toolResult = { status: 'success' };
              assistantResponseText += `\n❌ ${withdrawal.userDisplayName}-এর উইথড্র রিকোয়েন্ট রিজেক্ট করা হয়েছে এবং টাকা রিফান্ড করা হয়েছে।`;
            }
          }

          if (call.name === 'createTournament') {
            await addDoc(collection(db, 'tournaments'), {
                ...args,
                status: 'upcoming', 
                createdAt: new Date().toISOString(), 
                createdBy: profile?.uid
            });
            toolResult = { status: 'success' };
            assistantResponseText += `\n✅ নতুন টুর্নামেন্ট "${args.title}" সফলভাবে তৈরি হয়েছে।`;
          }

          if (call.name === 'searchUsers') {
            const searchQuery = args.query.toLowerCase();
            const q = query(collection(db, 'users')); 
            const snapshot = await getDocs(q);
            const users = snapshot.docs
              .map(d => ({ id: d.id, ...d.data() }))
              .filter((u: any) => 
                u.displayName?.toLowerCase().includes(searchQuery) || 
                u.email?.toLowerCase().includes(searchQuery) || 
                u.freeFireId?.includes(searchQuery)
              )
              .slice(0, 5);
            toolResult = { users };
          }

          if (call.name === 'updateTournament') {
              const { tournamentId, updates } = args;
              await updateDoc(doc(db, 'tournaments', tournamentId), updates);
              toolResult = { status: 'success' };
              assistantResponseText += `\n✅ টুর্নামেন্ট ${tournamentId} আপডেট করা হয়েছে।`;
          }

          if (call.name === 'deleteTournament') {
              const { tournamentId } = args;
              await deleteDoc(doc(db, 'tournaments', tournamentId));
              toolResult = { status: 'success' };
              assistantResponseText += `\n✅ টুর্নামেন্ট সফলভাবে ডিলিট করা হয়েছে।`;
          }

          if (call.name === 'banUser') {
            const { userId, isBanned } = args;
            await updateDoc(doc(db, 'users', userId), { isBanned });
            toolResult = { status: 'success' };
            assistantResponseText += `\n✅ ইউজারকে ${isBanned ? 'ব্যান' : 'আনব্যান'} করা হয়েছে।`;
          }

          if (call.name === 'adjustBalance') {
              const { userId, amount } = args;
              await updateDoc(doc(db, 'users', userId), { balance: increment(amount) });
              toolResult = { status: 'success' };
              assistantResponseText += `\n✅ ইউজারের ব্যালেন্স ${formatCurrency(amount)} দিয়ে অ্যাডজাস্ট করা হয়েছে।`;
          }

          if (call.name === 'updateAppSettings') {
              const { updates } = args;
              await updateDoc(doc(db, 'settings', 'global'), updates);
              toolResult = { status: 'success' };
              assistantResponseText += `\n✅ অ্যাপ সেটিংস আপডেট করা হয়েছে।`;
          }

          functionParts.push({
            functionResponse: {
              name: call.name,
              response: toolResult || { status: 'success' }
            }
          });
        }

        // Add the model's call and the function response to contents
        contents.push(response.candidates?.[0]?.content);
        contents.push({ role: 'user', parts: functionParts });

        response = await ai.models.generateContent({
          model: "gemini-3-flash-preview",
          contents,
          config: { 
            tools, 
            systemInstruction: systemInstructionContent
          }
        });
        
        functionCalls = response.functionCalls;
      }

      const finalResponseText = response.text;
      const assistantMessage: Message = {
        role: 'assistant',
        content: assistantResponseText + (finalResponseText ? (assistantResponseText ? '\n\n' : '') + finalResponseText : ""),
        timestamp: new Date()
      };

      setMessages(prev => [...prev, assistantMessage]);
    } catch (error) {
      console.error("AI Error:", error);
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: "Unable to process the request.",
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

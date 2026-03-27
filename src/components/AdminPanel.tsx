import React, { useState, useEffect } from 'react';
import { 
  collection, 
  query, 
  where, 
  orderBy, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  setDoc,
  doc, 
  increment,
  getDocs,
  getDoc,
  deleteDoc,
  deleteField
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import { UserProfile, Tournament, DepositRequest, WithdrawalRequest, OperationType, AppSettings, Registration } from '../types';
import { format } from 'date-fns';
import { 
  Shield, 
  Plus, 
  Settings, 
  Save, 
  Sparkles, 
  Clipboard, 
  Gamepad2, 
  Wallet, 
  Smartphone,
  ChevronRight,
  Search,
  X, 
  Trophy,
  Copy,
  ExternalLink,
  Users,
  History,
  Globe
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { GoogleGenAI, Type } from '@google/genai';
import SMSParserModal from './SMSParserModal';
import Toast from './Toast';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '../lib/utils';

// We need to pass handleFirestoreError as a prop or import it. 
// For now, I'll define a local version or assume it's passed.
interface AdminPanelProps {
  profile: UserProfile | null;
  settings: AppSettings | null;
  handleFirestoreError: (error: unknown, operationType: OperationType, path: string | null) => void;
  formatCurrency: (amount: number) => string;
}

const AdminPanel = ({ profile, settings, handleFirestoreError, formatCurrency }: AdminPanelProps) => {
  const navigate = useNavigate();

  useEffect(() => {
    if (profile && profile.role !== 'admin') {
      navigate('/');
    }
  }, [profile, navigate]);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [entryFee, setEntryFee] = useState(0);
  const [prizePool, setPrizePool] = useState(0);
  const [prize1, setPrize1] = useState(0);
  const [prize2, setPrize2] = useState(0);
  const [prize3, setPrize3] = useState(0);
  const [winnerPrize, setWinnerPrize] = useState(0);
  const [startTime, setStartTime] = useState('');
  const [maxPlayers, setMaxPlayers] = useState(48);
  const [map, setMap] = useState('Bermuda');
  const [mode, setMode] = useState('BR Rank');
  const [teamSize, setTeamSize] = useState<'Solo' | 'Duo' | 'Squad'>('Solo');
  const [perKill, setPerKill] = useState(0);
  const [rules, setRules] = useState('1. No hacking\n2. No teaming\n3. Respect all players');
  const [roomId, setRoomId] = useState('');
  const [roomPassword, setRoomPassword] = useState('');
  const [creating, setCreating] = useState(false);
  useEffect(() => {
    if (mode === 'CS Rank') {
      setMaxPlayers(8);
      setTeamSize('Squad');
    } else if (mode === 'Lone Wolf') {
      setMaxPlayers(2);
      setTeamSize('Solo');
    } else {
      setMaxPlayers(48);
      setTeamSize('Solo');
    }
  }, [mode]);
  const [deposits, setDeposits] = useState<DepositRequest[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [historyTournaments, setHistoryTournaments] = useState<Tournament[]>([]);
  const [activeTab, setActiveTab] = useState<'tournaments' | 'deposits' | 'withdrawals' | 'manage' | 'settings' | 'users' | 'history' | 'pool'>('manage');
  const [pool, setPool] = useState<any[]>([]);
  const [showSMSModal, setShowSMSModal] = useState<{show: boolean, type: 'deposit' | 'withdrawal'}>({show: false, type: 'deposit'});
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [selectedDeposit, setSelectedDeposit] = useState<DepositRequest | null>(null);
  const [selectedWithdrawal, setSelectedWithdrawal] = useState<WithdrawalRequest | null>(null);
  const [balanceAmount, setBalanceAmount] = useState(0);
  const [balanceAction, setBalanceAction] = useState<'add' | 'subtract'>('add');
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [tournamentToDelete, setTournamentToDelete] = useState<string | null>(null);
  
  // Generic Confirmation Modal State
  const [confirmModal, setConfirmModal] = useState<{
    show: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
    isDestructive?: boolean;
  }>({ show: false, title: '', message: '', onConfirm: () => {}, isDestructive: false });

  const requestConfirm = (title: string, message: string, onConfirm: () => void, isDestructive = false) => {
    setConfirmModal({ show: true, title, message, onConfirm, isDestructive });
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    showSuccess("Copied to clipboard!");
  };

  useEffect(() => {
    if (profile?.role !== 'admin' || !auth.currentUser) return;
    
    if (activeTab === 'users') {
      const qU = query(collection(db, 'users'), orderBy('createdAt', 'desc'));
      const unsubU = onSnapshot(qU, (snapshot) => {
        setUsers(snapshot.docs.map(doc => ({ uid: doc.id, ...doc.data() } as UserProfile)));
      }, (error) => {
        handleFirestoreError(error, OperationType.LIST, 'users (admin)');
      });
      return () => unsubU();
    }

    if (activeTab === 'pool') {
      const qP = query(collection(db, 'receivedTransactions'), orderBy('createdAt', 'desc'));
      const unsubP = onSnapshot(qP, (snapshot) => {
        setPool(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      }, (error) => {
        handleFirestoreError(error, OperationType.LIST, 'receivedTransactions');
      });
      return () => unsubP();
    }
  }, [profile, activeTab]);

  const handleBanUser = async (userId: string, currentStatus: boolean) => {
    requestConfirm(
      currentStatus ? "Unban User?" : "Ban User?",
      `Are you sure you want to ${currentStatus ? 'unban' : 'ban'} this user?`,
      async () => {
        try {
          await updateDoc(doc(db, 'users', userId), {
            isBanned: !currentStatus
          });
          showSuccess(`User ${currentStatus ? 'unbanned' : 'banned'} successfully!`);
        } catch (error) {
          console.error(error);
          showError("Failed to update user status");
        }
      },
      !currentStatus // Destructive if banning
    );
  };

  const handleUpdateBalance = async () => {
    if (!selectedUser || balanceAmount <= 0) return;
    
    try {
      const amount = balanceAction === 'add' ? balanceAmount : -balanceAmount;
      await updateDoc(doc(db, 'users', selectedUser.uid), {
        balance: increment(amount)
      });
      showSuccess(`Successfully ${balanceAction === 'add' ? 'added' : 'subtracted'} ${formatCurrency(balanceAmount)} ${balanceAction === 'add' ? 'to' : 'from'} ${selectedUser.displayName}'s balance.`);
      setSelectedUser(null);
      setBalanceAmount(0);
    } catch (error) {
      console.error(error);
      showError("Failed to update balance");
    }
  };

  const filteredUsers = users.filter(u => 
    u.displayName.toLowerCase().includes(searchTerm.toLowerCase()) || 
    u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.uid.includes(searchTerm)
  );
  
  // Toast State
  const [toast, setToast] = useState<{ show: boolean; message: string; type: 'success' | 'error' }>({
    show: false,
    message: '',
    type: 'success'
  });

  const showSuccess = (msg: string) => setToast({ show: true, message: msg, type: 'success' });
  const showError = (msg: string) => setToast({ show: true, message: msg, type: 'error' });

  // Settings form state
  const [apiKey, setApiKey] = useState('');
  const [appVer, setAppVer] = useState('');
  const [upLink, setUpLink] = useState('');
  const [bkash, setBkash] = useState('');
  const [nagad, setNagad] = useState('');
  const [notice, setNotice] = useState('');
  const [extUrl, setExtUrl] = useState('');
  const [enableExt, setEnableExt] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    if (settings) {
      setApiKey(settings.geminiApiKey || '');
      setAppVer(settings.appVersion || '');
      setUpLink(settings.updateLink || '');
      setBkash(settings.bkashNumber || '');
      setNagad(settings.nagadNumber || '');
      setNotice(settings.notice || '');
      setExtUrl(settings.externalCallbackUrl || '');
      setEnableExt(settings.enableExternalForwarding || false);
    }
  }, [settings]);

  const handleProcessSMS = async (sms: string) => {
    if (!settings?.geminiApiKey) {
      showError("Please set Gemini API Key in Settings first.");
      return;
    }
    try {
      const ai = new GoogleGenAI({ apiKey: settings.geminiApiKey });
      const isDeposit = showSMSModal.type === 'deposit';
      
      // If it's a multi-line SMS sync, we use a different prompt
      const isSync = sms.includes('\n') && sms.length > 100;

      const prompt = isSync 
        ? `Extract ALL deposit transactions from these SMS messages. Return an array of JSON objects.
           Each object must have: "amount" (number), "transactionId" (string), "number" (string, sender), "method" (string).
           SMS: "${sms}"`
        : `Extract ${isDeposit ? 'deposit' : 'withdrawal'} information from the following SMS: "${sms}"
           Return a JSON object with: "amount": number, "transactionId": string, "number": string, "method": string.`;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: isSync ? {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                amount: { type: Type.NUMBER },
                transactionId: { type: Type.STRING },
                number: { type: Type.STRING },
                method: { type: Type.STRING }
              },
              required: ["amount", "transactionId", "number", "method"]
            }
          } : {
            type: Type.OBJECT,
            properties: {
              amount: { type: Type.NUMBER },
              transactionId: { type: Type.STRING },
              number: { type: Type.STRING },
              method: { type: Type.STRING }
            },
            required: ["amount", "number", "method"]
          }
        }
      });

      const resultText = response.text;
      if (!resultText) throw new Error("Empty response from AI");
      const parsedData = JSON.parse(resultText);
      
      if (isSync) {
        const transactions = Array.isArray(parsedData) ? parsedData : [parsedData];
        let addedCount = 0;
        for (const tx of transactions) {
          if (tx.transactionId) {
            await setDoc(doc(db, 'receivedTransactions', tx.transactionId.toUpperCase()), {
              ...tx,
              transactionId: tx.transactionId.toUpperCase(),
              processed: false,
              createdAt: new Date().toISOString()
            });
            
            // Forward to external
            fetch('/api/forward-transaction', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ transaction: { ...tx, source: 'SMS' } })
            }).catch(err => console.error('Forwarding failed:', err));

            addedCount++;
          }
        }
        showSuccess(`Synced ${addedCount} transactions to the pool!`);
        setShowSMSModal({show: false, type: 'deposit'});
        return;
      }

      const data = parsedData;
      // Store in pool even if not matched immediately
      if (data.transactionId) {
        await setDoc(doc(db, 'receivedTransactions', data.transactionId.toUpperCase()), {
          ...data,
          transactionId: data.transactionId.toUpperCase(),
          processed: false,
          createdAt: new Date().toISOString()
        });

        // Forward to external
        fetch('/api/forward-transaction', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ transaction: { ...data, source: 'SMS' } })
        }).catch(err => console.error('Forwarding failed:', err));
      }
      
      if (isDeposit) {
        // Find matching deposit request
        const match = deposits.find(d => 
          (data.transactionId && d.transactionId.toLowerCase() === data.transactionId.toLowerCase()) ||
          (d.amount === data.amount && d.senderNumber.includes(data.number.slice(-10)))
        );

        if (match) {
          const smsNum = data.number.replace(/\D/g, '').slice(-10);
          const reqNum = match.senderNumber.replace(/\D/g, '').slice(-10);
          
          if (smsNum !== reqNum && !data.transactionId) {
            showError(`Number Mismatch! SMS Sender: ${smsNum}, Request Number: ${reqNum}.`);
            return;
          }

          requestConfirm(
            "Approve Deposit?",
            `Found matching deposit for ${match.userDisplayName} (${formatCurrency(match.amount)}). Approve now?`,
            async () => {
              await handleDepositAction(match, 'approved');
              if (data.transactionId) {
                await updateDoc(doc(db, 'receivedTransactions', data.transactionId.toUpperCase()), { processed: true });
              }
            }
          );
        } else {
          showSuccess("Transaction added to pool. If a user submits this TRX ID, it will be auto-approved.");
        }
      } else {
        // Withdrawal matching logic
        const match = withdrawals.find(w => 
          w.amount === data.amount && w.receiverNumber.includes(data.number.slice(-10))
        );

        if (match) {
          requestConfirm(
            "Approve Withdrawal?",
            `Found matching withdrawal for ${match.userDisplayName} (${formatCurrency(match.amount)}). Approve now?`,
            async () => {
              await handleWithdrawalAction(match, 'approved');
            }
          );
        } else {
          showError("No matching pending withdrawal found.");
        }
      }

      setShowSMSModal({show: false, type: 'deposit'});
    } catch (error) {
      console.error("SMS Parsing failed:", error);
      showError("Failed to parse SMS. Please check the content.");
    }
  };

  useEffect(() => {
    if (profile?.role !== 'admin' || !auth.currentUser) return;
    
    const qD = query(collection(db, 'depositRequests'), where('status', '==', 'pending'), orderBy('createdAt', 'desc'));
    const unsubD = onSnapshot(qD, (snapshot) => {
      setDeposits(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as DepositRequest)));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'depositRequests (admin)');
    });

    const qW = query(collection(db, 'withdrawalRequests'), where('status', '==', 'pending'), orderBy('createdAt', 'desc'));
    const unsubW = onSnapshot(qW, (snapshot) => {
      setWithdrawals(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as WithdrawalRequest)));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'withdrawalRequests (admin)');
    });

    const qT = query(collection(db, 'tournaments'), orderBy('createdAt', 'desc'));
    const unsubT = onSnapshot(qT, (snapshot) => {
      const all = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Tournament));
      setTournaments(all.filter(t => t.status !== 'completed'));
      setHistoryTournaments(all);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'tournaments (admin)');
    });

    return () => { unsubD(); unsubW(); unsubT(); };
  }, [profile]);

  useEffect(() => {
    if (settings) {
      setApiKey(settings.geminiApiKey || '');
      setAppVer(settings.appVersion || '1.0.0');
      setUpLink(settings.updateLink || '');
      setBkash(settings.bkashNumber || '');
      setNagad(settings.nagadNumber || '');
      setNotice(settings.notice || '');
    }
  }, [settings]);

  if (profile?.role !== 'admin') return null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      await addDoc(collection(db, 'tournaments'), {
        title,
        description,
        entryFee: Number(entryFee),
        prizePool: Number(prizePool),
        prize1: Number(prize1),
        prize2: Number(prize2),
        prize3: Number(prize3),
        winnerPrize: Number(winnerPrize),
        startTime: new Date(startTime).toISOString(),
        status: 'upcoming',
        maxPlayers: Number(maxPlayers),
        registeredCount: 0,
        map,
        mode,
        teamSize,
        perKill: mode === 'BR Rank' ? Number(perKill) : 0,
        rules,
        roomId,
        roomPassword,
        createdBy: profile.uid,
        createdAt: new Date().toISOString()
      });
      showSuccess("Tournament created successfully!");
      setTitle(''); setDescription(''); setEntryFee(0); setPrizePool(0); 
      setPrize1(0); setPrize2(0); setPrize3(0);
      setWinnerPrize(0); setStartTime('');
      setRoomId(''); setRoomPassword('');
    } catch (error) {
      console.error("Failed to create tournament", error);
      showError("Failed to create tournament");
    } finally {
      setCreating(false);
    }
  };

  const handleUpdateRoomWithSMS = async (tId: string, rId: string, rPass: string, rExpiry: string) => {
    try {
      await updateDoc(doc(db, 'tournaments', tId), {
        roomId: rId || deleteField(),
        roomPassword: rPass || deleteField(),
        roomExpiryTime: rExpiry || deleteField()
      });

      const q = query(collection(db, 'registrations'), where('tournamentId', '==', tId));
      const snapshot = await getDocs(q);
      const registrations = snapshot.docs.map(doc => doc.data() as Registration);

      const phoneNumbers: string[] = [];
      for (const reg of registrations) {
        const userDoc = await getDoc(doc(db, 'users', reg.userId));
        if (userDoc.exists()) {
          const userData = userDoc.data() as UserProfile;
          if (userData.phoneNumber) {
            phoneNumbers.push(userData.phoneNumber);
          }
        }
      }

      if (phoneNumbers.length > 0 && rId && rPass) {
        const message = `Tournament Room ID: ${rId}, Password: ${rPass}. Valid until: ${rExpiry}`;
        await fetch('/api/send-sms', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phoneNumbers, message }),
        });
      }

      showSuccess("Room details updated successfully!");
    } catch (error) {
      console.error(error);
      showError("Failed to update room details or send SMS");
    }
  };

  const handleDeleteTournament = (tId: string) => {
    setTournamentToDelete(tId);
    setShowDeleteModal(true);
  };

  const executeDelete = async () => {
    if (!tournamentToDelete) return;
    
    try {
      // 1. Delete associated registrations
      const q = query(collection(db, 'registrations'), where('tournamentId', '==', tournamentToDelete));
      const snapshot = await getDocs(q);
      for (const docSnap of snapshot.docs) {
        await deleteDoc(doc(db, 'registrations', docSnap.id));
      }

      // 2. Delete the tournament
      await deleteDoc(doc(db, 'tournaments', tournamentToDelete));
      showSuccess("Tournament and associated registrations deleted successfully!");
      setShowDeleteModal(false);
      setTournamentToDelete(null);
    } catch (error) {
      console.error(error);
      showError("Failed to delete tournament");
    }
  };

  const handleDepositAction = async (deposit: DepositRequest, status: 'approved' | 'rejected') => {
    try {
      await updateDoc(doc(db, 'depositRequests', deposit.id), { status });
      if (status === 'approved') {
        await updateDoc(doc(db, 'users', deposit.userId), {
          balance: increment(deposit.amount),
          totalDeposited: increment(deposit.amount)
        });
      }
      showSuccess(`Deposit ${status} successfully!`);
    } catch (error) {
      console.error(error);
      showError("Failed to process deposit");
    }
  };

  const handleWithdrawalAction = async (withdrawal: WithdrawalRequest, status: 'approved' | 'rejected') => {
    try {
      await updateDoc(doc(db, 'withdrawalRequests', withdrawal.id), { status });
      if (status === 'approved') {
        await updateDoc(doc(db, 'users', withdrawal.userId), {
          totalWithdrawn: increment(withdrawal.amount)
        });
      } else if (status === 'rejected') {
        // Refund balance and totalWon if rejected
        await updateDoc(doc(db, 'users', withdrawal.userId), {
          balance: increment(withdrawal.amount),
          totalWon: increment(withdrawal.amount)
        });
      }
      showSuccess(`Withdrawal ${status} successfully!`);
    } catch (error) {
      console.error(error);
      showError("Failed to process withdrawal");
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await setDoc(doc(db, 'settings', 'global'), {
        geminiApiKey: apiKey,
        appVersion: appVer,
        updateLink: upLink,
        bkashNumber: bkash,
        nagadNumber: nagad,
        notice: notice,
        externalCallbackUrl: extUrl,
        enableExternalForwarding: enableExt,
        updatedAt: new Date().toISOString()
      }, { merge: true });
      showSuccess("Settings updated successfully!");
    } catch (error) {
      console.error(error);
      showError("Failed to update settings");
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex flex-col lg:flex-row gap-8">
        
        {/* Sidebar Navigation */}
        <div className="lg:w-64 flex-shrink-0">
          <div className="sticky top-8 space-y-6">
            <div>
              <h1 className="text-2xl font-black text-white uppercase italic tracking-tight flex items-center gap-3 mb-1">
                <Shield className="w-7 h-7 text-orange-600" />
                Admin <span className="text-orange-600">Panel</span>
              </h1>
              <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest">Mission Control</p>
            </div>

            <nav className="flex flex-col gap-2 bg-zinc-900/50 p-2 rounded-2xl border border-zinc-800/50">
              <button 
                onClick={() => setActiveTab('tournaments')}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold uppercase tracking-widest transition-all",
                  activeTab === 'tournaments' ? "bg-orange-600 text-white shadow-lg shadow-orange-600/20" : "text-zinc-500 hover:text-white hover:bg-zinc-800"
                )}
              >
                <Plus className="w-4 h-4" />
                Create
              </button>
              <button 
                onClick={() => setActiveTab('history')}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold uppercase tracking-widest transition-all",
                  activeTab === 'history' ? "bg-orange-600 text-white shadow-lg shadow-orange-600/20" : "text-zinc-500 hover:text-white hover:bg-zinc-800"
                )}
              >
                <History className="w-4 h-4" />
                History
              </button>
              <button 
                onClick={() => setActiveTab('manage')}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold uppercase tracking-widest transition-all",
                  activeTab === 'manage' ? "bg-orange-600 text-white shadow-lg shadow-orange-600/20" : "text-zinc-500 hover:text-white hover:bg-zinc-800"
                )}
              >
                <Gamepad2 className="w-4 h-4" />
                Manage
              </button>
              <button 
                onClick={() => setActiveTab('deposits')}
                className={cn(
                  "w-full flex items-center justify-between px-4 py-3 rounded-xl text-xs font-bold uppercase tracking-widest transition-all",
                  activeTab === 'deposits' ? "bg-orange-600 text-white shadow-lg shadow-orange-600/20" : "text-zinc-500 hover:text-white hover:bg-zinc-800"
                )}
              >
                <div className="flex items-center gap-3">
                  <Wallet className="w-4 h-4" />
                  Deposits
                </div>
                {deposits.length > 0 && (
                  <span className="w-5 h-5 bg-red-500 text-white text-[10px] rounded-full flex items-center justify-center animate-pulse">
                    {deposits.length}
                  </span>
                )}
              </button>
              <button 
                onClick={() => setActiveTab('withdrawals')}
                className={cn(
                  "w-full flex items-center justify-between px-4 py-3 rounded-xl text-xs font-bold uppercase tracking-widest transition-all",
                  activeTab === 'withdrawals' ? "bg-orange-600 text-white shadow-lg shadow-orange-600/20" : "text-zinc-500 hover:text-white hover:bg-zinc-800"
                )}
              >
                <div className="flex items-center gap-3">
                  <Wallet className="w-4 h-4" />
                  Withdrawals
                </div>
                {withdrawals.length > 0 && (
                  <span className="w-5 h-5 bg-red-500 text-white text-[10px] rounded-full flex items-center justify-center animate-pulse">
                    {withdrawals.length}
                  </span>
                )}
              </button>
              <button 
                onClick={() => setActiveTab('users')}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold uppercase tracking-widest transition-all",
                  activeTab === 'users' ? "bg-orange-600 text-white shadow-lg shadow-orange-600/20" : "text-zinc-500 hover:text-white hover:bg-zinc-800"
                )}
              >
                <Smartphone className="w-4 h-4" />
                Users
              </button>
              <button 
                onClick={() => setActiveTab('pool')}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold uppercase tracking-widest transition-all",
                  activeTab === 'pool' ? "bg-orange-600 text-white shadow-lg shadow-orange-600/20" : "text-zinc-500 hover:text-white hover:bg-zinc-800"
                )}
              >
                <Globe className="w-4 h-4" />
                Pool
              </button>
              <div className="h-px bg-zinc-800 my-1 mx-2" />
              <button 
                onClick={() => setActiveTab('settings')}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold uppercase tracking-widest transition-all",
                  activeTab === 'settings' ? "bg-orange-600 text-white shadow-lg shadow-orange-600/20" : "text-zinc-500 hover:text-white hover:bg-zinc-800"
                )}
              >
                <Settings className="w-4 h-4" />
                Settings
              </button>
            </nav>

            <button 
              onClick={() => setShowSMSModal({show: true, type: 'deposit'})}
              className="w-full flex items-center justify-center gap-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 py-3 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all border border-zinc-700"
            >
              <Clipboard className="w-3 h-3" />
              Parse SMS
            </button>
          </div>
        </div>

        {/* Main Content Area */}
        <div className="flex-1 min-w-0 space-y-8">
          {/* Quick Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-zinc-900 border border-zinc-800 p-4 rounded-2xl">
              <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block mb-1">Total Users</span>
              <span className="text-xl font-black text-white">{users.length}</span>
            </div>
            <div className="bg-zinc-900 border border-zinc-800 p-4 rounded-2xl">
              <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block mb-1">Active Tournaments</span>
              <span className="text-xl font-black text-white">{tournaments.filter(t => t.status !== 'completed').length}</span>
            </div>
            <div className="bg-zinc-900 border border-zinc-800 p-4 rounded-2xl">
              <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block mb-1">Pending Deposits</span>
              <span className="text-xl font-black text-orange-500">{deposits.length}</span>
            </div>
            <div className="bg-zinc-900 border border-zinc-800 p-4 rounded-2xl">
              <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block mb-1">Pending Withdrawals</span>
              <span className="text-xl font-black text-red-500">{withdrawals.length}</span>
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              {activeTab === 'tournaments' ? (
                <div className="space-y-6">
                  <div className="flex flex-wrap gap-2 p-1 bg-zinc-900/50 rounded-2xl border border-zinc-800/50 w-fit">
                    {['BR Rank', 'CS Rank', 'Lone Wolf', 'Classic'].map((m) => (
                      <button
                        key={m}
                        onClick={() => setMode(m)}
                        className={cn(
                          "px-6 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all",
                          mode === m ? "bg-orange-600 text-white shadow-lg shadow-orange-600/20" : "text-zinc-500 hover:text-white hover:bg-zinc-800"
                        )}
                      >
                        {m}
                      </button>
                    ))}
                  </div>

                  <form onSubmit={handleCreate} className="bg-zinc-900 border border-zinc-800 rounded-3xl p-8 space-y-6">
                    <div className="flex items-center justify-between">
                      <h2 className="text-xl font-bold text-white">Create {mode} Tournament</h2>
                      <div className="px-3 py-1 bg-orange-600/10 border border-orange-500/20 rounded-lg">
                        <span className="text-[10px] font-black text-orange-500 uppercase tracking-tighter">Mode: {mode}</span>
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Title</label>
                        <input 
                          required
                          type="text" 
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                          placeholder={mode === 'BR Rank' ? "e.g., BR Grand Tournament" : `e.g., ${mode} Special`}
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Start Time</label>
                        <input 
                          required
                          type="datetime-local" 
                          value={startTime}
                          onChange={(e) => setStartTime(e.target.value)}
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Entry Fee (BDT)</label>
                        <input 
                          required
                          type="number" 
                          value={entryFee === 0 ? '' : entryFee}
                          onChange={(e) => setEntryFee(e.target.value === '' ? 0 : Number(e.target.value))}
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Prize Pool (BDT)</label>
                        <input 
                          required
                          type="number" 
                          value={prizePool === 0 ? '' : prizePool}
                          onChange={(e) => setPrizePool(e.target.value === '' ? 0 : Number(e.target.value))}
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500"
                        />
                      </div>

                      {mode === 'BR Rank' ? (
                        <>
                          <div className="grid grid-cols-3 gap-4 md:col-span-2">
                            <div className="space-y-2">
                              <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">1st Prize</label>
                              <input 
                                type="number" 
                                value={prize1 === 0 ? '' : prize1}
                                onChange={(e) => setPrize1(e.target.value === '' ? 0 : Number(e.target.value))}
                                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2 text-white focus:outline-none focus:border-orange-500 text-sm"
                              />
                            </div>
                            <div className="space-y-2">
                              <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">2nd Prize</label>
                              <input 
                                type="number" 
                                value={prize2 === 0 ? '' : prize2}
                                onChange={(e) => setPrize2(e.target.value === '' ? 0 : Number(e.target.value))}
                                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2 text-white focus:outline-none focus:border-orange-500 text-sm"
                              />
                            </div>
                            <div className="space-y-2">
                              <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">3rd Prize</label>
                              <input 
                                type="number" 
                                value={prize3 === 0 ? '' : prize3}
                                onChange={(e) => setPrize3(e.target.value === '' ? 0 : Number(e.target.value))}
                                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2 text-white focus:outline-none focus:border-orange-500 text-sm"
                              />
                            </div>
                          </div>
                          <div className="space-y-2">
                            <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Per Kill (BDT)</label>
                            <input 
                              type="number" 
                              value={perKill === 0 ? '' : perKill}
                              onChange={(e) => setPerKill(e.target.value === '' ? 0 : Number(e.target.value))}
                              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500"
                            />
                          </div>
                        </>
                      ) : (
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Winner Prize (BDT)</label>
                          <input 
                            required
                            type="number" 
                            value={winnerPrize === 0 ? '' : winnerPrize}
                            onChange={(e) => setWinnerPrize(e.target.value === '' ? 0 : Number(e.target.value))}
                            className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500"
                          />
                        </div>
                      )}

                      <div className="space-y-2">
                        <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Total Slots (Max Players)</label>
                        <input 
                          required
                          type="number" 
                          value={maxPlayers}
                          onChange={(e) => setMaxPlayers(Number(e.target.value))}
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Map</label>
                        <select 
                          value={map}
                          onChange={(e) => setMap(e.target.value)}
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500"
                        >
                          <option>Bermuda</option>
                          <option>Purgatory</option>
                          <option>Kalahari</option>
                          <option>Alpine</option>
                          <option>Random Map</option>
                        </select>
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Team Size</label>
                        <select 
                          value={teamSize}
                          onChange={(e) => setTeamSize(e.target.value as 'Solo' | 'Duo' | 'Squad')}
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500"
                        >
                          <option value="Solo">Solo</option>
                          <option value="Duo">Duo</option>
                          <option value="Squad">Squad</option>
                        </select>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Description</label>
                      <textarea 
                        required
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        rows={3}
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500"
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Rules</label>
                      <textarea 
                        required
                        value={rules}
                        onChange={(e) => setRules(e.target.value)}
                        rows={5}
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white font-mono text-sm focus:outline-none focus:border-orange-500"
                      />
                    </div>

                    <button 
                      disabled={creating}
                      className="w-full bg-orange-600 hover:bg-orange-700 text-white py-4 rounded-xl font-bold transition-all shadow-lg shadow-orange-600/20"
                    >
                      {creating ? 'Creating...' : `Create ${mode} Tournament`}
                    </button>
                  </form>
                </div>
      ) : activeTab === 'manage' ? (
        <div className="space-y-4">
          {tournaments.length === 0 ? (
            <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-12 text-center text-zinc-500">
              No tournaments created yet.
            </div>
          ) : (
            tournaments.map(t => (
              <TournamentManagementCard 
                key={t.id} 
                tournament={t} 
                onUpdate={handleUpdateRoomWithSMS}
                onDelete={handleDeleteTournament}
                formatCurrency={formatCurrency}
                apiKey={settings?.geminiApiKey || ''}
                showError={showError}
                showSuccess={showSuccess}
                requestConfirm={requestConfirm}
              />
            ))
          )}
        </div>
      ) : activeTab === 'pool' ? (
        <div className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h2 className="text-3xl font-black text-white uppercase italic tracking-tight">Transaction <span className="text-orange-600">Pool</span></h2>
                <div className="flex items-center gap-1.5 px-2 py-1 bg-emerald-600/10 border border-emerald-600/20 rounded-lg">
                  <Globe className="w-3 h-3 text-emerald-500" />
                  <span className="text-[8px] font-black text-emerald-500 uppercase tracking-widest">Live Sync</span>
                </div>
              </div>
              <p className="text-zinc-500 font-medium">View all transactions received via SMS and IPN Callback.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4">
            {pool.length === 0 ? (
              <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-12 text-center text-zinc-500">
                No transactions in the pool yet.
              </div>
            ) : (
              pool.map(trx => (
                <div key={trx.id} className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div className="flex items-center gap-4">
                    <div className={cn(
                      "w-12 h-12 rounded-2xl flex items-center justify-center border",
                      trx.processed ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-500" : "bg-orange-500/10 border-orange-500/20 text-orange-500"
                    )}>
                      {trx.source === 'IPN' ? <Globe className="w-6 h-6" /> : <Smartphone className="w-6 h-6" />}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-lg font-black text-white font-mono">{formatCurrency(trx.amount)}</span>
                        <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest px-2 py-0.5 bg-zinc-950 rounded border border-zinc-800">{trx.method}</span>
                        {trx.processed && (
                          <span className="text-[8px] font-black text-emerald-500 uppercase tracking-widest px-2 py-0.5 bg-emerald-500/10 rounded border border-emerald-500/20">Processed</span>
                        )}
                      </div>
                      <p className="text-[10px] text-zinc-500 font-mono uppercase mt-1">TRX ID: <span className="text-zinc-300">{trx.transactionId}</span> | From: <span className="text-zinc-300">{trx.number}</span></p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest mb-1">Received At</p>
                    <p className="text-xs text-zinc-400">{format(new Date(trx.createdAt), 'MMM d, h:mm a')}</p>
                    <p className="text-[9px] text-zinc-600 uppercase font-bold mt-1">Source: {trx.source || 'SMS'}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : activeTab === 'settings' ? (
        <form onSubmit={handleSaveSettings} className="bg-zinc-900 border border-zinc-800 rounded-3xl p-8 space-y-6">
          <div className="flex items-center gap-3 mb-2">
            <Settings className="w-6 h-6 text-orange-600" />
            <h2 className="text-xl font-bold text-white uppercase tracking-tight italic">API & App Settings</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2 md:col-span-2">
              <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Gemini API Key (Replace System)</label>
              <input 
                type="password" 
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="Enter new API key to replace"
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500 font-mono"
              />
              <p className="text-[10px] text-zinc-600 italic">This key will be used for AI features across the app.</p>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">App Version</label>
              <input 
                type="text" 
                value={appVer}
                onChange={(e) => setAppVer(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500"
              />
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Update Link</label>
              <input 
                type="url" 
                value={upLink}
                onChange={(e) => setUpLink(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500"
              />
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Bkash Number</label>
              <input 
                type="text" 
                value={bkash}
                onChange={(e) => setBkash(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500"
              />
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Nagad Number</label>
              <input 
                type="text" 
                value={nagad}
                onChange={(e) => setNagad(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500"
              />
            </div>

            <div className="space-y-4 md:col-span-2 bg-zinc-950/50 p-6 rounded-2xl border border-zinc-800/50">
              <div className="flex items-center gap-2 mb-4">
                <Globe className="w-4 h-4 text-emerald-500" />
                <h4 className="text-xs font-black text-white uppercase italic tracking-tight">IPN Callback URLs</h4>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-[9px] font-bold text-zinc-600 uppercase tracking-widest flex justify-between">
                    bKash IPN URL
                    <button 
                      type="button"
                      onClick={() => copyToClipboard(`${window.location.origin}/api/ipn/bkash`)}
                      className="text-emerald-500 hover:text-emerald-400 flex items-center gap-1 transition-colors"
                    >
                      <Copy className="w-3 h-3" />
                      Copy
                    </button>
                  </label>
                  <div className="bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2 text-zinc-400 font-mono text-[10px] truncate">
                    {window.location.origin}/api/ipn/bkash
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-[9px] font-bold text-zinc-600 uppercase tracking-widest flex justify-between">
                    Nagad IPN URL
                    <button 
                      type="button"
                      onClick={() => copyToClipboard(`${window.location.origin}/api/ipn/nagad`)}
                      className="text-emerald-500 hover:text-emerald-400 flex items-center gap-1 transition-colors"
                    >
                      <Copy className="w-3 h-3" />
                      Copy
                    </button>
                  </label>
                  <div className="bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2 text-zinc-400 font-mono text-[10px] truncate">
                    {window.location.origin}/api/ipn/nagad
                  </div>
                </div>
              </div>
              <p className="text-[9px] text-zinc-600 italic mt-4">
                Set these URLs in your payment gateway dashboard to enable automatic payment verification via IPN.
              </p>
            </div>

            <div className="space-y-4 md:col-span-2 bg-zinc-950/50 p-6 rounded-2xl border border-zinc-800/50">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <ExternalLink className="w-4 h-4 text-orange-500" />
                  <h4 className="text-xs font-black text-white uppercase italic tracking-tight">External Webhook Forwarding</h4>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input 
                    type="checkbox" 
                    checked={enableExt}
                    onChange={(e) => setEnableExt(e.target.checked)}
                    className="sr-only peer" 
                  />
                  <div className="w-11 h-6 bg-zinc-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-zinc-400 after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-orange-600"></div>
                </label>
              </div>
              
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Main App Callback URL</label>
                <input 
                  type="url" 
                  value={extUrl}
                  onChange={(e) => setExtUrl(e.target.value)}
                  placeholder="https://your-gaming-app.com/api/payment-callback"
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500 font-mono text-sm"
                />
                <p className="text-[10px] text-zinc-600 italic">
                  When enabled, every verified transaction will be forwarded to this URL via POST request.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Global Notice</label>
            <textarea 
              value={notice}
              onChange={(e) => setNotice(e.target.value)}
              rows={3}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500"
            />
          </div>

          <button 
            disabled={savingSettings}
            className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white py-4 rounded-xl font-bold transition-all shadow-lg shadow-emerald-600/20"
          >
            <Save className="w-5 h-5" />
            {savingSettings ? 'Saving...' : 'Save Settings'}
          </button>
        </form>
      ) : activeTab === 'deposits' ? (
        <div className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h2 className="text-3xl font-black text-white uppercase italic tracking-tight">Deposit <span className="text-orange-600">Requests</span></h2>
                <div className="flex items-center gap-1.5 px-2 py-1 bg-orange-600/10 border border-orange-600/20 rounded-lg">
                  <Sparkles className="w-3 h-3 text-orange-500" />
                  <span className="text-[8px] font-black text-orange-500 uppercase tracking-widest">AI Control Active</span>
                </div>
              </div>
              <p className="text-zinc-500 font-medium">Manage and verify user deposit requests using AI SMS parsing.</p>
            </div>
            
            <button 
              onClick={() => setShowSMSModal({show: true, type: 'deposit'})}
              className="flex items-center justify-center gap-2 bg-orange-600 hover:bg-orange-700 text-white px-6 py-3 rounded-xl font-bold transition-all shadow-lg shadow-orange-600/20"
            >
              <Clipboard className="w-5 h-5" />
              PARSE SMS
            </button>
          </div>

          <div className="space-y-4">
            {deposits.length === 0 ? (
              <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-12 text-center text-zinc-500">
                No pending deposit requests.
              </div>
            ) : (
              deposits.map(dep => (
              <div 
                key={dep.id} 
                onClick={() => setSelectedDeposit(dep)}
                className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 flex flex-col md:flex-row justify-between items-center gap-6 cursor-pointer hover:border-orange-600/50 transition-all group"
              >
                <div className="space-y-1 text-center md:text-left">
                  <div className="flex items-center gap-2">
                    <h3 className="text-white font-bold text-lg group-hover:text-orange-500 transition-colors">{dep.userDisplayName}</h3>
                    <ExternalLink className="w-3 h-3 text-zinc-600 opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                  <div className="flex flex-wrap justify-center md:justify-start gap-3">
                    <span className="text-orange-500 font-mono font-bold">{formatCurrency(dep.amount)}</span>
                    <span className="text-zinc-500 uppercase text-xs font-bold">{dep.method}</span>
                    <span className="text-zinc-500 text-xs">{format(new Date(dep.createdAt), 'MMM d, h:mm a')}</span>
                  </div>
                  <div className="pt-2 flex flex-col gap-1">
                    <span className="text-[10px] text-zinc-600 uppercase font-bold">Quick View</span>
                    <div className="flex gap-4">
                      <span className="text-xs text-zinc-400">Sender: <span className="text-zinc-200">{dep.senderNumber}</span></span>
                      <span className="text-xs text-zinc-400">TRX ID: <span className="text-zinc-200 font-mono">{dep.transactionId}</span></span>
                    </div>
                  </div>
                </div>
                <div className="flex gap-3" onClick={e => e.stopPropagation()}>
                  <button 
                    onClick={() => handleDepositAction(dep, 'rejected')}
                    className="px-6 py-2 bg-zinc-800 hover:bg-red-900/30 text-zinc-400 hover:text-red-500 rounded-xl font-bold transition-all"
                  >
                    Reject
                  </button>
                  <button 
                    onClick={() => handleDepositAction(dep, 'approved')}
                    className="px-6 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold transition-all"
                  >
                    Approve
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
      ) : activeTab === 'withdrawals' ? (
        <div className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h2 className="text-3xl font-black text-white uppercase italic tracking-tight">Withdrawal <span className="text-red-600">Requests</span></h2>
                <div className="flex items-center gap-1.5 px-2 py-1 bg-red-600/10 border border-red-600/20 rounded-lg">
                  <Sparkles className="w-3 h-3 text-red-500" />
                  <span className="text-[8px] font-black text-red-500 uppercase tracking-widest">AI Control Active</span>
                </div>
              </div>
              <p className="text-zinc-500 font-medium">Manage and verify user withdrawal requests using AI SMS parsing.</p>
            </div>
            
            <button 
              onClick={() => setShowSMSModal({show: true, type: 'withdrawal'})}
              className="flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 text-white px-6 py-3 rounded-xl font-bold transition-all shadow-lg shadow-red-600/20"
            >
              <Clipboard className="w-5 h-5" />
              PARSE SMS
            </button>
          </div>

          <div className="space-y-4">
            {withdrawals.length === 0 ? (
              <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-12 text-center text-zinc-500">
                No pending withdrawal requests.
              </div>
            ) : (
              withdrawals.map(wit => (
              <div 
                key={wit.id} 
                onClick={() => setSelectedWithdrawal(wit)}
                className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 flex flex-col md:flex-row justify-between items-center gap-6 cursor-pointer hover:border-red-600/50 transition-all group"
              >
                <div className="space-y-1 text-center md:text-left">
                  <div className="flex items-center gap-2">
                    <h3 className="text-white font-bold text-lg group-hover:text-red-500 transition-colors">{wit.userDisplayName}</h3>
                    <ExternalLink className="w-3 h-3 text-zinc-600 opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                  <div className="flex flex-wrap justify-center md:justify-start gap-3">
                    <span className="text-red-500 font-mono font-bold">{formatCurrency(wit.amount)}</span>
                    <span className="text-zinc-500 uppercase text-xs font-bold">{wit.method}</span>
                    <span className="text-zinc-500 text-xs">{format(new Date(wit.createdAt), 'MMM d, h:mm a')}</span>
                  </div>
                  <div className="pt-2 flex flex-col gap-1">
                    <span className="text-[10px] text-zinc-600 uppercase font-bold">Quick View</span>
                    <div className="flex gap-4">
                      <span className="text-xs text-zinc-400">Number: <span className="text-zinc-200">{wit.receiverNumber}</span></span>
                    </div>
                  </div>
                </div>
                <div className="flex gap-3" onClick={e => e.stopPropagation()}>
                  <button 
                    onClick={() => handleWithdrawalAction(wit, 'rejected')}
                    className="px-6 py-2 bg-zinc-800 hover:bg-red-900/30 text-zinc-400 hover:text-red-500 rounded-xl font-bold transition-all"
                  >
                    Reject
                  </button>
                  <button 
                    onClick={() => handleWithdrawalAction(wit, 'approved')}
                    className="px-6 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold transition-all"
                  >
                    Approve
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
      ) : activeTab === 'history' ? (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <h2 className="text-3xl font-black text-white uppercase italic tracking-tight">Match <span className="text-orange-600">History</span></h2>
              <p className="text-zinc-500 font-medium">Complete record of all released tournaments.</p>
            </div>
          </div>

          <div className="space-y-4">
            {historyTournaments.length === 0 ? (
              <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-12 text-center text-zinc-500">
                No tournament history found.
              </div>
            ) : (
              historyTournaments.map(t => (
                <div key={t.id} className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 space-y-4">
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-white font-bold">{t.title}</h3>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          t.status === 'completed' ? 'bg-emerald-500/20 text-emerald-500' :
                          t.status === 'ongoing' ? 'bg-blue-500/20 text-blue-500' :
                          'bg-orange-500/20 text-orange-500'
                        }`}>
                          {t.status}
                        </span>
                      </div>
                      <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest mt-1">
                        Released: {format(new Date(t.createdAt), 'MMM d, yyyy h:mm a')}
                      </p>
                      <p className="text-[10px] text-zinc-600 font-bold uppercase tracking-widest">
                        Match Time: {format(new Date(t.startTime), 'MMM d, yyyy h:mm a')}
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="text-orange-500 font-mono font-bold text-sm">{formatCurrency(t.entryFee)}</div>
                      <div className="text-[10px] text-zinc-600 font-bold uppercase tracking-widest">{t.registeredCount} Players Joined</div>
                    </div>
                  </div>
                  
                  <details className="group">
                    <summary className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 cursor-pointer hover:text-orange-500 transition-colors list-none">
                      <ChevronRight className="w-3 h-3 group-open:rotate-90 transition-transform" />
                      View Registered Players Form
                    </summary>
                    <div className="mt-4 space-y-2 border-t border-zinc-800 pt-4">
                      <PlayerList tournamentId={t.id} />
                    </div>
                  </details>
                </div>
              ))
            )}
          </div>
        </div>
      ) : activeTab === 'users' ? (
        <div className="space-y-6">
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6">
            <input 
              type="text" 
              placeholder="Search users by name, email or UID..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500"
            />
          </div>

          <div className="space-y-4">
            {filteredUsers.length === 0 ? (
              <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-12 text-center text-zinc-500">
                No users found.
              </div>
            ) : (
              filteredUsers.map(u => (
                <div key={u.uid} className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 flex flex-col md:flex-row items-center justify-between gap-4">
                  <div className="flex items-center gap-4 w-full md:w-auto">
                    {u.photoURL ? (
                      <img 
                        src={u.photoURL} 
                        alt={u.displayName} 
                        className="w-12 h-12 rounded-full border-2 border-zinc-800"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-full border-2 border-zinc-800 bg-zinc-800 flex items-center justify-center">
                        <Users className="w-6 h-6 text-zinc-600" />
                      </div>
                    )}
                    <div>
                      <h3 className="text-white font-bold flex items-center gap-2">
                        {u.displayName}
                        {u.role === 'admin' && <Shield className="w-3 h-3 text-orange-500" />}
                        {u.isBanned && <span className="text-[10px] bg-red-500 text-white px-1.5 py-0.5 rounded uppercase">Banned</span>}
                      </h3>
                      <p className="text-xs text-zinc-500">{u.email}</p>
                      <p className="text-[10px] text-zinc-600 font-mono mt-1">UID: {u.uid}</p>
                      <div className="flex flex-wrap gap-x-4 gap-y-2 mt-2">
                        <div className="text-[9px] text-zinc-500 uppercase font-bold">Played: <span className="text-zinc-300">{formatCurrency(u.totalPlayed || 0)}</span></div>
                        <div className="text-[9px] text-zinc-500 uppercase font-bold">Won: <span className="text-zinc-300">{formatCurrency(u.totalWon || 0)}</span></div>
                        <div className="text-[9px] text-zinc-500 uppercase font-bold">Deposited: <span className="text-emerald-500">{formatCurrency(u.totalDeposited || 0)}</span></div>
                        <div className="text-[9px] text-zinc-500 uppercase font-bold">Withdrawn: <span className="text-red-500">{formatCurrency(u.totalWithdrawn || 0)}</span></div>
                        {u.freeFireId && <div className="text-[9px] text-zinc-500 uppercase font-bold">FF ID: <span className="text-orange-500">{u.freeFireId}</span></div>}
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-4 w-full md:w-auto justify-between md:justify-end">
                    <div className="text-right mr-4">
                      <span className="text-[10px] text-zinc-600 font-bold uppercase tracking-widest block">Balance</span>
                      <span className="text-orange-500 font-mono font-bold">{formatCurrency(u.balance)}</span>
                    </div>
                    
                    <div className="flex gap-2">
                      <button 
                        onClick={() => setSelectedUser(u)}
                        className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-xs font-bold uppercase transition-all border border-zinc-700"
                      >
                        Manage Balance
                      </button>
                      {u.role !== 'admin' && (
                        <button 
                          onClick={() => handleBanUser(u.uid, u.isBanned || false)}
                          className={`px-4 py-2 rounded-xl text-xs font-bold uppercase transition-all ${
                            u.isBanned 
                              ? "bg-emerald-600 hover:bg-emerald-700 text-white" 
                              : "bg-red-600 hover:bg-red-700 text-white"
                          }`}
                        >
                          {u.isBanned ? "Unban" : "Ban"}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}
    </motion.div>
  </AnimatePresence>

  {/* Withdrawal Details Modal */}
  <AnimatePresence>
    {selectedWithdrawal && (
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-zinc-950/80 backdrop-blur-sm"
        onClick={() => setSelectedWithdrawal(null)}
      >
        <motion.div 
          initial={{ scale: 0.9, y: 20 }}
          animate={{ scale: 1, y: 0 }}
          exit={{ scale: 0.9, y: 20 }}
          className="bg-zinc-900 border border-zinc-800 rounded-3xl p-8 max-w-md w-full space-y-8 shadow-2xl"
          onClick={e => e.stopPropagation()}
        >
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-red-600/20 rounded-2xl flex items-center justify-center border border-red-600/30">
                <Wallet className="w-6 h-6 text-red-500" />
              </div>
              <div>
                <h2 className="text-xl font-black text-white uppercase italic tracking-tight">Withdrawal Details</h2>
                <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest">Payment Processing</p>
              </div>
            </div>
            <button onClick={() => setSelectedWithdrawal(null)} className="p-2 hover:bg-zinc-800 rounded-full transition-colors">
              <X className="w-6 h-6 text-zinc-500" />
            </button>
          </div>

          <div className="space-y-6">
            <div className="bg-zinc-950 p-6 rounded-2xl border border-zinc-800 space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">User</span>
                <span className="text-white font-bold">{selectedWithdrawal.userDisplayName}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Amount</span>
                <span className="text-2xl font-mono font-black text-red-500">{formatCurrency(selectedWithdrawal.amount)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Method</span>
                <span className="text-white font-bold uppercase">{selectedWithdrawal.method}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Date</span>
                <span className="text-zinc-400 text-xs">{format(new Date(selectedWithdrawal.createdAt), 'MMMM d, yyyy h:mm a')}</span>
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest flex justify-between">
                  Receiver Number
                  <button 
                    onClick={() => copyToClipboard(selectedWithdrawal.receiverNumber)}
                    className="text-orange-500 hover:text-orange-400 flex items-center gap-1 transition-colors"
                  >
                    <Copy className="w-3 h-3" />
                    Copy
                  </button>
                </label>
                <div className="bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white font-mono text-lg">
                  {selectedWithdrawal.receiverNumber}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-4">
            <button 
              onClick={() => {
                handleWithdrawalAction(selectedWithdrawal, 'rejected');
                setSelectedWithdrawal(null);
              }}
              className="w-full bg-zinc-800 hover:bg-red-900/30 text-zinc-400 hover:text-red-500 py-4 rounded-2xl font-bold uppercase tracking-widest transition-all"
            >
              Reject
            </button>
            <button 
              onClick={() => {
                handleWithdrawalAction(selectedWithdrawal, 'approved');
                setSelectedWithdrawal(null);
              }}
              className="w-full bg-red-600 hover:bg-red-700 text-white py-4 rounded-2xl font-bold uppercase tracking-widest transition-all shadow-lg shadow-red-600/20"
            >
              Approve
            </button>
          </div>
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>
  <AnimatePresence>
    {selectedDeposit && (
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-zinc-950/80 backdrop-blur-sm"
        onClick={() => setSelectedDeposit(null)}
      >
        <motion.div 
          initial={{ scale: 0.9, y: 20 }}
          animate={{ scale: 1, y: 0 }}
          exit={{ scale: 0.9, y: 20 }}
          className="bg-zinc-900 border border-zinc-800 rounded-3xl p-8 max-w-md w-full space-y-8 shadow-2xl"
          onClick={e => e.stopPropagation()}
        >
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-orange-600/20 rounded-2xl flex items-center justify-center border border-orange-600/30">
                <Wallet className="w-6 h-6 text-orange-500" />
              </div>
              <div>
                <h2 className="text-xl font-black text-white uppercase italic tracking-tight">Deposit Details</h2>
                <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest">Transaction Verification</p>
              </div>
            </div>
            <button onClick={() => setSelectedDeposit(null)} className="p-2 hover:bg-zinc-800 rounded-full transition-colors">
              <X className="w-6 h-6 text-zinc-500" />
            </button>
          </div>

          <div className="space-y-6">
            <div className="bg-zinc-950 p-6 rounded-2xl border border-zinc-800 space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">User</span>
                <span className="text-white font-bold">{selectedDeposit.userDisplayName}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Amount</span>
                <span className="text-2xl font-mono font-black text-orange-500">{formatCurrency(selectedDeposit.amount)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Method</span>
                <span className="text-white font-bold uppercase">{selectedDeposit.method}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Date</span>
                <span className="text-zinc-400 text-xs">{format(new Date(selectedDeposit.createdAt), 'MMMM d, yyyy h:mm a')}</span>
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest flex justify-between">
                  Sender Number
                  <button 
                    onClick={() => copyToClipboard(selectedDeposit.senderNumber)}
                    className="text-orange-500 hover:text-orange-400 flex items-center gap-1 transition-colors"
                  >
                    <Copy className="w-3 h-3" />
                    Copy
                  </button>
                </label>
                <div className="bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white font-mono text-lg">
                  {selectedDeposit.senderNumber}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest flex justify-between">
                  Transaction ID
                  <button 
                    onClick={() => copyToClipboard(selectedDeposit.transactionId)}
                    className="text-orange-500 hover:text-orange-400 flex items-center gap-1 transition-colors"
                  >
                    <Copy className="w-3 h-3" />
                    Copy
                  </button>
                </label>
                <div className="bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white font-mono text-lg break-all">
                  {selectedDeposit.transactionId}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-4">
            <button 
              onClick={() => {
                handleDepositAction(selectedDeposit, 'rejected');
                setSelectedDeposit(null);
              }}
              className="w-full bg-zinc-800 hover:bg-red-900/30 text-zinc-400 hover:text-red-500 py-4 rounded-2xl font-bold uppercase tracking-widest transition-all"
            >
              Reject
            </button>
            <button 
              onClick={() => {
                handleDepositAction(selectedDeposit, 'approved');
                setSelectedDeposit(null);
              }}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-4 rounded-2xl font-bold uppercase tracking-widest transition-all shadow-lg shadow-emerald-600/20"
            >
              Approve
            </button>
          </div>
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>
  <AnimatePresence>
    {selectedUser && (
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
        onClick={() => setSelectedUser(null)}
      >
        <motion.div 
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.9, opacity: 0 }}
          className="bg-zinc-900 border border-zinc-800 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl"
          onClick={e => e.stopPropagation()}
        >
          <div className="p-6 border-b border-zinc-800 flex justify-between items-center bg-zinc-900/50">
            <div>
              <h3 className="text-xl font-black text-white uppercase italic tracking-tighter">Manage Balance</h3>
              <p className="text-xs text-zinc-500 uppercase font-bold tracking-widest">{selectedUser.displayName}</p>
            </div>
            <button 
              onClick={() => setSelectedUser(null)}
              className="p-2 hover:bg-zinc-800 rounded-full transition-colors"
            >
              <X className="w-5 h-5 text-zinc-400" />
            </button>
          </div>
          
          <div className="p-6 space-y-6">
            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 flex justify-between items-center">
              <span className="text-xs text-zinc-500 font-bold uppercase">Current Balance</span>
              <span className="text-xl font-black text-orange-500">{formatCurrency(selectedUser.balance)}</span>
            </div>

            <div className="space-y-4">
              <div className="flex gap-2 p-1 bg-zinc-950 border border-zinc-800 rounded-xl">
                <button 
                  onClick={() => setBalanceAction('add')}
                  className={`flex-1 py-2 rounded-lg text-xs font-bold uppercase transition-all ${balanceAction === 'add' ? 'bg-emerald-600 text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
                >
                  Add Money
                </button>
                <button 
                  onClick={() => setBalanceAction('subtract')}
                  className={`flex-1 py-2 rounded-lg text-xs font-bold uppercase transition-all ${balanceAction === 'subtract' ? 'bg-red-600 text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
                >
                  Subtract Money
                </button>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest ml-1">Amount (BDT)</label>
                <input 
                  type="number" 
                  value={balanceAmount === 0 ? '' : balanceAmount}
                  onChange={(e) => setBalanceAmount(Number(e.target.value))}
                  placeholder="Enter amount"
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white font-bold focus:outline-none focus:border-orange-500"
                />
              </div>
            </div>

            <button 
              onClick={handleUpdateBalance}
              disabled={balanceAmount <= 0}
              className={`w-full py-4 rounded-2xl font-black uppercase tracking-widest transition-all shadow-lg active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed ${
                balanceAction === 'add' 
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20' 
                  : 'bg-red-600 hover:bg-red-700 text-white shadow-red-600/20'
              }`}
            >
              {balanceAction === 'add' ? 'Add to Balance' : 'Subtract from Balance'}
            </button>
          </div>
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>

      {showSMSModal.show && (
        <SMSParserModal 
          onClose={() => setShowSMSModal({show: false, type: 'deposit'})}
          onProcess={handleProcessSMS}
          title={showSMSModal.type === 'deposit' ? 'Paste Deposit SMS' : 'Paste Withdrawal SMS'}
        />
      )}
      
      <Toast 
        message={toast.message}
        type={toast.type}
        isVisible={toast.show}
        onClose={() => setToast(prev => ({ ...prev, show: false }))}
      />

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm" onClick={() => setShowDeleteModal(false)}>
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl p-6 space-y-6" onClick={e => e.stopPropagation()}>
            <div className="text-center space-y-2">
              <h3 className="text-xl font-black text-white uppercase italic tracking-tighter">Delete Tournament?</h3>
              <p className="text-xs text-zinc-500 font-bold uppercase tracking-widest">This action cannot be undone</p>
            </div>
            
            <div className="flex gap-3">
              <button 
                onClick={() => setShowDeleteModal(false)}
                className="flex-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 py-3 rounded-xl text-xs font-bold uppercase transition-all"
              >
                Cancel
              </button>
              <button 
                onClick={executeDelete}
                className="flex-1 bg-red-600 hover:bg-red-700 text-white py-3 rounded-xl text-xs font-bold uppercase transition-all shadow-lg shadow-red-600/20"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Generic Confirmation Modal */}
      {confirmModal.show && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm" onClick={() => setConfirmModal(prev => ({ ...prev, show: false }))}>
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl p-6 space-y-6" onClick={e => e.stopPropagation()}>
            <div className="text-center space-y-2">
              <h3 className="text-xl font-black text-white uppercase italic tracking-tighter">{confirmModal.title}</h3>
              <p className="text-xs text-zinc-500 font-bold uppercase tracking-widest">{confirmModal.message}</p>
            </div>
            
            <div className="flex gap-3">
              <button 
                onClick={() => setConfirmModal(prev => ({ ...prev, show: false }))}
                className="flex-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 py-3 rounded-xl text-xs font-bold uppercase transition-all"
              >
                Cancel
              </button>
              <button 
                onClick={() => {
                  confirmModal.onConfirm();
                  setConfirmModal(prev => ({ ...prev, show: false }));
                }}
                className={`flex-1 py-3 rounded-xl text-xs font-bold uppercase transition-all shadow-lg ${
                  confirmModal.isDestructive 
                    ? "bg-red-600 hover:bg-red-700 text-white shadow-red-600/20" 
                    : "bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20"
                }`}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  </div>
</div>
    );
  };

const PlayerList = ({ tournamentId }: { tournamentId: string }) => {
  const [players, setPlayers] = useState<Registration[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(collection(db, 'registrations'), where('tournamentId', '==', tournamentId));
    const unsub = onSnapshot(q, (snap) => {
      setPlayers(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Registration)));
      setLoading(false);
    });
    return unsub;
  }, [tournamentId]);

  if (loading) return <div className="text-[10px] text-zinc-700 uppercase font-bold animate-pulse">Loading players...</div>;
  if (players.length === 0) return <div className="text-[10px] text-zinc-700 uppercase font-bold">No players registered.</div>;

  return (
    <div className="grid grid-cols-1 gap-2">
      {players.map((p, i) => (
        <div key={p.id} className="flex items-center justify-between bg-zinc-950/50 p-3 rounded-xl border border-zinc-800/50">
          <div className="flex items-center gap-3">
            <span className="text-[10px] font-black text-zinc-700 w-4">{i + 1}</span>
            <div>
              <span className="text-xs font-bold text-zinc-300 block">{p.userDisplayName}</span>
              <span className="text-[9px] text-zinc-600 font-mono uppercase">FF ID: {p.freeFireId} | IGN: {p.inGameName}</span>
            </div>
          </div>
          <div className="text-right flex flex-col items-end gap-1">
            <span className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded ${
              p.winnerStatus === 'win' ? 'bg-emerald-500/10 text-emerald-500' :
              p.winnerStatus === 'loss' ? 'bg-red-500/10 text-red-500' :
              'bg-zinc-800 text-zinc-600'
            }`}>
              {p.winnerStatus || 'Pending'}
            </span>
            {(p.kills !== undefined || p.winnings !== undefined) && (
              <div className="flex gap-2 text-[9px] font-bold">
                <span className="text-zinc-500">K: <span className="text-white">{p.kills || 0}</span></span>
                <span className="text-zinc-500">W: <span className="text-orange-500">{p.winnings || 0} BDT</span></span>
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};

const RegistrationRow = ({ 
  reg, 
  onUpdateKills, 
  onUpdateWinnerStatus, 
  onDelete, 
  onUpdateWinnings, 
  onDistributePrize, 
  showError,
  formatCurrency,
  requestConfirm
}: {
  reg: Registration,
  onUpdateKills: (id: string, kills: number) => void,
  onUpdateWinnerStatus: (id: string, status: 'win' | 'loss') => void,
  onDelete: (id: string) => void,
  onUpdateWinnings: (id: string, winnings: number) => void,
  onDistributePrize: (reg: Registration, amount: number) => void,
  showError: (msg: string) => void,
  formatCurrency: (amount: number) => string,
  requestConfirm: (title: string, message: string, onConfirm: () => void, isDestructive?: boolean) => void
}) => {
  const [winningsInput, setWinningsInput] = useState(reg.winnings?.toString() || '0');

  // Sync local state with prop if prop changes (e.g. from external update)
  // But only if not currently editing? No, simple sync is safer for now, 
  // though it might conflict if typing while update comes in. 
  // Given real-time updates, we should be careful. 
  // For now, let's initialize once or use a key.
  // Actually, let's just use local state for the input value and update on blur.
  
  const handleBlur = () => {
    const val = Number(winningsInput);
    if (!isNaN(val) && val !== reg.winnings) {
      onUpdateWinnings(reg.id, val);
    }
  };

  return (
    <div className="bg-zinc-950 p-4 rounded-2xl border border-zinc-800 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <span className="text-sm font-bold text-white block">{reg.userDisplayName}</span>
            <div className="flex items-center gap-1.5 bg-zinc-900 border border-zinc-800 rounded-lg px-2 py-1">
              <span className="text-[9px] font-bold text-zinc-500 uppercase">Kills:</span>
              <select 
                value={reg.kills || 0}
                onChange={(e) => onUpdateKills(reg.id, Number(e.target.value))}
                className="bg-transparent text-orange-500 text-xs font-bold focus:outline-none cursor-pointer"
              >
                {Array.from({ length: 101 }, (_, i) => (
                  <option key={i} value={i} className="bg-zinc-950 text-white">{i}</option>
                ))}
              </select>
            </div>
          </div>
          <span className="text-[10px] text-zinc-500 font-mono uppercase">IGN: {reg.inGameName}</span>
        </div>
        <div className="flex items-center gap-2">
          <button 
            onClick={() => onUpdateWinnerStatus(reg.id, 'win')}
            className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase transition-all ${reg.winnerStatus === 'win' ? 'bg-emerald-600 text-white' : 'bg-zinc-800 text-zinc-500 hover:text-zinc-300'}`}
          >
            Win
          </button>
          <button 
            onClick={() => onUpdateWinnerStatus(reg.id, 'loss')}
            className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase transition-all ${reg.winnerStatus === 'loss' ? 'bg-red-600 text-white' : 'bg-zinc-800 text-zinc-500 hover:text-zinc-300'}`}
          >
            Loss
          </button>
          <button 
            onClick={() => {
              requestConfirm(
                "Delete Registration?",
                "Are you sure you want to delete this registration? This action cannot be undone.",
                () => onDelete(reg.id),
                true
              );
            }}
            className="bg-red-900/20 hover:bg-red-900/40 text-red-500 px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase border border-red-500/20 transition-all"
          >
            Delete
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3">
        <div className="space-y-1">
          <label className="text-[9px] font-bold text-zinc-600 uppercase tracking-widest ml-1">Winnings (BDT)</label>
          <div className="flex items-center gap-2">
            <input 
              type="number"
              value={winningsInput}
              onChange={(e) => setWinningsInput(e.target.value)}
              onBlur={handleBlur}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-white text-xs focus:outline-none focus:border-orange-500"
            />
          </div>
        </div>
      </div>

      {reg.winnerStatus === 'win' && (
        <button 
          onClick={() => {
            const amount = Number(winningsInput);
            if (amount > 0) {
              onDistributePrize(reg, amount);
            } else {
              showError(`Please set winnings amount for ${reg.userDisplayName} first!`);
            }
          }}
          className="w-full bg-orange-600 hover:bg-orange-700 text-white py-2 rounded-xl text-[10px] font-bold uppercase shadow-lg shadow-orange-600/20 transition-all"
        >
          Add to Wallet Balance
        </button>
      )}
    </div>
  );
};

const TournamentManagementCard = ({ tournament, onUpdate, onDelete, formatCurrency, apiKey, showError, showSuccess, requestConfirm }: { 
  tournament: Tournament, 
  onUpdate: (id: string, rid: string, rpass: string, rexpiry: string) => void,
  onDelete: (id: string) => void,
  formatCurrency: (amount: number) => string,
  apiKey?: string,
  showError: (msg: string) => void,
  showSuccess: (msg: string) => void,
  requestConfirm: (title: string, message: string, onConfirm: () => void, isDestructive?: boolean) => void
}) => {
  const [rid, setRid] = useState(tournament.roomId || '');
  const [rpass, setRpass] = useState(tournament.roomPassword || '');
  const [rexpiry, setRexpiry] = useState(tournament.roomExpiryTime || '');
  const [showAI, setShowAI] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [distributing, setDistributing] = useState(false);
  const [registrations, setRegistrations] = useState<Registration[]>([]);

  useEffect(() => {
    const q = query(collection(db, 'registrations'), where('tournamentId', '==', tournament.id));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setRegistrations(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Registration)));
    });
    return unsubscribe;
  }, [tournament.id]);

  const handleUpdateWinnerStatus = async (regId: string, status: 'win' | 'loss') => {
    try {
      await updateDoc(doc(db, 'registrations', regId), { winnerStatus: status });
      showSuccess(`Player marked as ${status.toUpperCase()}!`);
    } catch (error) {
      console.error(error);
      showError("Failed to update status");
    }
  };

  const handleUpdateKills = async (regId: string, kills: number) => {
    try {
      await updateDoc(doc(db, 'registrations', regId), { kills });
      showSuccess("Kills updated!");
    } catch (error) {
      console.error(error);
      showError("Failed to update kills");
    }
  };

  const handleUpdateWinnings = async (regId: string, winnings: number) => {
    try {
      await updateDoc(doc(db, 'registrations', regId), { winnings });
      showSuccess("Winnings updated!");
    } catch (error) {
      console.error(error);
      showError("Failed to update winnings");
    }
  };

  const handleCompleteTournament = async () => {
    requestConfirm(
      "Complete Tournament?",
      "Are you sure you want to mark this tournament as completed? This will move it to the Results section.",
      async () => {
        try {
          await updateDoc(doc(db, 'tournaments', tournament.id), { status: 'completed' });
          showSuccess("Tournament marked as completed!");
        } catch (error) {
          console.error(error);
          showError("Failed to complete tournament");
        }
      }
    );
  };

  const handleDeleteRegistration = async (regId: string) => {
    try {
      await deleteDoc(doc(db, 'registrations', regId));
      await updateDoc(doc(db, 'tournaments', tournament.id), {
        registeredCount: increment(-1)
      });
      showSuccess("Registration deleted!");
    } catch (error) {
      console.error(error);
      showError("Failed to delete registration");
    }
  };

  const handleDistributePrize = async (reg: Registration, amount: number) => {
    try {
      await updateDoc(doc(db, 'users', reg.userId), {
        balance: increment(amount),
        totalWon: increment(amount)
      });
      await addDoc(collection(db, 'winners'), {
        tournamentId: tournament.id,
        tournamentTitle: tournament.title,
        userId: reg.userId,
        userDisplayName: reg.userDisplayName,
        amount: amount,
        createdAt: new Date().toISOString()
      });
      showSuccess(`Prize of ${formatCurrency(amount)} distributed to ${reg.userDisplayName}!`);
    } catch (error) {
      console.error(error);
      showError("Failed to distribute prize");
    }
  };

  const handleSendRoomSMS = async () => {
    if (!rid || !rpass) {
      showError("Please set Room ID and Password first.");
      return;
    }
    
    requestConfirm(
      "Send Room Details via SMS?",
      `This will send the Room ID and Password to all ${registrations.length} registered players. Continue?`,
      async () => {
        try {
          const phoneNumbers: string[] = [];
          for (const reg of registrations) {
            const userDoc = await getDoc(doc(db, 'users', reg.userId));
            if (userDoc.exists()) {
              const userData = userDoc.data() as UserProfile;
              if (userData.phoneNumber) {
                phoneNumbers.push(userData.phoneNumber);
              }
            }
          }

          if (phoneNumbers.length > 0) {
            const message = `Match Room ID: ${rid}, Password: ${rpass}. Valid until: ${rexpiry || 'Match Start'}`;
            await fetch('/api/send-sms', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ phoneNumbers, message }),
            });
            showSuccess(`SMS sent to ${phoneNumbers.length} players!`);
          } else {
            showError("No valid phone numbers found for registered players.");
          }
        } catch (error) {
          console.error(error);
          showError("Failed to send SMS.");
        }
      }
    );
  };

  const handleAIDistribution = async () => {
    if (!apiKey) {
      showError("Please set Gemini API Key in Settings first.");
      return;
    }
    if (!aiPrompt.trim()) {
      showError("Please enter the distribution instructions.");
      return;
    }

    setDistributing(true);
    try {
      // 1. Fetch registrations for this tournament
      const q = query(collection(db, 'registrations'), where('tournamentId', '==', tournament.id));
      const snapshot = await getDocs(q);
      const registrations = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Registration));

      if (registrations.length === 0) {
        showError("No players registered for this tournament.");
        setDistributing(false);
        return;
      }

      // 2. Call Gemini AI to parse the prompt
      const ai = new GoogleGenAI({ apiKey });
      const prompt = `
        You are an AI assistant for a gaming tournament app. 
        The admin wants to distribute prizes based on the following instruction: "${aiPrompt}"
        
        Here is the list of registered players (Free Fire IDs):
        ${registrations.map(r => r.freeFireId).join(', ')}

        Match the Free Fire IDs from the admin's instruction to the registered players.
        Return a JSON array of objects, where each object has:
        - "freeFireId": the exact Free Fire ID of the winner.
        - "amount": the amount of money to reward them (number).
      `;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                freeFireId: { type: Type.STRING },
                amount: { type: Type.NUMBER }
              },
              required: ["freeFireId", "amount"]
            }
          }
        }
      });

      const resultText = response.text;
      if (!resultText) throw new Error("Empty response from AI");
      
      const distributionPlan: { freeFireId: string, amount: number }[] = JSON.parse(resultText);

      if (distributionPlan.length === 0) {
        showError("AI could not find any matching players or amounts from your instruction.");
        setDistributing(false);
        return;
      }

      // 3. Process the distribution
      let successCount = 0;
      for (const plan of distributionPlan) {
        const reg = registrations.find(r => r.freeFireId.toLowerCase() === plan.freeFireId.toLowerCase());
        if (reg) {
          await updateDoc(doc(db, 'users', reg.userId), {
            balance: increment(plan.amount),
            totalWon: increment(plan.amount)
          });
          // Store winner info
          await addDoc(collection(db, 'winners'), {
            tournamentId: tournament.id,
            tournamentTitle: tournament.title,
            userId: reg.userId,
            userDisplayName: reg.userDisplayName,
            amount: plan.amount,
            createdAt: new Date().toISOString()
          });
          successCount++;
        }
      }

      // 4. Mark tournament as completed
      await updateDoc(doc(db, 'tournaments', tournament.id), {
        status: 'completed'
      });

      showSuccess(`Successfully distributed prizes to ${successCount} players! Tournament marked as completed.`);
      setShowAI(false);
      setAiPrompt('');
    } catch (error) {
      console.error("AI Distribution failed:", error);
      showError("Failed to distribute prizes. Please check the instruction and try again.");
    } finally {
      setDistributing(false);
    }
  };

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 space-y-4">
      <div className="flex justify-between items-start">
        <div>
              <div className="flex items-center gap-2">
                <h3 className="text-white font-bold">{tournament.title}</h3>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                  tournament.status === 'completed' ? 'bg-emerald-500/20 text-emerald-500' :
                  tournament.status === 'ongoing' ? 'bg-blue-500/20 text-blue-500' :
                  'bg-orange-500/20 text-orange-500'
                }`}>
                  {tournament.status}
                </span>
                <span className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-400 text-[10px] font-bold uppercase">
                  {registrations.length} / {tournament.maxPlayers} Joined
                </span>
              </div>
          <p className="text-xs text-zinc-500 uppercase font-bold tracking-widest mt-1">
            {tournament.mode} • {tournament.teamSize} • {tournament.map} • {format(new Date(tournament.startTime), 'MMM d, h:mm a')}
          </p>
        </div>
        <span className="text-orange-500 font-mono font-bold text-sm">
          {formatCurrency(tournament.entryFee)}
          {tournament.mode === 'BR Rank' && (
            <div className="text-[9px] text-zinc-600 text-right mt-1 space-y-0.5">
              {tournament.prize1 && <div>1st: {formatCurrency(tournament.prize1)}</div>}
              {tournament.prize2 && <div>2nd: {formatCurrency(tournament.prize2)}</div>}
              {tournament.prize3 && <div>3rd: {formatCurrency(tournament.prize3)}</div>}
            </div>
          )}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1">
          <label className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest ml-1">Room ID</label>
          <input 
            type="text" 
            value={rid}
            onChange={(e) => setRid(e.target.value)}
            placeholder="Not set"
            className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2 text-white text-sm focus:outline-none focus:border-orange-500"
          />
        </div>
        <div className="space-y-1">
          <label className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest ml-1">Room Password</label>
          <input 
            type="text" 
            value={rpass}
            onChange={(e) => setRpass(e.target.value)}
            placeholder="Not set"
            className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2 text-white text-sm focus:outline-none focus:border-orange-500"
          />
        </div>
        <div className="space-y-1 md:col-span-2">
          <label className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest ml-1">Room Validity Time (e.g., 10:30 PM)</label>
          <input 
            type="text" 
            value={rexpiry}
            onChange={(e) => setRexpiry(e.target.value)}
            placeholder="e.g., Valid until 10:30 PM"
            className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2 text-white text-sm focus:outline-none focus:border-orange-500"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button 
          onClick={() => onUpdate(tournament.id, rid, rpass, rexpiry)}
          className="flex-1 bg-zinc-800 hover:bg-zinc-700 text-white py-2 rounded-xl text-xs font-bold uppercase transition-all border border-zinc-700"
        >
          Save Details
        </button>
        <button 
          onClick={handleSendRoomSMS}
          className="flex-1 bg-orange-600 hover:bg-orange-700 text-white py-2 rounded-xl text-xs font-bold uppercase transition-all shadow-lg shadow-orange-600/20 flex items-center justify-center gap-2"
        >
          <Smartphone className="w-3 h-3" />
          Send SMS
        </button>
        <button 
          onClick={() => {
            setRid('');
            setRpass('');
            setRexpiry('');
            onUpdate(tournament.id, '', '', '');
          }}
          className="bg-zinc-800 hover:bg-red-900/40 text-zinc-400 hover:text-red-400 px-4 py-2 rounded-xl text-xs font-bold uppercase transition-all border border-zinc-700"
        >
          Clear
        </button>
        <button 
          onClick={() => onDelete(tournament.id)}
          className="bg-red-900/20 hover:bg-red-900/40 text-red-400 px-4 py-2 rounded-xl text-xs font-bold uppercase transition-all border border-red-500/20"
        >
          Delete
        </button>
        {tournament.status !== 'completed' && (
          <button 
            onClick={handleCompleteTournament}
            className="bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 px-4 py-2 rounded-xl text-xs font-bold uppercase transition-all border border-emerald-500/20"
          >
            Complete Match
          </button>
        )}
      </div>

      {showAI && tournament.status !== 'completed' && (
        <div className="mt-4 p-4 bg-indigo-950/30 border border-indigo-500/20 rounded-2xl space-y-3">
          <div className="flex items-center gap-2 text-indigo-400 mb-2">
            <Sparkles className="w-4 h-4" />
            <span className="text-xs font-bold uppercase tracking-widest">AI Prize Distribution</span>
          </div>
          <textarea 
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            placeholder="e.g., Give 500 to Ninja99 and 300 to ProGamer"
            rows={2}
            className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-indigo-500 text-sm"
          />
          <button 
            onClick={handleAIDistribution}
            disabled={distributing}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-3 rounded-xl text-xs font-bold uppercase transition-all shadow-lg shadow-indigo-600/20"
          >
            {distributing ? 'Processing with AI...' : 'Distribute Prizes & Complete'}
          </button>
        </div>
      )}

      <div className="mt-6 space-y-4">
        <h4 className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Players & Results Management</h4>
        {registrations.map(reg => (
          <RegistrationRow
            key={reg.id}
            reg={reg}
            onUpdateKills={handleUpdateKills}
            onUpdateWinnerStatus={handleUpdateWinnerStatus}
            onDelete={handleDeleteRegistration}
            onUpdateWinnings={handleUpdateWinnings}
            onDistributePrize={handleDistributePrize}
            showError={showError}
            formatCurrency={formatCurrency}
            requestConfirm={requestConfirm}
          />
        ))}
      </div>
    </div>
  );
};

export default AdminPanel;

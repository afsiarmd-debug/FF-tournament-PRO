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
  deleteField,
  runTransaction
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
  Globe,
  Zap,
  AlertCircle
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { TournamentManagementCard, RegistrationRow } from './TournamentManagementCard';
import { TournamentResultsManager } from './TournamentResultsManager';
import { PlayerList } from './PlayerList';
import { GoogleGenAI, Type } from '@google/genai';
import SMSParserModal from './SMSParserModal';
import Toast from './Toast';
import { motion, AnimatePresence } from 'motion/react';
import PlayerReports from './PlayerReports';
import { cn } from '../lib/utils';
import AIAssistant from './AIAssistant';
import DepositRequestsList from './DepositRequestsList';

// We need to pass handleFirestoreError as a prop or import it. 
// For now, I'll define a local version or assume it's passed.
interface AdminPanelProps {
  profile: UserProfile | null;
  settings: AppSettings | null;
  handleFirestoreError: (error: unknown, operationType: OperationType, path: string | null) => void;
  formatCurrency: (amount: number) => string;
}

import { ImagePicker } from './common/ImagePicker';

const AdminPanel = ({ profile, settings, handleFirestoreError, formatCurrency }: AdminPanelProps) => {
  const navigate = useNavigate();

  useEffect(() => {
    if (!auth.currentUser) {
      navigate('/auth');
    } else if (profile && profile.role !== 'admin') {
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
  const [prize4, setPrize4] = useState(0);
  const [prize5, setPrize5] = useState(0);
  const [prize6, setPrize6] = useState(0);
  const [prize7, setPrize7] = useState(0);
  const [winnerPrize, setWinnerPrize] = useState(0);
  const [startTime, setStartTime] = useState('');
  const [maxPlayers, setMaxPlayers] = useState(48);
  const [map, setMap] = useState('Bermuda');
  const [mode, setMode] = useState('BR MATCH');
  const [tournamentCategory, setTournamentCategory] = useState('BR MATCH');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [teamSize, setTeamSize] = useState<'Solo' | 'Duo' | 'Squad'>('Solo');
  const [allowSoloEntry, setAllowSoloEntry] = useState(false);
  const [perKill, setPerKill] = useState(0);
  const [rules, setRules] = useState('1. No hacking\n2. No teaming\n3. Respect all players');
  const [roomId, setRoomId] = useState('');
  const [roomPassword, setRoomPassword] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [creating, setCreating] = useState(false);

  const BR_MAPS = ['Bermuda', 'Purgatory', 'Kalahari', 'Alpine', 'NeXTerra', 'Random Map'];
  const CS_MAPS = ['Bermuda', 'Purgatory', 'Kalahari', 'Random Map'];
  const LONE_WOLF_MAPS = ['Iron Cage', 'Ice Ground', 'Screaming Tower'];

  useEffect(() => {
    setTournamentCategory(mode);
  }, [mode]);

  useEffect(() => {
    if (mode === 'Clash Squad' || mode === 'CS Rank') {
      setMap('Bermuda');
      setTeamSize('Squad');
    } else if (mode === 'CS 2 VS 2') {
      setMap('Bermuda');
      setTeamSize('Duo');
    } else if (mode === 'LONE WOLF') {
      setMap('Iron Cage');
      setTeamSize('Solo');
    } else if (mode === 'DUO BR RANK') {
      setMap('Bermuda');
      setTeamSize('Duo');
    } else {
      setMap('Bermuda');
      setTeamSize('Solo');
    }
  }, [mode]);
  const [deposits, setDeposits] = useState<DepositRequest[]>([]);
  const [depositRequestsV2, setDepositRequestsV2] = useState<DepositRequest[]>([]);
  const [combinedDepositRequests, setCombinedDepositRequests] = useState<DepositRequest[]>([]);

  useEffect(() => {
    setCombinedDepositRequests([...deposits, ...depositRequestsV2].sort((a,b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
  }, [deposits, depositRequestsV2]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [historyTournaments, setHistoryTournaments] = useState<Tournament[]>([]);
  const [activeTab, setActiveTab] = useState<'tournaments' | 'deposits' | 'depositRequests' | 'withdrawals' | 'manage' | 'settings' | 'users' | 'newUsers' | 'history' | 'pool' | 'reports' | 'registrations' | 'resultsManagement'>('manage');
  const [allRegistrations, setAllRegistrations] = useState<Registration[]>([]);
  const [regSearchTerm, setRegSearchTerm] = useState('');
  const [pool, setPool] = useState<any[]>([]);
  const [showSMSModal, setShowSMSModal] = useState<{show: boolean, type: 'deposit' | 'withdrawal'}>({show: false, type: 'deposit'});
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [newUsers, setNewUsers] = useState<UserProfile[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [selectedDeposit, setSelectedDeposit] = useState<DepositRequest | null>(null);
  const [selectedWithdrawal, setSelectedWithdrawal] = useState<WithdrawalRequest | null>(null);
  const [balanceAmount, setBalanceAmount] = useState(0);
  const [balanceAction, setBalanceAction] = useState<'add' | 'subtract' | 'set'>('add');
  
  // Generic Confirmation Modal State
  const [confirmModal, setConfirmModal] = useState<{
    show: boolean;
    title: string;
    message: string;
    onConfirm: () => void | Promise<void>;
    isDestructive?: boolean;
  }>({ show: false, title: '', message: '', onConfirm: () => {}, isDestructive: false });

  const requestConfirm = (title: string, message: string, onConfirm: () => void, isDestructive = false) => {
    setConfirmModal({ show: true, title, message, onConfirm, isDestructive });
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
    showSuccess("Copied to clipboard!");
  };

  useEffect(() => {
    if (profile?.role !== 'admin' || !auth.currentUser) return;
    
    // Always listen to registrations
    const qR = query(collection(db, 'registrations'), orderBy('registeredAt', 'desc'));
    const unsubR = onSnapshot(qR, (snapshot) => {
      setAllRegistrations(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Registration)));
    }, (error) => {
      console.error("Global registrations listener error:", error);
    });

    if (activeTab === 'users') {
      const qU = query(collection(db, 'users'), orderBy('createdAt', 'desc'));
      const unsubU = onSnapshot(qU, (snapshot) => {
        setUsers(snapshot.docs.map(doc => ({ uid: doc.id, ...doc.data() } as UserProfile)));
      }, (error) => {
        console.error("Users list listener error:", error);
      });
      return () => { unsubR(); unsubU(); };
    }

    if (activeTab === 'newUsers') {
      const twentyFourHoursAgo = new Date();
      twentyFourHoursAgo.setHours(twentyFourHoursAgo.getHours() - 24);
      const qU = query(collection(db, 'users'), where('createdAt', '>=', twentyFourHoursAgo.toISOString()), orderBy('createdAt', 'desc'));
      const unsubU = onSnapshot(qU, (snapshot) => {
        setNewUsers(snapshot.docs.map(doc => ({ uid: doc.id, ...doc.data() } as UserProfile)));
      }, (error) => {
        console.error("New users list listener error:", error);
      });
      return () => { unsubR(); unsubU(); };
    }

    if (activeTab === 'pool') {
      const qP = query(collection(db, 'receivedTransactions'), orderBy('createdAt', 'desc'));
      const unsubP = onSnapshot(qP, (snapshot) => {
        setPool(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      }, (error) => {
        console.error("Pool listener error:", error);
      });
      return () => { unsubR(); unsubP(); };
    }
    
    return () => unsubR();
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
    if (!selectedUser || balanceAmount < 0) return;
    
    try {
      if (balanceAction === 'set') {
        await updateDoc(doc(db, 'users', selectedUser.uid), {
          balance: balanceAmount
        });
        showSuccess(`Successfully set ${selectedUser.displayName}'s balance to ${formatCurrency(balanceAmount)}.`);
      } else {
        const amount = balanceAction === 'add' ? balanceAmount : -balanceAmount;
        await updateDoc(doc(db, 'users', selectedUser.uid), {
          balance: increment(amount)
        });
        showSuccess(`Successfully ${balanceAction === 'add' ? 'added' : 'subtracted'} ${formatCurrency(balanceAmount)} ${balanceAction === 'add' ? 'to' : 'from'} ${selectedUser.displayName}'s balance.`);
      }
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
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [appName, setAppName] = useState('');
  const [heroBannerUrl, setHeroBannerUrl] = useState('');
  const [categoryIconUrl, setCategoryIconUrl] = useState('');
  const [imgbbKey, setImgbbKey] = useState('');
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
      setMaintenanceMode(settings.maintenanceMode || false);
      setMaintenanceMessage(settings.maintenanceMessage || 'The tournament system is currently being fixed. Please wait for a few hours.');
      setLogoUrl(settings.logoUrl || '');
      setAppName(settings.appName || 'FF TOURNAMENT');
      setHeroBannerUrl(settings.heroBannerUrl || '');
      setCategoryIconUrl(settings.categoryIconUrl || '');
      setImgbbKey(settings.imgbbApiKey || '');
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
            try {
              await fetch('/api/forward-transaction', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ transaction: { ...tx, source: 'SMS' } })
              });
            } catch (err) {
              console.error('Forwarding failed:', err);
            }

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
        try {
          await fetch('/api/forward-transaction', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ transaction: { ...data, source: 'SMS' } })
          });
        } catch (err) {
          console.error('Forwarding failed:', err);
        }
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
    
    const qD = query(collection(db, 'depositRequests'), orderBy('createdAt', 'desc'));
    const unsubD = onSnapshot(qD, (snapshot) => {
      setDeposits(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data(), collectionName: 'depositRequests' } as DepositRequest)));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'depositRequests (admin)');
    });

    const qDv2 = query(collection(db, 'depositRequestsV2'), orderBy('createdAt', 'desc'));
    const unsubDv2 = onSnapshot(qDv2, (snapshot) => {
      console.log("AdminPanel: Loaded depositRequestsV2 snapshot size:", snapshot.size);
      setDepositRequestsV2(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data(), collectionName: 'depositRequestsV2' } as DepositRequest)));
    }, (error) => {
      console.error("AdminPanel: depositRequestsV2 snapshot error:", error);
      handleFirestoreError(error, OperationType.LIST, 'depositRequestsV2 (admin)');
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

    return () => { unsubD(); unsubDv2(); unsubW(); unsubT(); };
  }, [profile]);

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
        prize4: Number(prize4),
        prize5: Number(prize5),
        prize6: Number(prize6),
        prize7: Number(prize7),
        winnerPrize: Number(winnerPrize),
        startTime: new Date(startTime).toISOString(),
        status: 'upcoming',
        maxPlayers: Number(maxPlayers),
        map,
        mode,
        tournamentCategory,
        thumbnailUrl,
        teamSize,
        allowSoloEntry,
        perKill: mode === 'BR MATCH' ? Number(perKill) : 0,
        rules,
        roomId,
        roomPassword,
        createdBy: profile.uid,
        createdAt: new Date().toISOString(),
        isActive: true,
        registeredCount: 0
      });
      showSuccess("Tournament created successfully!");
      setTitle(''); setDescription(''); setEntryFee(0); setPrizePool(0); 
      setPrize1(0); setPrize2(0); setPrize3(0);
      setPrize4(0); setPrize5(0); setPrize6(0); setPrize7(0);
      setWinnerPrize(0); setStartTime('');
      setRoomId(''); setRoomPassword('');
      setThumbnailUrl('');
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
        try {
          await fetch('/api/send-sms', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ phoneNumbers, message }),
          });
        } catch (err) {
          console.error('SMS sending failed:', err);
          // Don't show major error to user if only SMS fails after DB update succeeds
        }
      }

      showSuccess("Room details updated successfully!");
    } catch (error) {
      console.error(error);
      showError("Failed to update room details or send SMS");
    }
  };

  const handleDeleteTournament = async (tId: string) => {
    try {
      // Get the tournament details first to know the entry fee
      const tDoc = await getDoc(doc(db, 'tournaments', tId));
      if (!tDoc.exists()) throw new Error("Tournament not found");
      const tournament = tDoc.data() as Tournament;

      // 1. Get associated registrations
      const q = query(collection(db, 'registrations'), where('tournamentId', '==', tId));
      const snapshot = await getDocs(q);

      // 2. Refund each player using a transaction for consistency
      for (const docSnap of snapshot.docs) {
        const reg = { id: docSnap.id, ...docSnap.data() } as Registration;
        
        await runTransaction(db, async (transaction) => {
          const playerCount = reg.teammates && reg.teammates.length > 0 ? reg.teammates.length + 1 : 1;
          const refundAmount = tournament.entryFee * playerCount;

          // Refund user
          const userRef = doc(db, 'users', reg.userId);
          const userDoc = await transaction.get(userRef);

          // Delete registration
          transaction.delete(doc(db, 'registrations', reg.id));

          if (userDoc.exists()) {
            transaction.update(userRef, {
              balance: increment(refundAmount)
            });
          }

          // Add notification
          const notificationRef = doc(collection(db, 'notifications'));
          transaction.set(notificationRef, {
            userId: reg.userId,
            title: 'Tournament Cancelled',
            message: `The tournament ${tournament.title} has been cancelled/deleted by admin. ${tournament.entryFee * playerCount} refunded.`,
            type: 'warning',
            isRead: false,
            createdAt: new Date().toISOString()
          });
        });
      }

      // 3. Finally delete the tournament
      await deleteDoc(doc(db, 'tournaments', tId));
      
      showSuccess("Tournament deleted and all players refunded successfully!");
    } catch (error: any) {
      console.error(error);
      showError(`Failed to delete tournament: ${error.message}`);
    }
  };

  const renderDepositRequests = () => (
    <div className="space-y-4">
      <h2 className="text-xl font-black text-white">Deposit Requests</h2>
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="bg-zinc-800/50">
            <tr>
              <th className="p-4 uppercase tracking-widest text-zinc-400">User</th>
              <th className="p-4 uppercase tracking-widest text-zinc-400">Amount</th>
              <th className="p-4 uppercase tracking-widest text-zinc-400">Status</th>
              <th className="p-4 uppercase tracking-widest text-zinc-400">Action</th>
            </tr>
          </thead>
          <tbody>
            {combinedDepositRequests.map(req => (
              <tr key={req.id} className="border-t border-zinc-800 hover:bg-zinc-800/50 cursor-pointer" onClick={() => setSelectedDeposit(req)}>
                <td className="p-4 font-bold text-white">{req.userDisplayName}</td>
                <td className="p-4 text-orange-500 font-bold">{formatCurrency(req.amount)}</td>
                <td className="p-4">
                  <span className={cn("px-2 py-1 rounded text-[10px] font-bold uppercase", 
                    req.status === 'pending' ? 'bg-orange-500/20 text-orange-500' :
                    req.status === 'approved' ? 'bg-green-500/20 text-green-500' : 'bg-red-500/20 text-red-500')}>{req.status}</span>
                </td>
                <td className="p-4">
                  {req.status === 'pending' && (
                    <div className="flex gap-2">
                       <button onClick={(e) => { e.stopPropagation(); handleDepositAction(req, 'approved'); }} className="text-xs bg-green-600 hover:bg-green-700 px-3 py-1 rounded">Approve</button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {selectedDeposit && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
          <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-2xl w-full max-w-md">
            <h3 className="text-lg font-bold text-white mb-4">Request Details</h3>
            <div className="space-y-2 text-zinc-300">
              <p>User: <span className="text-white font-bold">{selectedDeposit.userDisplayName}</span></p>
              <p>Amount: <span className="text-orange-500 font-bold">{formatCurrency(selectedDeposit.amount)}</span></p>
              <p>Transaction ID: <span className="text-white font-bold">{selectedDeposit.transactionId}</span></p>
            </div>
            <button onClick={() => setSelectedDeposit(null)} className="mt-6 w-full bg-zinc-800 py-2 rounded-xl text-white font-bold">Close</button>
          </div>
        </div>
      )}
    </div>
  );

  const handleDepositAction = async (deposit: DepositRequest, status: 'approved' | 'rejected') => {
    console.log("handleDepositAction called", { deposit, status });
    try {
      const coll = deposit.collectionName || 'depositRequestsV2';
      const otherColl = coll === 'depositRequestsV2' ? 'depositRequests' : 'depositRequestsV2';
      console.log("Attempting update", { collection: coll, otherCollection: otherColl, id: deposit.id });
      let docRef = doc(db, coll, deposit.id);
      
      try {
        await updateDoc(docRef, { status });
        console.log("Update successful in primary collection");
      } catch (err: any) {
        console.log("Primary update failed, trying other collection", err.message);
        if (err.message.includes('No document to update') || err.message.includes('not found')) {
          docRef = doc(db, otherColl, deposit.id);
          await updateDoc(docRef, { status });
          console.log("Update successful in secondary collection");
        } else {
          throw err;
        }
      }
      
      if (status === 'approved') {
        const userDocRef = doc(db, 'users', deposit.userId);
        await updateDoc(userDocRef, {
          balance: increment(deposit.amount),
          totalDeposited: increment(deposit.amount)
        });
        console.log("User balance updated");
      }
      // Add notification for user
      await addDoc(collection(db, 'notifications'), {
        userId: deposit.userId,
        title: `Deposit ${status === 'approved' ? 'Approved' : 'Rejected'}`,
        message: `Your deposit request of ${formatCurrency(deposit.amount)} has been ${status}.`,
        type: status === 'approved' ? 'success' : 'error',
        isRead: false,
        createdAt: new Date().toISOString()
      });
      console.log("Notification added");
      showSuccess(`Deposit ${status} successfully!`);
      console.log("showSuccess called");
    } catch (error) {
      console.error(error);
      handleFirestoreError(error, OperationType.UPDATE, 'depositRequests');
      showError(`Failed to process deposit: ${error instanceof Error ? error.message : String(error)}`);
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
        maintenanceMode: maintenanceMode,
        maintenanceMessage: maintenanceMessage,
        logoUrl,
        appName,
        heroBannerUrl,
        categoryIconUrl,
        imgbbApiKey: (() => {
          let cleaned = imgbbKey.trim();
          if (cleaned.includes('key=')) {
            const m = cleaned.match(/[?&]key=([a-fA-F0-9]+)/);
            if (m && m[1]) return m[1];
          }
          return cleaned.replace(/['"\[\]`\s]/g, '');
        })(),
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
      {profile.role === 'admin' && (
        <AIAssistant profile={profile} settings={settings} formatCurrency={formatCurrency} />
      )}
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
                onClick={() => setActiveTab('registrations')}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold uppercase tracking-widest transition-all",
                  activeTab === 'registrations' ? "bg-red-600 text-white shadow-lg shadow-red-600/20" : "text-zinc-500 hover:text-white hover:bg-zinc-800"
                )}
              >
                <Users className="w-4 h-4" />
                Registrations
              </button>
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
                onClick={() => setActiveTab('resultsManagement')}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold uppercase tracking-widest transition-all",
                  activeTab === 'resultsManagement' ? "bg-purple-600 text-white shadow-lg shadow-purple-600/20" : "text-zinc-500 hover:text-white hover:bg-zinc-800"
                )}
              >
                <Trophy className="w-4 h-4" />
                Results Mgmt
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
                  Deposit History
                </div>
              </button>
              <button 
                onClick={() => setActiveTab('depositRequests')}
                className={cn(
                  "w-full flex items-center justify-between px-4 py-3 rounded-xl text-xs font-bold uppercase tracking-widest transition-all",
                  activeTab === 'depositRequests' ? "bg-orange-600 text-white shadow-lg shadow-orange-600/20" : "text-zinc-500 hover:text-white hover:bg-zinc-800"
                )}
              >
                <div className="flex items-center gap-3">
                  <Wallet className="w-4 h-4" />
                  Deposit Requests
                </div>
                {combinedDepositRequests.filter(d => d.status === 'pending').length > 0 && (
                  <span className="w-5 h-5 bg-red-500 text-white text-[10px] rounded-full flex items-center justify-center animate-pulse">
                    {combinedDepositRequests.filter(d => d.status === 'pending').length}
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
                onClick={() => setActiveTab('newUsers')}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold uppercase tracking-widest transition-all",
                  activeTab === 'newUsers' ? "bg-orange-600 text-white shadow-lg shadow-orange-600/20" : "text-zinc-500 hover:text-white hover:bg-zinc-800"
                )}
              >
                <Users className="w-4 h-4" />
                New Users
              </button>
              <button 
                onClick={() => setActiveTab('reports')}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold uppercase tracking-widest transition-all",
                  activeTab === 'reports' ? "bg-orange-600 text-white shadow-lg shadow-orange-600/20" : "text-zinc-500 hover:text-white hover:bg-zinc-800"
                )}
              >
                <AlertCircle className="w-4 h-4" />
                Reports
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
                    {['BR MATCH', 'BR RANK', 'BR SURVIVAL', 'CLASH SQUAD', 'CS 2 VS 2', 'LONE WOLF', 'DUO BR RANK', 'FREE MATCH'].map((m) => (
                      <button
                        key={m}
                        onClick={() => setMode(m)}
                        className={cn(
                          "px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all",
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
                        <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Tournament Mode</label>
                        <select 
                          value={mode}
                          onChange={(e) => setMode(e.target.value)}
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500"
                        >
                          <option value="BR MATCH">BR MATCH</option>
                          <option value="BR RANK">BR RANK</option>
                          <option value="BR SURVIVAL">BR SURVIVAL</option>
                          <option value="CLASH SQUAD">CLASH SQUAD</option>
                          <option value="CS 2 VS 2">CS 2 VS 2</option>
                          <option value="LONE WOLF">LONE WOLF</option>
                          <option value="DUO BR RANK">DUO BR RANK</option>
                          <option value="FREE MATCH">FREE MATCH</option>
                        </select>
                      </div>
                      
                      <div className="space-y-2">
                        <ImagePicker 
                          label="Tournament Thumbnail"
                          value={thumbnailUrl}
                          onChange={setThumbnailUrl}
                          apiKey={settings?.imgbbApiKey}
                          placeholder="Tournament Banner URL"
                          aspectRatio="video"
                        />
                      </div>
                      
                      <div className="space-y-2">
                        <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Title</label>
                        <input 
                          required
                          type="text" 
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                          placeholder="e.g., BR Grand Tournament"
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

                      {mode === 'BR RANK' ? (
                        <>
                          <div className="grid grid-cols-4 gap-4 md:col-span-2">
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
                            <div className="space-y-2">
                              <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">4th Prize</label>
                              <input 
                                type="number" 
                                value={prize4 === 0 ? '' : prize4}
                                onChange={(e) => setPrize4(e.target.value === '' ? 0 : Number(e.target.value))}
                                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2 text-white focus:outline-none focus:border-orange-500 text-sm"
                              />
                            </div>
                            <div className="space-y-2">
                              <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">5th Prize</label>
                              <input 
                                type="number" 
                                value={prize5 === 0 ? '' : prize5}
                                onChange={(e) => setPrize5(e.target.value === '' ? 0 : Number(e.target.value))}
                                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2 text-white focus:outline-none focus:border-orange-500 text-sm"
                              />
                            </div>
                            <div className="space-y-2">
                              <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">6th Prize</label>
                              <input 
                                type="number" 
                                value={prize6 === 0 ? '' : prize6}
                                onChange={(e) => setPrize6(e.target.value === '' ? 0 : Number(e.target.value))}
                                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2 text-white focus:outline-none focus:border-orange-500 text-sm"
                              />
                            </div>
                            <div className="space-y-2">
                              <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">7th Prize</label>
                              <input 
                                type="number" 
                                value={prize7 === 0 ? '' : prize7}
                                onChange={(e) => setPrize7(e.target.value === '' ? 0 : Number(e.target.value))}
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
                          {(mode.includes('CS') || mode === 'Clash Squad') ? (
                            CS_MAPS.map(m => <option key={m} value={m}>{m}</option>)
                          ) : mode === 'LONE WOLF' ? (
                            LONE_WOLF_MAPS.map(m => <option key={m} value={m}>{m}</option>)
                          ) : (
                            BR_MAPS.map(m => <option key={m} value={m}>{m}</option>)
                          )}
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

                      {teamSize !== 'Solo' && (
                        <div className="space-y-4 md:col-span-2 bg-zinc-950/30 p-4 rounded-xl border border-zinc-800/50">
                          <div className="flex items-center justify-between">
                            <div className="space-y-1">
                              <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block font-bold">Allow Solo/Individual Entry</label>
                              <p className="text-[10px] text-zinc-600">Users can register alone even in {teamSize} tournaments.</p>
                            </div>
                            <button 
                              type="button"
                              onClick={() => setAllowSoloEntry(!allowSoloEntry)}
                              className={cn(
                                "relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none",
                                allowSoloEntry ? "bg-orange-600" : "bg-zinc-800"
                              )}
                            >
                              <span className={cn(
                                "inline-block h-4 w-4 transform rounded-full bg-white transition-transform",
                                allowSoloEntry ? "translate-x-6" : "translate-x-1"
                              )} />
                            </button>
                          </div>
                        </div>
                      )}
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
      ) : activeTab === 'depositRequests' ? (
        <DepositRequestsList
          depositRequestsV2={combinedDepositRequests}
          formatCurrency={formatCurrency}
          showSuccess={showSuccess}
          showError={showError}
          handleFirestoreError={handleFirestoreError}
        />
      ) : activeTab === 'registrations' ? (
        <div className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
            <div className="space-y-1">
              <h2 className="text-3xl font-black text-white uppercase italic tracking-tight">Active <span className="text-red-600">Registrations</span></h2>
              <p className="text-zinc-500 font-medium font-bold uppercase text-[10px] tracking-widest">Manage and Cancel participants across all matches</p>
            </div>
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl px-4 py-2 flex items-center gap-3 w-full md:w-80">
              <Search className="w-4 h-4 text-zinc-500" />
              <input 
                type="text" 
                placeholder="Search Player ID or IGN..."
                className="bg-transparent border-none focus:outline-none text-white text-xs w-full"
                value={regSearchTerm}
                onChange={(e) => setRegSearchTerm(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4">
            {allRegistrations.filter(r => {
              const t = tournaments.find(tour => tour.id === r.tournamentId);
              const search = regSearchTerm.toLowerCase();
              return (
                r.userDisplayName?.toLowerCase().includes(search) || 
                r.freeFireId?.includes(search) ||
                r.inGameName?.toLowerCase().includes(search) ||
                t?.title?.toLowerCase().includes(search)
              );
            }).length === 0 ? (
              <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-12 text-center text-zinc-500 font-bold uppercase text-xs">
                No matching registrations found.
              </div>
            ) : (
              allRegistrations.filter(r => {
                const t = tournaments.find(tour => tour.id === r.tournamentId);
                const search = regSearchTerm.toLowerCase();
                return (
                  r.userDisplayName?.toLowerCase().includes(search) || 
                  r.freeFireId?.includes(search) ||
                  r.inGameName?.toLowerCase().includes(search) ||
                  t?.title?.toLowerCase().includes(search)
                );
              }).map(reg => (
                <div key={reg.id} className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6 hover:border-red-600/30 transition-all">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-zinc-950 rounded-2xl flex items-center justify-center border border-zinc-800 text-zinc-500">
                      <Shield className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-lg font-black text-white">{reg.userDisplayName}</span>
                        <span className="text-[10px] font-bold text-zinc-500 border border-zinc-800 px-2 py-0.5 rounded bg-zinc-950 uppercase">{reg.winnerStatus || 'PENDING'}</span>
                      </div>
                      <p className="text-[11px] text-zinc-400 font-bold uppercase tracking-widest mt-1">
                        Match: <span className="text-orange-500">{tournaments.find(t => t.id === reg.tournamentId)?.title || "Unknown Tournament"}</span>
                      </p>
                      <p className="text-[10px] text-zinc-500 font-medium uppercase mt-0.5">
                        IGN: <span className="text-white">{reg.inGameName}</span> | ID: <span className="text-zinc-300">{reg.freeFireId}</span>
                      </p>
                      <p className="text-[9px] text-zinc-600 font-medium">Joined: {format(new Date(reg.registeredAt || new Date()), 'MMM d, h:mm a')}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right hidden md:block">
                      <p className="text-[10px] text-zinc-600 font-bold uppercase">Match ID</p>
                      <p className="text-xs text-zinc-400 font-mono">{reg.tournamentId.slice(-6)}</p>
                    </div>
                    <button 
                      onClick={() => {
                        requestConfirm(
                          "Cancel Registration?", 
                          `Cancel ${reg.userDisplayName}'s registration? This will refund their entry fee.`,
                          async () => {
                            try {
                              const tDoc = await getDoc(doc(db, 'tournaments', reg.tournamentId));
                              if (!tDoc.exists()) throw new Error("Tournament not found");
                              const tData = tDoc.data() as Tournament;
                              
                              await runTransaction(db, async (transaction) => {
                                const playerCount = reg.teammates?.length ? reg.teammates.length + 1 : 1;
                                const refundAmount = tData.entryFee * playerCount;
                                
                                transaction.delete(doc(db, 'registrations', reg.id));
                                transaction.update(doc(db, 'users', reg.userId), {
                                  balance: increment(refundAmount)
                                });
                                transaction.update(doc(db, 'tournaments', reg.tournamentId), {
                                  registeredCount: increment(-1)
                                });
                                
                                const notifRef = doc(collection(db, 'notifications'));
                                transaction.set(notifRef, {
                                  userId: reg.userId,
                                  title: 'Registration Cancelled',
                                  message: `Registration for Match ID ${reg.tournamentId.slice(-6)} was cancelled by admin. ${formatCurrency(refundAmount)} refunded.`,
                                  type: 'warning',
                                  isRead: false,
                                  createdAt: new Date().toISOString()
                                });
                              });
                              showSuccess("Registration cancelled and refunded!");
                            } catch (err: any) {
                              showError(err.message || "Cancellation failed");
                            }
                          },
                          true
                        );
                      }}
                      className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all shadow-lg shadow-red-600/20"
                    >
                      <X className="w-4 h-4" />
                      ক্যানসেল করুন
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : activeTab === 'manage' ? (
        <div className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-1">
              <h2 className="text-3xl font-black text-white uppercase italic tracking-tight">Manage <span className="text-orange-600">Tournaments</span></h2>
              <p className="text-zinc-500 text-xs font-bold uppercase tracking-widest">Control center for all active matches</p>
            </div>
            <button 
              onClick={async () => {
                if (!confirm("This will recount all registrations for all tournaments in history. Continue?")) return;
                showSuccess("Syncing all tournaments...");
                try {
                  for (const t of historyTournaments) {
                    const q = query(collection(db, 'registrations'), where('tournamentId', '==', t.id), where('status', '==', 'confirmed'));
                    const snap = await getDocs(q);
                    if (t.registeredCount !== snap.size) {
                      await updateDoc(doc(db, 'tournaments', t.id), { registeredCount: snap.size });
                    }
                  }
                  showSuccess("All counts synced successfully!");
                } catch (error) {
                  console.error(error);
                  showError("Sync failed");
                }
              }}
              className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-xl text-xs font-bold uppercase tracking-widest transition-all shadow-lg shadow-blue-600/20"
            >
              Sync All Counts
            </button>
          </div>

          <div className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
            <h2 className="text-xl font-black text-white uppercase italic tracking-tight">Active Matches</h2>
            <div className="flex flex-wrap gap-2">
              <button 
                onClick={() => setSelectedCategory('ALL')}
                className={cn("px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest transition-all", 
                  selectedCategory === 'ALL' ? "bg-orange-600 text-white" : "bg-zinc-800 text-zinc-400 hover:bg-zinc-700")}
              >
                All
              </button>
              {Array.from(new Set(tournaments.map(t => t.mode || 'Other'))).sort().map(cat => (
                <button 
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={cn("px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest transition-all", 
                    selectedCategory === cat ? "bg-orange-600 text-white" : "bg-zinc-800 text-zinc-400 hover:bg-zinc-700")}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-8">
            {Object.entries(
              tournaments.reduce((acc, t) => {
                if (selectedCategory !== 'ALL' && t.mode !== selectedCategory) return acc;
                const category = t.mode || 'Other';
                if (!acc[category]) acc[category] = [];
                acc[category].push(t);
                return acc;
              }, {} as Record<string, Tournament[]>)
            ).sort((a,b) => a[0].localeCompare(b[0])).map(([category, tournamentList]) => (
              <div key={category} className="space-y-4">
                <h3 className="text-xl font-black text-white uppercase italic tracking-tight bg-zinc-900 border border-zinc-800 p-4 rounded-xl shadow-sm">
                  {category}
                </h3>
                <div className="space-y-4">
                  {tournamentList.map(t => (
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
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
        </div>
      ) : activeTab === 'resultsManagement' ? (
        <TournamentResultsManager 
          tournaments={historyTournaments.filter(t => t.status !== 'completed' || (t.completedAt && new Date(t.completedAt).getTime() > Date.now() - 12 * 60 * 60 * 1000))}
          registrations={allRegistrations}
          formatCurrency={formatCurrency}
          showSuccess={showSuccess}
          showError={showError}
          requestConfirm={requestConfirm}
        />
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
            <div className="space-y-4 md:col-span-2 bg-zinc-950/50 p-6 rounded-2xl border border-zinc-800/50">
              <div className="flex items-center gap-2 mb-4">
                <Sparkles className="w-4 h-4 text-orange-500" />
                <h4 className="text-xs font-black text-white uppercase italic tracking-tight">App Branding & Visuals</h4>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Application Name</label>
                  <input 
                    type="text" 
                    value={appName}
                    onChange={(e) => setAppName(e.target.value)}
                    placeholder="FF TOURNAMENT"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500 font-bold italic"
                  />
                </div>
                
                <ImagePicker 
                  label="App Logo"
                  value={logoUrl}
                  onChange={setLogoUrl}
                  apiKey={imgbbKey}
                  aspectRatio="square"
                />

                <ImagePicker 
                  label="Category Icon"
                  value={categoryIconUrl}
                  onChange={setCategoryIconUrl}
                  apiKey={imgbbKey}
                  aspectRatio="square"
                />

                <div className="space-y-3 bg-zinc-950/40 p-4 rounded-xl border border-zinc-800">
                  <div>
                    <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block mb-1">
                      ImgBB API Key (For Gallery Uploads)
                    </label>
                    <p className="text-[10px] text-zinc-400 leading-relaxed">
                      গ্যালারি থেকে ফটো আপলোড করার জন্য <a href="https://api.imgbb.com/" target="_blank" rel="noopener noreferrer" className="text-orange-500 underline hover:text-orange-400 font-bold">api.imgbb.com</a> থেকে ৩২ অক্ষরের একটি API Key নিয়ে এখানে দিন। (To upload photos from your gallery, get a free 32-character API Key from <a href="https://api.imgbb.com/" target="_blank" rel="noopener noreferrer" className="text-orange-500 underline hover:text-orange-400 font-mono">api.imgbb.com</a>)
                    </p>
                  </div>
                  <input 
                    type="password" 
                    value={imgbbKey}
                    onChange={(e) => {
                      let val = e.target.value.trim();
                      const keyMatch = val.match(/[a-fA-F0-9]{32}/);
                      if (keyMatch) {
                        // Automatically extract if it looks like a URL or has extra chars
                        if (val.length > 32 || val.includes('://') || val.includes('key=')) {
                          val = keyMatch[0];
                        }
                      }
                      setImgbbKey(val);
                    }}
                    placeholder="Enter ImgBB API Key"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500 font-mono text-xs"
                  />
                  
                  {/* API Key Format Helper Badge */}
                  {(() => {
                    if (!imgbbKey) {
                      return (
                        <div className="text-[10px] text-zinc-500 flex items-center gap-1.5 font-bold italic bg-zinc-900 px-3 py-1.5 rounded-lg w-fit">
                          <span className="w-2 h-2 rounded-full bg-zinc-600"></span>
                          API Key format checker: Empty key. Please add a key to upload images.
                        </div>
                      );
                    }
                    
                    let cleaned = imgbbKey.trim();
                    let isUrl = false;
                    if (cleaned.includes('key=')) {
                      isUrl = true;
                      const m = cleaned.match(/[?&]key=([a-fA-F0-9]+)/);
                      if (m && m[1]) cleaned = m[1];
                    } else if (cleaned.includes('api.imgbb.com') || cleaned.includes('://')) {
                      isUrl = true;
                    }
                    
                    cleaned = cleaned.replace(/['"\[\]`\s]/g, '');
                    const isHex32 = /^[a-fA-F0-9]{32}$/.test(cleaned);
                    
                    if (isUrl) {
                      return (
                        <div className={`text-[10px] space-y-1 p-2.5 rounded-lg border ${isHex32 ? 'bg-emerald-950/20 text-emerald-500 border-emerald-900/30' : 'bg-amber-950/20 text-amber-500 border-amber-900/30'}`}>
                          <p className="font-bold">{isHex32 ? '✅ Key Extracted Successfully' : '⚠️ Warning: You pasted a URL instead of just the key!'}</p>
                          {isHex32 ? (
                            <p className="text-[9px]">We found a valid 32-character key in your URL: <code className="bg-emerald-950/40 px-1 py-0.5 rounded text-white">{cleaned.substring(0, 6)}...{cleaned.substring(26)}</code>. Settings will use this key.</p>
                          ) : (
                            <p className="text-[9px]">Please go to <a href="https://api.imgbb.com/" target="_blank" rel="noopener noreferrer" className="underline font-bold">api.imgbb.com</a>, log in, copy only the 32-digit Key (under "Key" block, NOT the API endpoint URL).</p>
                          )}
                        </div>
                      );
                    }
                    
                    if (isHex32) {
                      return (
                        <div className="text-[10px] text-emerald-500 flex items-center gap-1.5 font-medium bg-emerald-950/20 border border-emerald-900/30 px-3 py-1.5 rounded-lg w-fit">
                          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                          🟢 API Key format looks fully valid (32-character Hex)
                        </div>
                      );
                    } else {
                      return (
                        <div className="text-[10px] space-y-1 bg-red-950/20 text-red-500 p-2.5 rounded-lg border border-red-900/30">
                          <p className="font-bold">❌ Format Invalid: Your key is {cleaned.length} characters.</p>
                          <p className="text-[9px]">An ImgBB API key must be exactly 32 letters (a-f) and numbers (0-9). Make sure you did not copy extra spaces or quotes.</p>
                        </div>
                      );
                    }
                  })()}
                </div>
                
                <div className="space-y-2 md:col-span-2">
                  <ImagePicker 
                    label="Hero Banner (Home Page)"
                    value={heroBannerUrl}
                    onChange={setHeroBannerUrl}
                    apiKey={imgbbKey}
                    aspectRatio="video"
                  />
                </div>
              </div>
            </div>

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

          <div className="space-y-4 md:col-span-2 bg-zinc-950/50 p-6 rounded-2xl border border-zinc-800/50">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-orange-500" />
                <h4 className="text-xs font-black text-white uppercase italic tracking-tight">Maintenance Mode</h4>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input 
                  type="checkbox" 
                  checked={maintenanceMode}
                  onChange={(e) => setMaintenanceMode(e.target.checked)}
                  className="sr-only peer" 
                />
                <div className="w-11 h-6 bg-zinc-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-zinc-400 after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-orange-600"></div>
              </label>
            </div>
            
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Maintenance Message</label>
              <textarea 
                value={maintenanceMessage}
                onChange={(e) => setMaintenanceMessage(e.target.value)}
                placeholder="The tournament system is currently being fixed. Please wait for a few hours."
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500"
              />
              <p className="text-[10px] text-zinc-600 italic">
                This message will be shown to all regular users when maintenance mode is active.
              </p>
            </div>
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
                <h2 className="text-3xl font-black text-white uppercase italic tracking-tight">Deposit <span className="text-orange-600">History</span></h2>
              </div>
              <p className="text-zinc-500 font-medium">View all user deposit requests.</p>
            </div>
          </div>

          <div className="space-y-8">
            <div className="space-y-4">
              <h3 className="text-lg font-black text-orange-500 uppercase tracking-tight italic">Pending Requests</h3>
              {combinedDepositRequests.filter(d => d.status === 'pending').length === 0 ? (
                <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 text-center text-zinc-600 font-bold uppercase text-xs">
                  No pending deposit requests.
                </div>
              ) : (
                combinedDepositRequests.filter(d => d.status === 'pending').map(dep => (
                  <div 
                    key={dep.id} 
                    className="bg-zinc-900 border border-orange-600/30 rounded-3xl p-6 flex flex-col md:flex-row justify-between items-center gap-6 group"
                  >
                    <div className="space-y-1 text-center md:text-left">
                      <div className="flex items-center gap-2">
                        <h3 
                          className="text-white font-bold text-lg cursor-pointer hover:text-orange-500 transition-colors"
                          onClick={() => setSelectedDeposit(dep)}
                        >{dep.userDisplayName}</h3>
                        <span className="px-2 py-1 rounded-lg text-[10px] font-black uppercase bg-orange-600/20 text-orange-500">PENDING</span>
                      </div>
                      <div className="flex flex-wrap justify-center md:justify-start gap-3 text-xs">
                        <span className="text-white font-mono font-bold">{formatCurrency(dep.amount)}</span>
                        <span className="text-zinc-500 uppercase">{dep.method}</span>
                        <span className="text-zinc-500">{format(new Date(dep.createdAt), 'MMM d, h:mm a')}</span>
                      </div>
                    </div>
                    <div className="flex gap-3">
                      <button 
                        onClick={() => handleDepositAction(dep, 'rejected')}
                        className="px-6 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-400 rounded-xl font-bold transition-all text-xs"
                      >
                        Reject
                      </button>
                      <button 
                        onClick={() => handleDepositAction(dep, 'approved')}
                        className="px-6 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl font-bold transition-all text-xs"
                      >
                        Approve
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-4">
              <h3 className="text-lg font-black text-emerald-500 uppercase tracking-tight italic">Approved Deposits</h3>
              {combinedDepositRequests.filter(d => d.status === 'approved').length === 0 ? (
                <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 text-center text-zinc-600 font-bold uppercase text-xs">
                  No approved deposits.
                </div>
              ) : (
                combinedDepositRequests.filter(d => d.status === 'approved').map(dep => (
                  <div 
                    key={dep.id} 
                    className="bg-zinc-900 border border-emerald-900/30 rounded-3xl p-6 flex flex-col md:flex-row justify-between items-center gap-6 group hover:border-emerald-700 transition-all"
                  >
                    <div className="space-y-1 text-center md:text-left">
                      <div className="flex items-center gap-2">
                        <h3 
                          className="text-white font-bold text-lg cursor-pointer hover:text-emerald-500 transition-colors"
                          onClick={() => setSelectedDeposit(dep)}
                        >{dep.userDisplayName}</h3>
                        <span className="px-2 py-1 rounded-lg text-[10px] font-black uppercase bg-emerald-600/20 text-emerald-500">APPROVED</span>
                      </div>
                      <div className="flex flex-wrap justify-center md:justify-start gap-3 text-xs">
                        <span className="text-white font-mono font-bold">{formatCurrency(dep.amount)}</span>
                        <span className="text-zinc-500 uppercase">{dep.method}</span>
                        <span className="text-zinc-500">{format(new Date(dep.createdAt), 'MMM d, h:mm a')}</span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-4">
              <h3 className="text-lg font-black text-red-500 uppercase tracking-tight italic">Rejected Deposits</h3>
              {combinedDepositRequests.filter(d => d.status === 'rejected').length === 0 ? (
                <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 text-center text-zinc-600 font-bold uppercase text-xs">
                  No rejected deposits.
                </div>
              ) : (
                combinedDepositRequests.filter(d => d.status === 'rejected').map(dep => (
                  <div 
                    key={dep.id} 
                    className="bg-zinc-900 border border-red-900/30 rounded-3xl p-6 flex flex-col md:flex-row justify-between items-center gap-6 group hover:border-red-700 transition-all"
                  >
                    <div className="space-y-1 text-center md:text-left">
                      <div className="flex items-center gap-2">
                        <h3 
                          className="text-white font-bold text-lg cursor-pointer hover:text-red-500 transition-colors"
                          onClick={() => setSelectedDeposit(dep)}
                        >{dep.userDisplayName}</h3>
                        <span className="px-2 py-1 rounded-lg text-[10px] font-black uppercase bg-red-600/20 text-red-500">REJECTED</span>
                      </div>
                      <div className="flex flex-wrap justify-center md:justify-start gap-3 text-xs">
                        <span className="text-white font-mono font-bold">{formatCurrency(dep.amount)}</span>
                        <span className="text-zinc-500 uppercase">{dep.method}</span>
                        <span className="text-zinc-500">{format(new Date(dep.createdAt), 'MMM d, h:mm a')}</span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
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
                      <PlayerList 
                        tournamentId={t.id} 
                        onCancelRegistration={async (reg) => {
                          requestConfirm(
                            "Cancel Registration?", 
                            `Cancel ${reg.userDisplayName}'s registration? This will refund their entry fee.`,
                            async () => {
                              try {
                                const tDoc = await getDoc(doc(db, 'tournaments', reg.tournamentId));
                                if (!tDoc.exists()) throw new Error("Tournament not found");
                                const tData = tDoc.data() as Tournament;
                                
                                await runTransaction(db, async (transaction) => {
                                  const playerCount = reg.teammates?.length ? reg.teammates.length + 1 : 1;
                                  const refundAmount = tData.entryFee * playerCount;
                                  
                                  transaction.delete(doc(db, 'registrations', reg.id));
                                  transaction.update(doc(db, 'users', reg.userId), {
                                    balance: increment(refundAmount)
                                  });
                                  transaction.update(doc(db, 'tournaments', reg.tournamentId), {
                                    registeredCount: increment(-1)
                                  });
                                  
                                  const notifRef = doc(collection(db, 'notifications'));
                                  transaction.set(notifRef, {
                                    userId: reg.userId,
                                    title: 'Registration Cancelled',
                                    message: `Registration for Match ID ${reg.tournamentId.slice(-6)} was cancelled by admin. ${formatCurrency(refundAmount)} refunded.`,
                                    type: 'warning',
                                    isRead: false,
                                    createdAt: new Date().toISOString()
                                  });
                                });
                                showSuccess("Registration cancelled and refunded!");
                              } catch (err: any) {
                                showError(err.message || "Cancellation failed");
                              }
                            },
                            true
                          );
                        }}
                      />
                    </div>
                  </details>
                </div>
              ))
            )}
          </div>
        </div>
      ) : activeTab === 'newUsers' ? (
        <div className="space-y-6">
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6">
            <input 
              type="text" 
              placeholder="Search new users by name, email or UID..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500"
            />
          </div>

          <div className="space-y-4">
            {newUsers.filter(u => u.displayName.toLowerCase().includes(searchTerm.toLowerCase()) || u.email.toLowerCase().includes(searchTerm.toLowerCase()) || u.uid.includes(searchTerm)).length === 0 ? (
              <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-12 text-center text-zinc-500">
                No new users found.
              </div>
            ) : (
              newUsers.filter(u => u.displayName.toLowerCase().includes(searchTerm.toLowerCase()) || u.email.toLowerCase().includes(searchTerm.toLowerCase()) || u.uid.includes(searchTerm)).map(u => (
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
                      <p className="text-[10px] text-zinc-500 mt-1">Joined: {new Date(u.createdAt).toLocaleString()}</p>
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
      ) : activeTab === 'reports' ? (
        <PlayerReports />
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
                <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">User ID</span>
                <span className="text-zinc-300 text-xs font-mono">{selectedDeposit.userId}</span>
              </div>
              
              {users.find(u => u.uid === selectedDeposit.userId) && (
                <>
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">User Email</span>
                    <span className="text-zinc-300 text-xs">{users.find(u => u.uid === selectedDeposit.userId)?.email}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">User Balance</span>
                    <span className="text-orange-500 font-bold">{formatCurrency(users.find(u => u.uid === selectedDeposit.userId)?.balance || 0)}</span>
                  </div>
                </>
              )}

              <div className="flex justify-between items-center">
                <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Status</span>
                <span className={`px-2 py-1 rounded-lg text-[10px] font-black uppercase ${selectedDeposit.status === 'approved' ? 'bg-emerald-600/20 text-emerald-500' : 'bg-red-600/20 text-red-500'}`}>{selectedDeposit.status}</span>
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
                <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Transaction ID</span>
                <span className="text-white font-mono">{selectedDeposit.transactionId}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Sender Number</span>
                <span className="text-white font-mono">{selectedDeposit.senderNumber}</span>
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
                  Add
                </button>
                <button 
                  onClick={() => setBalanceAction('subtract')}
                  className={`flex-1 py-2 rounded-lg text-xs font-bold uppercase transition-all ${balanceAction === 'subtract' ? 'bg-red-600 text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
                >
                  Sub
                </button>
                <button 
                  onClick={() => setBalanceAction('set')}
                  className={`flex-1 py-2 rounded-lg text-xs font-bold uppercase transition-all ${balanceAction === 'set' ? 'bg-orange-600 text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
                >
                  Set
                </button>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest ml-1">Amount (BDT)</label>
                <input 
                  type="number" 
                  value={balanceAmount}
                  onChange={(e) => setBalanceAmount(Number(e.target.value))}
                  placeholder="Enter amount"
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white font-bold focus:outline-none focus:border-orange-500"
                />
              </div>
            </div>

            <button 
              onClick={handleUpdateBalance}
              disabled={balanceAmount < 0}
              className={`w-full py-4 rounded-2xl font-black uppercase tracking-widest transition-all shadow-lg active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed ${
                balanceAction === 'add' 
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20' 
                  : balanceAction === 'set'
                    ? 'bg-orange-600 hover:bg-orange-700 text-white shadow-orange-600/20'
                    : 'bg-red-600 hover:bg-red-700 text-white shadow-red-600/20'
              }`}
            >
              {balanceAction === 'add' ? 'Add to Balance' : balanceAction === 'set' ? 'Set Balance' : 'Subtract from Balance'}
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
                onClick={async () => {
                  try {
                    await confirmModal.onConfirm();
                  } catch (err) {
                    console.error("Confirmation action failed:", err);
                  }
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

export default AdminPanel;

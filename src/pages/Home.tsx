import React, { useState, useEffect } from 'react';
import { collection, query, orderBy, onSnapshot, where } from 'firebase/firestore';
import { db } from '../firebase';
import { Tournament, UserProfile, OperationType, AppSettings } from '../types';
import { User as FirebaseUser } from 'firebase/auth';
import { motion } from 'motion/react';
import { Trophy, Plus, Bell, ChevronRight, Download, Send } from 'lucide-react';
import { Link } from 'react-router-dom';
import TournamentCard from '../components/TournamentCard';
import NewsTicker from '../components/NewsTicker';
import Live from '../components/Live';
import ShareAppSection from '../components/ShareAppSection';
import { handleFirestoreError, formatCurrency, safeDate } from '../lib/sharedUtils';

const CategoryCard = ({ 
  title, 
  count, 
  image, 
  onClick, 
  active,
  settings
}: { 
  title: string; 
  count: number; 
  image: string; 
  onClick: () => void;
  active: boolean;
  settings: AppSettings | null;
}) => (
  <motion.button
    whileHover={{ y: -5, scale: 1.02 }}
    whileTap={{ scale: 0.98 }}
    onClick={onClick}
    className={`relative w-full h-24 sm:h-32 rounded-2xl overflow-hidden border-2 transition-all group ${
      active ? 'border-orange-600 shadow-[0_0_20px_rgba(234,88,12,0.3)]' : 'border-zinc-800 hover:border-zinc-700'
    }`}
  >
    <img 
      src={image} 
      alt={title} 
      className="absolute inset-0 w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" 
      referrerPolicy="no-referrer"
    />
    <div className={`absolute inset-0 bg-gradient-to-r from-black/90 via-black/40 to-transparent flex flex-col justify-center p-4 sm:p-6 ${active ? 'bg-orange-600/10' : ''}`}>
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full border-2 border-red-600 p-1 bg-black/60 backdrop-blur-sm shadow-[0_0_15px_rgba(220,38,38,0.5)]">
          <img src={settings?.categoryIconUrl || "https://i.ibb.co/VmqS3X3/ff-icon.png"} alt="" className="w-full h-full object-contain rounded-full shadow-inner" />
        </div>
        <div className="text-left">
          <h3 className="text-sm sm:text-base font-black text-white uppercase italic tracking-tighter group-hover:text-orange-500 transition-colors">{title}</h3>
          <p className="text-[10px] sm:text-xs text-orange-500 font-bold uppercase tracking-widest leading-none drop-shadow-sm">{count} Matches Found</p>
        </div>
      </div>
    </div>
  </motion.button>
);

const Home = ({ user, profile, settings }: { user: FirebaseUser | null, profile: UserProfile | null, settings: AppSettings | null }) => {
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [registeredTournamentIds, setRegisteredTournamentIds] = useState<string[]>([]);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    const q = query(collection(db, 'tournaments'), orderBy('startTime', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Tournament));
      setTournaments(data);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'tournaments');
      setLoading(false);
    });
    return unsubscribe;
  }, [user]);

  useEffect(() => {
    if (!user) return;
    
    const registrationsQuery = query(collection(db, 'registrations'), where('userId', '==', user.uid));
    const unsubscribe = onSnapshot(registrationsQuery, (snapshot) => {
        const registeredIds = snapshot.docs.map(doc => doc.data().tournamentId);
        setRegisteredTournamentIds(registeredIds);
    }, (error) => {
        handleFirestoreError(error, OperationType.LIST, 'registrations');
    });
    return unsubscribe;
  }, [user]);

  const activeTournaments = tournaments.filter(t => {
    if (t.status === 'completed') return false;
    if (safeDate(t.startTime).getTime() < Date.now() - 24 * 60 * 60 * 1000) return false;
    if (!activeCategory) return true;
    return t.mode?.toUpperCase() === activeCategory.toUpperCase();
  });

  const getCount = (cat: string) => tournaments.filter(t => t.status !== 'completed' && t.mode?.toUpperCase() === cat.toUpperCase()).length;

  const categoryGroups = [
    {
      title: "FREE FIRE MATCHES",
      categories: [
        { name: 'BR MATCH', image: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?q=80&w=600&auto=format&fit=crop' },
        { name: 'DUO BR RANK', image: 'https://images.unsplash.com/photo-1511512578047-dfb367046420?q=80&w=600&auto=format&fit=crop' },
        { name: 'BR SURVIVAL', image: 'https://images.unsplash.com/photo-1614027126211-175f3333dea7?q=80&w=600&auto=format&fit=crop' },
        { name: 'CLASH SQUAD', image: 'https://images.unsplash.com/photo-1593305841991-05c297ba4575?q=80&w=600&auto=format&fit=crop' }
      ]
    },
    {
      title: "FREE FIRE MATCH 1 VS 1",
      categories: [
        { name: 'CS 2 VS 2', image: 'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?q=80&w=600&auto=format&fit=crop' },
        { name: 'LONE WOLF', image: 'https://images.unsplash.com/photo-1593305841991-05c297ba4575?q=80&w=600&auto=format&fit=crop' }
      ]
    },
    {
      title: "ONLY HEADSHOT",
      categories: [
        { name: 'FREE MATCH', image: 'https://images.unsplash.com/photo-1538481199705-c710c4e965fc?q=80&w=600&auto=format&fit=crop' }
      ]
    }
  ];

  if (loading) return (
    <div className="max-w-7xl mx-auto px-4 py-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
      {[1, 2, 3].map(i => <div key={i} className="bg-zinc-900 border border-zinc-800 rounded-3xl aspect-[16/9] animate-pulse" />)}
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 py-4 sm:py-8 space-y-8 sm:space-y-12">
      {/* Hero Banner */}
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="relative w-full aspect-[21/9] sm:aspect-[3/1] rounded-[2rem] sm:rounded-[3rem] overflow-hidden border border-zinc-800 shadow-2xl"
      >
        <img 
          src={settings?.heroBannerUrl || "https://images.unsplash.com/photo-1542751371-adc38448a05e?q=80&w=1200&auto=format&fit=crop"} 
          alt="Banner" 
          className="w-full h-full object-cover scale-105 hover:scale-100 transition-transform duration-1000"
          referrerPolicy="no-referrer"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent flex flex-col justify-end p-6 sm:p-12">
          <div className="relative space-y-2 sm:space-y-4">
             <div className="inline-flex items-center gap-2 px-3 py-1 bg-gradient-to-r from-red-600 to-orange-600 rounded-full text-[10px] sm:text-xs font-black uppercase tracking-widest text-white animate-pulse shadow-lg shadow-red-600/20">
               <Trophy className="w-3 h-3" />
               Live Tournament
             </div>
             <div className="relative inline-block">
               <h1 className="text-4xl sm:text-7xl font-black text-white italic uppercase leading-none tracking-tighter drop-shadow-2xl">
                 Join <span className="text-orange-500 underline decoration-red-600/50 decoration-4">করবেন?</span>
               </h1>
               <motion.div 
                 animate={{ y: [0, -8, 0], rotate: [-2, 2, -2] }}
                 transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                 className="absolute -top-12 -right-10 sm:-top-16 sm:-right-16 bg-white text-orange-600 px-3 py-1.5 sm:px-6 sm:py-3 rounded-2xl sm:rounded-3xl rounded-bl-none font-black text-[10px] sm:text-lg share-bubble shadow-[0_10px_30px_rgba(0,0,0,0.5)] z-10 border border-zinc-100"
               >
                 Join করবেন?
               </motion.div>
             </div>
             <p className="text-sm sm:text-xl text-zinc-200 max-w-lg font-bold italic tracking-tight drop-shadow-md">প্রতিদিনের টুর্নামেন্টে অংশ নিয়ে জিতে নিন আকর্ষণীয় পুরস্কার। এখনই জয়েন করুন!</p>
          </div>
        </div>
      </motion.div>

      <NewsTicker />
      
      {settings?.notice && (
        <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="bg-orange-600/10 border border-orange-600/20 p-4 rounded-2x flex items-center gap-4">
          <div className="w-10 h-10 bg-orange-600 rounded-xl flex items-center justify-center shrink-0"><Bell className="w-5 h-5 text-white" /></div>
          <p className="text-sm text-zinc-300 font-medium">{settings.notice}</p>
        </motion.div>
      )}

      {/* Categories Group Section */}
      {!activeCategory && (
        <div className="space-y-10 sm:space-y-16">
          {categoryGroups.map((group, gIdx) => (
            <div key={group.title} className="space-y-6 sm:space-y-8">
              <h2 className="text-xl sm:text-2xl font-black text-white uppercase italic tracking-tight border-l-4 border-orange-600 pl-4">
                {group.title}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-4 sm:gap-6">
                {group.categories.map((cat, cIdx) => (
                  <CategoryCard 
                    key={cat.name} 
                    title={cat.name} 
                    count={getCount(cat.name)} 
                    image={cat.image}
                    active={activeCategory === cat.name}
                    onClick={() => setActiveCategory(cat.name)}
                    settings={settings}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Filtered Content or Results */}
      {activeCategory && (
        <div className="space-y-8">
           <div className="flex items-center justify-between">
             <div className="flex flex-col">
               <h2 className="text-2xl sm:text-3xl font-black text-white uppercase italic tracking-tight">{activeCategory}</h2>
               <p className="text-orange-500 text-xs font-bold uppercase tracking-widest">{getCount(activeCategory)} Matches Available</p>
             </div>
             <button
               onClick={() => setActiveCategory(null)}
               className="px-6 py-2 bg-zinc-800 hover:bg-zinc-700 text-white rounded-full text-[10px] font-black uppercase tracking-widest transition-all"
             >
               ← Back
             </button>
           </div>

           {activeTournaments.length === 0 ? (
            <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-10 sm:p-20 text-center space-y-6">
              <h3 className="text-xl sm:text-2xl font-black text-white uppercase italic tracking-tighter">No Active Matches Found</h3>
              <button 
                onClick={() => setActiveCategory(null)}
                className="btn-primary"
              >
                Browse All Categories
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-8">
              {activeTournaments.map(t => <TournamentCard key={t.id} tournament={t} isRegistered={registeredTournamentIds.includes(t.id)} formatCurrency={formatCurrency} settings={settings} />)}
            </div>
          )}
        </div>
      )}

      <div className="space-y-6">
        <div className="text-center space-y-2">
          <h2 className="text-2xl sm:text-3xl font-black text-white uppercase italic tracking-tight">See Live Match Here</h2>
          <div className="h-1 w-20 bg-red-600 mx-auto rounded-full" />
        </div>
        
        <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-10 text-center">
           <p className="text-red-500 font-bold text-sm">Invalid or unsupported live link</p>
           <p className="text-zinc-500 text-xs mt-2">আমাদের ইউটিউব চ্যানেলে লাইভ খেলা দেখতে থাকুন।</p>
        </div>
      </div>

      <Live settings={settings} />

      <ShareAppSection />

      {/* App Action Links */}
      <div className="pt-12 sm:pt-20 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 pb-12">
        <motion.a
          whileHover={{ y: -5 }}
          href={settings?.updateLink || "#"}
          target="_blank"
          className="bg-white text-black p-6 rounded-3xl flex items-center justify-between border border-zinc-200 shadow-xl group transition-all"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-orange-600 rounded-2xl flex items-center justify-center">
              <Download className="text-white w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-black uppercase text-zinc-500 tracking-widest">Download Our Mobile App</p>
              <h4 className="text-lg font-black uppercase tracking-tighter group-hover:text-orange-600 transition-colors">Click Here →</h4>
            </div>
          </div>
          <div className="w-10 h-10 bg-zinc-100 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
            <Plus className="w-5 h-5" />
          </div>
        </motion.a>

        <motion.a
          whileHover={{ y: -5 }}
          href="https://t.me/yourtelegram"
          target="_blank"
          className="bg-zinc-900 text-white p-6 rounded-3xl flex items-center justify-between border border-zinc-800 shadow-xl group transition-all"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center">
              <Send className="text-white w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-black uppercase text-zinc-500 tracking-widest">Giveaway & Offer Update</p>
              <h4 className="text-lg font-black uppercase tracking-tighter group-hover:text-blue-500 transition-colors">Join Telegram</h4>
            </div>
          </div>
          <div className="w-10 h-10 bg-zinc-800 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
            <Plus className="w-5 h-5" />
          </div>
        </motion.a>
      </div>
    </div>
  );
};

export default Home;

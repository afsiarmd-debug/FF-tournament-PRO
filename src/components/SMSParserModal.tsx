import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Clipboard, Sparkles, Check } from 'lucide-react';

interface SMSParserModalProps {
  onClose: () => void;
  onProcess: (sms: string) => void;
  title?: string;
}

const SMSParserModal = ({ onClose, onProcess, title = "SMS Paste Tool" }: SMSParserModalProps) => {
  const [sms, setSms] = useState('');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-zinc-950/80 backdrop-blur-sm"
      />
      <motion.div 
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        className="relative w-full max-w-lg bg-zinc-900 border border-zinc-800 rounded-3xl p-8 shadow-2xl"
      >
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-black text-white uppercase italic tracking-tight flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-orange-600" />
            {title}
          </h2>
          <button onClick={onClose} className="p-2 text-zinc-500 hover:text-white transition-colors">
            <X className="w-6 h-6" />
          </button>
        </div>

        <textarea
          value={sms}
          onChange={(e) => setSms(e.target.value)}
          placeholder="Paste the SMS here..."
          rows={6}
          className="w-full bg-zinc-950 border border-zinc-800 rounded-2xl p-4 text-white text-sm focus:outline-none focus:border-orange-500 mb-6"
        />

        <button
          onClick={() => onProcess(sms)}
          className="w-full bg-orange-600 hover:bg-orange-700 text-white py-4 rounded-2xl font-black transition-all flex items-center justify-center gap-2"
        >
          <Check className="w-5 h-5" />
          Process SMS
        </button>
      </motion.div>
    </div>
  );
};

export default SMSParserModal;

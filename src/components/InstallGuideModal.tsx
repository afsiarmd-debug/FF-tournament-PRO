import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Smartphone, Share, PlusSquare, MoreVertical, Download } from 'lucide-react';

interface InstallGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const InstallGuideModal = ({ isOpen, onClose }: InstallGuideModalProps) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="bg-zinc-900 border border-zinc-800 rounded-3xl w-full max-w-lg overflow-hidden relative"
          >
            <button 
              onClick={onClose}
              className="absolute top-4 right-4 p-2 bg-zinc-800 rounded-full text-zinc-400 hover:text-white transition-colors z-10"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="p-6 md:p-8 space-y-6 max-h-[80vh] overflow-y-auto">
              <div className="text-center space-y-2">
                <div className="w-16 h-16 bg-orange-600/20 rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <Smartphone className="w-8 h-8 text-orange-500" />
                </div>
                <h2 className="text-2xl font-black text-white uppercase italic tracking-tight">
                  How to Install App
                </h2>
                <p className="text-zinc-400 text-sm">
                  Follow these steps to install the app on your device.
                </p>
              </div>

              <div className="space-y-6">
                {/* Android Instructions */}
                <div className="bg-zinc-950/50 rounded-2xl p-4 border border-zinc-800/50">
                  <h3 className="text-emerald-500 font-bold uppercase tracking-wider text-sm mb-3 flex items-center gap-2">
                    <span className="w-2 h-2 bg-emerald-500 rounded-full"></span>
                    Android (Chrome)
                  </h3>
                  <ol className="space-y-3 text-sm text-zinc-300 list-decimal list-inside marker:text-emerald-500 marker:font-bold">
                    <li>Open this link in <strong>Google Chrome</strong>.</li>
                    <li>Tap the <MoreVertical className="w-4 h-4 inline mx-1 align-middle" /> (three dots) menu at the top right.</li>
                    <li>Select <strong>"Install App"</strong> or <strong>"Add to Home Screen"</strong>.</li>
                    <li>Confirm by tapping <strong>Install</strong>.</li>
                  </ol>
                </div>

                {/* iOS Instructions */}
                <div className="bg-zinc-950/50 rounded-2xl p-4 border border-zinc-800/50">
                  <h3 className="text-blue-500 font-bold uppercase tracking-wider text-sm mb-3 flex items-center gap-2">
                    <span className="w-2 h-2 bg-blue-500 rounded-full"></span>
                    iOS (Safari)
                  </h3>
                  <ol className="space-y-3 text-sm text-zinc-300 list-decimal list-inside marker:text-blue-500 marker:font-bold">
                    <li>Open this link in <strong>Safari</strong> browser.</li>
                    <li>Tap the <Share className="w-4 h-4 inline mx-1 align-middle" /> <strong>Share</strong> button at the bottom.</li>
                    <li>Scroll down and tap <PlusSquare className="w-4 h-4 inline mx-1 align-middle" /> <strong>"Add to Home Screen"</strong>.</li>
                    <li>Tap <strong>Add</strong> at the top right corner.</li>
                  </ol>
                </div>
              </div>

              <div className="bg-orange-600/10 border border-orange-600/20 rounded-xl p-4 text-center">
                <p className="text-orange-500 text-xs font-bold uppercase tracking-wide">
                  Note: This is a Web App, so you don't need to download an APK file. Just add it to your home screen!
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default InstallGuideModal;

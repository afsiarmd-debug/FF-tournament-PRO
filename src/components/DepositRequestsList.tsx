import React, { useState } from 'react';
import { doc, updateDoc, increment, addDoc, collection } from 'firebase/firestore';
import { db } from '../firebase';
import { DepositRequest, OperationType } from '../types';
import { cn } from '../lib/utils';
import { format } from 'date-fns';

interface DepositRequestsListProps {
  depositRequestsV2: DepositRequest[];
  formatCurrency: (amount: number) => string;
  showSuccess: (msg: string) => void;
  showError: (msg: string) => void;
  handleFirestoreError: (error: unknown, operationType: OperationType, path: string | null) => void;
}

const DepositRequestsList = ({ depositRequestsV2, formatCurrency, showSuccess, showError, handleFirestoreError }: DepositRequestsListProps) => {
  const [selectedDeposit, setSelectedDeposit] = useState<DepositRequest | null>(null);

  const handleDepositAction = async (deposit: DepositRequest, status: 'approved' | 'rejected') => {
    try {
      const coll = deposit.collectionName || 'depositRequestsV2';
      const otherColl = coll === 'depositRequestsV2' ? 'depositRequests' : 'depositRequestsV2';
      let docRef = doc(db, coll, deposit.id);
      
      try {
        await updateDoc(docRef, { status });
      } catch (err: any) {
        if (err.message.includes('No document to update')) {
          docRef = doc(db, otherColl, deposit.id);
          await updateDoc(docRef, { status });
        } else {
          throw err;
        }
      }

      if (status === 'approved') {
        await updateDoc(doc(db, 'users', deposit.userId), {
          balance: increment(deposit.amount),
          totalDeposited: increment(deposit.amount)
        });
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
      showSuccess(`Deposit ${status} successfully!`);
    } catch (error) {
      console.error(error);
      handleFirestoreError(error, OperationType.UPDATE, 'depositRequests');
      showError(`Failed to ${status} deposit`);
    }
  };

  return (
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
            {depositRequestsV2.map(req => (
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
                       <button onClick={(e) => { e.stopPropagation(); handleDepositAction(req, 'rejected'); }} className="text-xs bg-red-600 hover:bg-red-700 px-3 py-1 rounded">Reject</button>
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
};

export default DepositRequestsList;

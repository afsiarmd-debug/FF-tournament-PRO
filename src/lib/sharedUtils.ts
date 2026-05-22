import { auth } from '../firebase';
import { OperationType } from '../types';

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

export const handleFirestoreError = (error: unknown, operationType: OperationType, path: string | null) => {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('🔥 Firestore Error: ', JSON.stringify(errInfo, null, 2));
  
  // Create a human readable message for simple alerts if needed
  const readableMsg = `Firestore ${operationType} failure at ${path || 'unknown path'}: ${errInfo.error}`;
  
  throw new Error(JSON.stringify(errInfo));
};

// Global Error Handler for Unhandled Rejections
if (typeof window !== 'undefined') {
  window.addEventListener('unhandledrejection', (event) => {
    console.error('🚨 Unhandled Promise Rejection:', event.reason);
    // You could also add a notification trigger here
  });
}

export const formatCurrency = (amount: number | undefined, currencyName: string = '৳') => {
  const safeAmount = amount ?? 0;
  if (currencyName.length === 1) {
    return `${currencyName}${safeAmount.toLocaleString()}`;
  }
  return `${safeAmount.toLocaleString()} ${currencyName}`;
};

export const safeDate = (dateStr: any): Date => {
  if (!dateStr) return new Date('2099-12-31');
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return new Date('2099-12-31');
  return d;
};

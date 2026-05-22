import React, { createContext, useContext, useEffect, useState } from 'react';
import { collection, query, where, onSnapshot, orderBy } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { db, auth } from '../firebase';
import { Notification } from '../types';

interface NotificationContextProps {
  notifications: Notification[];
}

const NotificationContext = createContext<NotificationContextProps>({ notifications: [] });

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [notifications, setNotifications] = useState<Notification[]>([]);

  useEffect(() => {
    let unsubSnapshot: (() => void) | null = null;
    
    // Use onAuthStateChanged to react to user login/logout
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      if (unsubSnapshot) {
        unsubSnapshot();
        unsubSnapshot = null;
      }

      if (user) {
        try {
          const q = query(
            collection(db, 'notifications'),
            where('userId', '==', user.uid),
            orderBy('createdAt', 'desc')
          );
          unsubSnapshot = onSnapshot(q, (snapshot) => {
            setNotifications(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Notification)));
          }, (error) => {
            console.error("Notification snapshot error:", error);
          });
        } catch (error) {
          console.error("Error setting up notification listener:", error);
        }
      } else {
        setNotifications([]);
      }
    });

    return () => {
      unsubAuth();
      if (unsubSnapshot) unsubSnapshot();
    };
  }, []);

  return (
    <NotificationContext.Provider value={{ notifications }}>
      {children}
      {/* Toast component could be imported here */}
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => useContext(NotificationContext);

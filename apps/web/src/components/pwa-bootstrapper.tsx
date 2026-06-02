"use client";

import { useEffect } from 'react';
import { useScannerStore } from '../store/scanner-store';

export default function PwaBootstrapper() {
  const setNetworkState = useScannerStore((s) => s.setNetworkState);
  const fetchPublicKey = useScannerStore((s) => s.fetchPublicKey);
  const syncOutbox = useScannerStore((s) => s.syncOutbox);

  useEffect(() => {
    // 1. Initial public key retrieval
    void fetchPublicKey();

    // 2. Service worker registration
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').then((reg) => {
          console.log('ServiceWorker registered successfully with scope:', reg.scope);
        }).catch((err) => {
          console.error('ServiceWorker registration failed:', err);
        });
      });
    }

    // 3. Online/offline connection event bindings
    const handleOnline = () => {
      setNetworkState(false);
      void syncOutbox();
    };

    const handleOffline = () => {
      setNetworkState(true);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Initial state check
    setNetworkState(!navigator.onLine);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [setNetworkState, fetchPublicKey, syncOutbox]);

  return null;
}

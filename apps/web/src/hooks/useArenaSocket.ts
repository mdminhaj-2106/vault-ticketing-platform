"use client";

import { useEffect } from 'react';
import { socket } from '../lib/socket';
import { WsEvents } from '@vault/types';
import { useDashboardStore } from '../store/dashboard-store';

export function useArenaSocket() {
  const addSale = useDashboardStore((state) => state.addSale);
  const addCheckin = useDashboardStore((state) => state.addCheckin);

  useEffect(() => {
    socket.connect();

    socket.on(WsEvents.TICKET_CONFIRMED, (data: { ticket: any; amount: number }) => {
      addSale(data.amount, data.ticket);
    });

    socket.on(WsEvents.CREDENTIAL_SCANNED, (data: { ticketId: string; scanCount: number; lastScannedAt: string }) => {
      addCheckin(data.ticketId, data.scanCount, data.lastScannedAt);
    });

    return () => {
      socket.off(WsEvents.TICKET_CONFIRMED);
      socket.off(WsEvents.CREDENTIAL_SCANNED);
      socket.disconnect();
    };
  }, [addSale, addCheckin]);
}

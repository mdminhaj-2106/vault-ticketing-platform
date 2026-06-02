"use client";

import React, { useEffect, useState, useMemo } from 'react';
import { useDashboardStore } from '@/store/dashboard-store';
import { useArenaSocket } from '@/hooks/useArenaSocket';
import { useAuthStore, useAuthHeader } from '@/store/auth-store';
import { useRouter } from 'next/navigation';
import {
  Activity,
  DollarSign,
  Ticket,
  Users,
  UserCheck,
  Radio,
  Clock,
  Plus,
  Edit2,
  Trash2,
  X,
  Calendar,
  MapPin,
  Layers,
  Info,
} from 'lucide-react';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

const STAT_CARDS = [
  {
    id: 'total-revenue',
    label: 'Total Revenue',
    Icon: DollarSign,
    valueKey: 'totalSales' as const,
    format: (v: number) =>
      v.toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }),
    accentColor: 'var(--color-primary)',
  },
  {
    id: 'tickets-sold',
    label: 'Tickets Purchased',
    Icon: Ticket,
    valueKey: 'ticketsSold' as const,
    format: (v: number) => v.toLocaleString(),
    accentColor: 'var(--color-accent)',
  },
  {
    id: 'capacity-remaining',
    label: 'Remaining Capacity',
    Icon: Users,
    valueKey: 'capacityRemaining' as const,
    format: (v: number) => v.toLocaleString(),
    accentColor: 'hsl(142 38% 34%)',
  },
  {
    id: 'checked-in',
    label: 'Active Check-ins',
    Icon: UserCheck,
    valueKey: 'checkedIn' as const,
    format: (v: number) => v.toLocaleString(),
    accentColor: 'hsl(25 15% 10%)',
  },
];

export default function DashboardPage() {
  useArenaSocket();
  const {
    totalSales,
    ticketsSold,
    capacityRemaining,
    checkedIn,
    liveFeed,
    tickets,
    setInitialStats,
    setInitialTickets,
  } = useDashboardStore();
  
  const { user } = useAuthStore();
  const authHeader = useAuthHeader();
  const router = useRouter();
  
  const [isHydrated, setIsHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<'monitor' | 'events'>('monitor');
  const [events, setEvents] = useState<any[]>([]);
  const [isEventsLoading, setIsEventsLoading] = useState(false);

  // Modals state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<any | null>(null);
  const [deletingEvent, setDeletingEvent] = useState<any | null>(null);

  // Notification states
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [feedbackSuccess, setFeedbackSuccess] = useState<string | null>(null);

  // Create Event Form state
  const [createForm, setCreateForm] = useState({
    name: '',
    slug: '',
    venue: '',
    category: 'Sports',
    date: '',
    isOpen: true,
    tiers: [{ name: 'General Admission', price: 499, capacity: 100 }],
  });

  // Edit Event Form state
  const [editForm, setEditForm] = useState({
    name: '',
    slug: '',
    venue: '',
    category: 'Sports',
    date: '',
    isOpen: true,
  });

  useEffect(() => {
    setIsHydrated(true);
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    if (!user || user.role !== 'ADMIN') {
      router.push('/');
    }
  }, [user, router, isHydrated]);

  // Load events
  const loadEvents = async () => {
    setIsEventsLoading(true);
    try {
      const res = await fetch(`${API_URL}/events`);
      const json = await res.json();
      if (json.success && json.data) {
        setEvents(json.data);
      }
    } catch (err) {
      console.error('Failed to load events:', err);
    } finally {
      setIsEventsLoading(false);
    }
  };

  useEffect(() => {
    if (!isHydrated) return;
    if (!user || user.role !== 'ADMIN') return;

    async function loadStats() {
      try {
        const res = await fetch(`${API_URL}/tickets/dashboard/stats`, {
          headers: { ...authHeader },
        });
        const json = await res.json();
        if (json.success && json.data) {
          setInitialStats(json.data);
        }
      } catch (err) {
        console.error('Failed to load dashboard statistics:', err);
      }
    }

    async function loadTickets() {
      try {
        const res = await fetch(`${API_URL}/tickets`, {
          headers: { ...authHeader },
        });
        const json = await res.json();
        if (json.success && json.data) {
          setInitialTickets(json.data);
        }
      } catch (err) {
        console.error('Failed to load tickets:', err);
      }
    }

    void loadStats();
    void loadTickets();
    void loadEvents();
  }, [user, authHeader, setInitialStats, setInitialTickets, isHydrated]);

  // Handle name input on creation to auto-generate slug
  const handleCreateNameChange = (name: string) => {
    const slug = name
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');
    setCreateForm((prev) => ({ ...prev, name, slug }));
  };

  // Add a dynamic ticket tier to Create Form
  const addCreateTier = () => {
    setCreateForm((prev) => ({
      ...prev,
      tiers: [...prev.tiers, { name: '', price: 0, capacity: 100 }],
    }));
  };

  // Remove a dynamic ticket tier from Create Form
  const removeCreateTier = (index: number) => {
    setCreateForm((prev) => ({
      ...prev,
      tiers: prev.tiers.filter((_, i) => i !== index),
    }));
  };

  // Update a dynamic ticket tier
  const updateCreateTier = (index: number, field: string, value: any) => {
    setCreateForm((prev) => {
      const updatedTiers = [...prev.tiers];
      updatedTiers[index] = { ...updatedTiers[index], [field]: value };
      return { ...prev, tiers: updatedTiers };
    });
  };

  // Create event submission
  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedbackError(null);
    setFeedbackSuccess(null);

    if (createForm.tiers.length === 0) {
      setFeedbackError('Please add at least one ticket tier.');
      return;
    }

    try {
      const res = await fetch(`${API_URL}/events`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeader,
        },
        body: JSON.stringify(createForm),
      });
      const json = await res.json();
      if (json.success) {
        setFeedbackSuccess(`Event "${createForm.name}" created successfully.`);
        setIsCreateModalOpen(false);
        setCreateForm({
          name: '',
          slug: '',
          venue: '',
          category: 'Sports',
          date: '',
          isOpen: true,
          tiers: [{ name: 'General Admission', price: 499, capacity: 100 }],
        });
        void loadEvents();
      } else {
        setFeedbackError(json.message || json.error?.message || 'Failed to create event.');
      }
    } catch (err) {
      setFeedbackError('Network error. Failed to create event.');
    }
  };

  // Open edit modal and populate data
  const startEditEvent = (event: any) => {
    setEditingEvent(event);
    setFeedbackError(null);
    setFeedbackSuccess(null);
    
    // Format ISO date to local datetime input format (YYYY-MM-DDThh:mm)
    const rawDate = new Date(event.date);
    const localDateString = new Date(rawDate.getTime() - rawDate.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);

    setEditForm({
      name: event.name,
      slug: event.slug,
      venue: event.venue,
      category: event.category,
      date: localDateString,
      isOpen: event.isOpen,
    });
  };

  // Edit event submission
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedbackError(null);
    setFeedbackSuccess(null);

    try {
      const res = await fetch(`${API_URL}/events/${editingEvent.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...authHeader,
        },
        body: JSON.stringify(editForm),
      });
      const json = await res.json();
      if (json.success) {
        setFeedbackSuccess(`Event "${editForm.name}" updated successfully.`);
        setEditingEvent(null);
        void loadEvents();
      } else {
        setFeedbackError(json.message || json.error?.message || 'Failed to update event.');
      }
    } catch (err) {
      setFeedbackError('Network error. Failed to update event.');
    }
  };

  // Delete event submission
  const handleDeleteSubmit = async () => {
    setFeedbackError(null);
    setFeedbackSuccess(null);

    try {
      const res = await fetch(`${API_URL}/events/${deletingEvent.id}`, {
        method: 'DELETE',
        headers: { ...authHeader },
      });
      const json = await res.json();
      if (json.success) {
        setFeedbackSuccess(`Event "${deletingEvent.name}" deleted successfully.`);
        setDeletingEvent(null);
        void loadEvents();
      } else {
        setFeedbackError(json.message || json.error?.message || 'Failed to delete event.');
      }
    } catch (err) {
      setFeedbackError('Network error. Failed to delete event.');
    }
  };

  if (!isHydrated || !user || user.role !== 'ADMIN') {
    return null;
  }

  const storeValues = { totalSales, ticketsSold, capacityRemaining, checkedIn };

  return (
    <div
      className="animate-slide-up page-body"
      style={{
        maxWidth: '1200px',
        margin: '0 auto',
        padding: 'clamp(24px, 5vw, 48px) clamp(16px, 4vw, 40px)',
      }}
    >
      {/* ── Page Header ────────────────────────────────────────────── */}
      <header className="page-header flex justify-between items-start mb-6">
        <div>
          <h1 className="page-title">
            <Activity size={28} style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
            Admin Dashboard
          </h1>
          <p className="page-subtitle">
            Manage events, tickets registry, and track gate scanner check-ins in real-time.
          </p>
        </div>
      </header>

      {/* ── Navigation Tabs ────────────────────────────────────────── */}
      <div className="flex border-b border-[var(--color-border)] mb-8 gap-6">
        <button
          onClick={() => {
            setActiveTab('monitor');
            setFeedbackError(null);
            setFeedbackSuccess(null);
          }}
          className={`pb-3 font-semibold text-sm transition-all relative flex items-center gap-2 ${
            activeTab === 'monitor'
              ? 'text-[var(--color-primary)]'
              : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
          }`}
        >
          <Activity size={16} />
          Live Monitor
          {activeTab === 'monitor' && (
            <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-[var(--color-primary)] rounded-full" />
          )}
        </button>
        <button
          onClick={() => {
            setActiveTab('events');
            setFeedbackError(null);
            setFeedbackSuccess(null);
          }}
          className={`pb-3 font-semibold text-sm transition-all relative flex items-center gap-2 ${
            activeTab === 'events'
              ? 'text-[var(--color-primary)]'
              : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
          }`}
        >
          <Layers size={16} />
          Manage Events
          {activeTab === 'events' && (
            <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-[var(--color-primary)] rounded-full" />
          )}
        </button>
      </div>

      {/* ── Alerts Feedback Panel ─────────────────────────────────── */}
      {feedbackSuccess && (
        <div className="alert alert-success mb-6 animate-slide-up">
          <Info className="alert-icon" />
          <span>{feedbackSuccess}</span>
        </div>
      )}
      {feedbackError && (
        <div className="alert alert-error mb-6 animate-slide-up">
          <Info className="alert-icon" />
          <span>{feedbackError}</span>
        </div>
      )}

      {/* ──────────────────────────────────────────────────────────── */}
      {/* TAB 1: LIVE MONITOR                                         */}
      {/* ──────────────────────────────────────────────────────────── */}
      {activeTab === 'monitor' && (
        <div className="animate-slide-up">
          {/* ── Stat Cards ───────────────────────────────────────────── */}
          <section
            aria-label="Key metrics"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: '12px',
              marginBottom: '32px',
            }}
          >
            {STAT_CARDS.map(({ id, label, Icon, valueKey, format, accentColor }) => (
              <div key={id} id={id} className="stat-card">
                <div className="stat-card-label">
                  <Icon size={14} style={{ color: accentColor }} aria-hidden="true" />
                  {label}
                </div>
                <div className="stat-card-value" aria-live="polite">
                  {format(storeValues[valueKey])}
                </div>
                <div className="stat-card-accent" style={{ background: accentColor }} />
              </div>
            ))}
          </section>

          {/* ── Live Feed ────────────────────────────────────────────── */}
          <section className="card" style={{ padding: '24px', marginBottom: '24px' }}>
            <h2 className="section-title">
              <Radio size={18} style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
              <span className="live-dot" style={{ marginLeft: '2px' }} aria-hidden="true" />
              Live Feed Log
            </h2>

            {liveFeed.length === 0 ? (
              <p
                style={{
                  textAlign: 'center',
                  padding: '48px 0',
                  fontSize: '0.875rem',
                  color: 'hsl(25 6% 62%)',
                  fontStyle: 'italic',
                }}
              >
                Waiting for transactions or check-in scans...
              </p>
            ) : (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                  maxHeight: '360px',
                  overflowY: 'auto',
                  paddingRight: '4px',
                }}
                aria-live="polite"
                aria-label="Live activity feed"
              >
                {liveFeed.map((item) => (
                  <div key={item.id} className="feed-row">
                    <span className="feed-msg">{item.message}</span>
                    <span className="feed-time">
                      <Clock size={11} aria-hidden="true" />
                      {item.timestamp}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* ── Tickets Registry ──────────────────────────────────────── */}
          <section className="card" style={{ padding: '24px' }}>
            <h2 className="section-title">
              <Ticket size={18} style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
              Tickets Registry
            </h2>

            {tickets.length === 0 ? (
              <p
                style={{
                  textAlign: 'center',
                  padding: '48px 0',
                  fontSize: '0.875rem',
                  color: 'hsl(25 6% 62%)',
                  fontStyle: 'italic',
                }}
              >
                No tickets found in registry.
              </p>
            ) : (
              <div style={{ overflowX: 'auto', marginTop: '16px' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid rgba(0,0,0,0.08)' }}>
                      <th style={{ padding: '12px 8px', color: 'hsl(25 8% 46%)', fontWeight: 600 }}>Reference</th>
                      <th style={{ padding: '12px 8px', color: 'hsl(25 8% 46%)', fontWeight: 600 }}>Attendee</th>
                      <th style={{ padding: '12px 8px', color: 'hsl(25 8% 46%)', fontWeight: 600 }}>Team/Group</th>
                      <th style={{ padding: '12px 8px', color: 'hsl(25 8% 46%)', fontWeight: 600 }}>Event & Tier</th>
                      <th style={{ padding: '12px 8px', color: 'hsl(25 8% 46%)', fontWeight: 600, textAlign: 'center' }}>Scans</th>
                      <th style={{ padding: '12px 8px', color: 'hsl(25 8% 46%)', fontWeight: 600 }}>Last Scanned</th>
                      <th style={{ padding: '12px 8px', color: 'hsl(25 8% 46%)', fontWeight: 600, textAlign: 'right' }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tickets.map((t) => {
                      const scans = t.credentialToken?.scanCount ?? 0;
                      const lastScanned = t.credentialToken?.lastScannedAt
                        ? new Date(t.credentialToken.lastScannedAt).toLocaleString()
                        : 'Never';
                      const isScanned = scans > 0;

                      return (
                        <tr key={t.id} style={{ borderBottom: '1px solid rgba(0,0,0,0.04)', transition: 'background 120ms ease' }}>
                          <td style={{ padding: '12px 8px', fontFamily: 'monospace', fontWeight: 600, color: 'hsl(25 15% 10%)' }}>
                            {t.referenceCode}
                          </td>
                          <td style={{ padding: '12px 8px' }}>
                            <div style={{ fontWeight: 500 }}>{t.user.name}</div>
                            <div style={{ fontSize: '0.75rem', color: 'hsl(25 8% 46%)' }}>{t.user.email}</div>
                          </td>
                          <td style={{ padding: '12px 8px' }}>
                            {t.group ? (
                              <span className="badge badge-primary">{t.group.name}</span>
                            ) : (
                              <span style={{ color: 'hsl(25 6% 62%)', fontStyle: 'italic', fontSize: '0.8rem' }}>None</span>
                            )}
                          </td>
                          <td style={{ padding: '12px 8px' }}>
                            <div>{t.event.name}</div>
                            <div style={{ fontSize: '0.75rem', color: 'hsl(25 8% 46%)' }}>{t.tier.name}</div>
                          </td>
                          <td style={{ padding: '12px 8px', textAlign: 'center', fontWeight: 600 }}>
                            {scans}
                          </td>
                          <td style={{ padding: '12px 8px', color: 'hsl(25 8% 46%)', fontSize: '0.8rem' }}>
                            {lastScanned}
                          </td>
                          <td style={{ padding: '12px 8px', textAlign: 'right' }}>
                            {isScanned ? (
                              <span className="badge badge-success">Checked In</span>
                            ) : (
                              <span className="badge badge-offline">Unscanned</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* ──────────────────────────────────────────────────────────── */}
      {/* TAB 2: MANAGE EVENTS                                         */}
      {/* ──────────────────────────────────────────────────────────── */}
      {activeTab === 'events' && (
        <div className="animate-slide-up">
          <div className="flex justify-between items-center mb-6">
            <h2 className="section-title m-0">
              <Layers size={18} style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
              Event Inventory
            </h2>
            <button
              onClick={() => setIsCreateModalOpen(true)}
              className="btn btn-primary"
              style={{ padding: '8px 16px', minHeight: '38px' }}
            >
              <Plus size={16} />
              Create Event
            </button>
          </div>

          {isEventsLoading ? (
            <div className="text-center py-12">
              <div className="live-dot" />
              <p className="mt-2 text-sm text-[var(--color-text-secondary)]">Loading event list...</p>
            </div>
          ) : events.length === 0 ? (
            <div className="card text-center py-16 px-4">
              <Layers size={48} className="mx-auto mb-4 text-[var(--color-text-tertiary)]" />
              <h3 className="font-semibold text-lg mb-1">No Events Found</h3>
              <p className="text-sm text-[var(--color-text-secondary)] mb-6 max-w-md mx-auto">
                Set up events and design their custom pricing tiers for registration checkouts.
              </p>
              <button onClick={() => setIsCreateModalOpen(true)} className="btn btn-primary">
                <Plus size={16} />
                Create First Event
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {events.map((event) => (
                <div key={event.id} className="card p-6 flex flex-col justify-between">
                  <div>
                    {/* Header */}
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <span className="badge badge-primary mb-2">{event.category}</span>
                        <h3 className="font-semibold text-xl text-[var(--color-text-primary)] leading-tight">
                          {event.name}
                        </h3>
                      </div>
                      <span className={`badge ${event.isOpen ? 'badge-success' : 'badge-offline'}`}>
                        {event.isOpen ? 'Open' : 'Closed'}
                      </span>
                    </div>

                    {/* Meta details */}
                    <div className="space-y-2 mb-6 text-sm text-[var(--color-text-secondary)]">
                      <div className="flex items-center gap-2">
                        <Calendar size={14} className="text-[var(--color-primary)]" />
                        <span>{new Date(event.date).toLocaleString()}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <MapPin size={14} className="text-[var(--color-primary)]" />
                        <span>{event.venue}</span>
                      </div>
                    </div>

                    {/* Ticket Tiers */}
                    <div className="border-t border-[var(--color-border)] pt-4 mb-6">
                      <h4 className="font-semibold text-xs uppercase tracking-wider text-[var(--color-text-secondary)] mb-3">
                        Pricing & Capacity Tiers
                      </h4>
                      <div className="space-y-3">
                        {event.tiers?.map((tier: any) => {
                          const percentSold = Math.min(100, Math.round((tier.soldCount / tier.capacity) * 100));
                          return (
                            <div key={tier.id} className="text-sm">
                              <div className="flex justify-between items-center mb-1">
                                <span className="font-medium text-[var(--color-text-primary)]">{tier.name}</span>
                                <span className="font-semibold text-[var(--color-accent)]">
                                  ₹{tier.price.toLocaleString()}
                                </span>
                              </div>
                              <div className="flex justify-between text-xs text-[var(--color-text-secondary)] mb-1">
                                <span>{tier.soldCount} / {tier.capacity} Sold</span>
                                <span>{percentSold}%</span>
                              </div>
                              <div className="w-full bg-[var(--color-bg-secondary)] h-2 rounded-full overflow-hidden">
                                <div
                                  className="bg-[var(--color-primary)] h-full rounded-full transition-all duration-500"
                                  style={{ width: `${percentSold}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex gap-3 justify-end border-t border-[var(--color-border)] pt-4 mt-auto">
                    <button
                      onClick={() => startEditEvent(event)}
                      className="btn btn-outline flex items-center gap-1.5"
                      style={{ padding: '6px 12px', minHeight: '34px', fontSize: '0.8rem' }}
                    >
                      <Edit2 size={13} />
                      Edit Details
                    </button>
                    <button
                      onClick={() => setDeletingEvent(event)}
                      className="btn btn-outline text-red-700 border-red-200 hover:bg-red-50 flex items-center gap-1.5"
                      style={{ padding: '6px 12px', minHeight: '34px', fontSize: '0.8rem' }}
                    >
                      <Trash2 size={13} />
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ──────────────────────────────────────────────────────────── */}
      {/* MODAL: CREATE EVENT                                          */}
      {/* ──────────────────────────────────────────────────────────── */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[var(--color-bg-surface)] border border-[var(--color-border)] rounded-[var(--radius-md)] shadow-xl w-full max-w-xl max-h-[90vh] overflow-y-auto animate-slide-up p-6 relative">
            <button
              onClick={() => setIsCreateModalOpen(false)}
              className="absolute top-4 right-4 text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
            >
              <X size={20} />
            </button>

            <h2 className="section-title mb-6">Create New Event</h2>

            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-text-secondary)] mb-1">
                  Event Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Football Championship Final"
                  value={createForm.name}
                  onChange={(e) => handleCreateNameChange(e.target.value)}
                  className="input"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-text-secondary)] mb-1">
                    Slug *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="football-final-2k26"
                    value={createForm.slug}
                    onChange={(e) => setCreateForm({ ...createForm, slug: e.target.value })}
                    className="input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-text-secondary)] mb-1">
                    Category *
                  </label>
                  <select
                    value={createForm.category}
                    onChange={(e) => setCreateForm({ ...createForm, category: e.target.value })}
                    className="input select"
                  >
                    <option value="Sports">Sports</option>
                    <option value="Music">Music</option>
                    <option value="Arts">Arts</option>
                    <option value="Conference">Conference</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-text-secondary)] mb-1">
                    Date & Time *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={createForm.date}
                    onChange={(e) => setCreateForm({ ...createForm, date: e.target.value })}
                    className="input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-text-secondary)] mb-1">
                    Venue *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Infinito Arena"
                    value={createForm.venue}
                    onChange={(e) => setCreateForm({ ...createForm, venue: e.target.value })}
                    className="input"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 py-2">
                <input
                  type="checkbox"
                  id="create-isOpen"
                  checked={createForm.isOpen}
                  onChange={(e) => setCreateForm({ ...createForm, isOpen: e.target.checked })}
                  className="rounded border-gray-300 text-[var(--color-primary)] focus:ring-[var(--color-primary)] h-4 w-4"
                />
                <label htmlFor="create-isOpen" className="text-sm text-[var(--color-text-primary)] font-medium">
                  Open immediately for individual & group registrations
                </label>
              </div>

              {/* Dynamic Tiers Selection */}
              <div className="border-t border-[var(--color-border)] pt-4">
                <div className="flex justify-between items-center mb-3">
                  <h4 className="font-semibold text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">
                    Ticket Tiers & Pricing
                  </h4>
                  <button
                    type="button"
                    onClick={addCreateTier}
                    className="text-xs font-bold text-[var(--color-primary)] hover:text-[var(--color-primary-hover)] flex items-center gap-1"
                  >
                    <Plus size={14} /> Add Tier
                  </button>
                </div>

                <div className="space-y-3">
                  {createForm.tiers.map((tier, idx) => (
                    <div key={idx} className="flex gap-3 items-end bg-[var(--color-bg-secondary)] p-3 rounded-[var(--radius-sm)] border border-[var(--color-border)]">
                      <div className="flex-[2]">
                        <label className="block text-[10px] font-bold text-[var(--color-text-secondary)] mb-0.5">
                          Tier Name
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. VIP Pass"
                          value={tier.name}
                          onChange={(e) => updateCreateTier(idx, 'name', e.target.value)}
                          className="input bg-white"
                          style={{ minHeight: '36px', padding: '6px 10px' }}
                        />
                      </div>
                      <div className="flex-1">
                        <label className="block text-[10px] font-bold text-[var(--color-text-secondary)] mb-0.5">
                          Price (₹)
                        </label>
                        <input
                          type="number"
                          required
                          min="0"
                          value={tier.price}
                          onChange={(e) => updateCreateTier(idx, 'price', parseFloat(e.target.value) || 0)}
                          className="input bg-white"
                          style={{ minHeight: '36px', padding: '6px 10px' }}
                        />
                      </div>
                      <div className="flex-1">
                        <label className="block text-[10px] font-bold text-[var(--color-text-secondary)] mb-0.5">
                          Capacity
                        </label>
                        <input
                          type="number"
                          required
                          min="1"
                          value={tier.capacity}
                          onChange={(e) => updateCreateTier(idx, 'capacity', parseInt(e.target.value) || 1)}
                          className="input bg-white"
                          style={{ minHeight: '36px', padding: '6px 10px' }}
                        />
                      </div>
                      {createForm.tiers.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeCreateTier(idx)}
                          className="text-red-600 hover:text-red-800 p-2 mb-0.5"
                          title="Remove tier"
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex gap-4 pt-4 border-t border-[var(--color-border)]">
                <button
                  type="submit"
                  className="btn btn-primary flex-1"
                >
                  Create Event
                </button>
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="btn btn-outline flex-1"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ──────────────────────────────────────────────────────────── */}
      {/* MODAL: EDIT EVENT DETAILS                                    */}
      {/* ──────────────────────────────────────────────────────────── */}
      {editingEvent && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[var(--color-bg-surface)] border border-[var(--color-border)] rounded-[var(--radius-md)] shadow-xl w-full max-w-xl max-h-[90vh] overflow-y-auto animate-slide-up p-6 relative">
            <button
              onClick={() => setEditingEvent(null)}
              className="absolute top-4 right-4 text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
            >
              <X size={20} />
            </button>

            <h2 className="section-title mb-6">Edit Event Details</h2>

            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-text-secondary)] mb-1">
                  Event Name *
                </label>
                <input
                  type="text"
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="input"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-text-secondary)] mb-1">
                    Slug *
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.slug}
                    onChange={(e) => setEditForm({ ...editForm, slug: e.target.value })}
                    className="input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-text-secondary)] mb-1">
                    Category *
                  </label>
                  <select
                    value={editForm.category}
                    onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                    className="input select"
                  >
                    <option value="Sports">Sports</option>
                    <option value="Music">Music</option>
                    <option value="Arts">Arts</option>
                    <option value="Conference">Conference</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-text-secondary)] mb-1">
                    Date & Time *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={editForm.date}
                    onChange={(e) => setEditForm({ ...editForm, date: e.target.value })}
                    className="input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-text-secondary)] mb-1">
                    Venue *
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.venue}
                    onChange={(e) => setEditForm({ ...editForm, venue: e.target.value })}
                    className="input"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 py-2">
                <input
                  type="checkbox"
                  id="edit-isOpen"
                  checked={editForm.isOpen}
                  onChange={(e) => setEditForm({ ...editForm, isOpen: e.target.checked })}
                  className="rounded border-gray-300 text-[var(--color-primary)] focus:ring-[var(--color-primary)] h-4 w-4"
                />
                <label htmlFor="edit-isOpen" className="text-sm text-[var(--color-text-primary)] font-medium">
                  Open for individual & group registrations
                </label>
              </div>

              <div className="flex gap-4 pt-4 border-t border-[var(--color-border)]">
                <button
                  type="submit"
                  className="btn btn-primary flex-1"
                >
                  Save Changes
                </button>
                <button
                  type="button"
                  onClick={() => setEditingEvent(null)}
                  className="btn btn-outline flex-1"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ──────────────────────────────────────────────────────────── */}
      {/* MODAL: DELETE EVENT CONFIRMATION                             */}
      {/* ──────────────────────────────────────────────────────────── */}
      {deletingEvent && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[var(--color-bg-surface)] border border-[var(--color-border)] rounded-[var(--radius-md)] shadow-xl w-full max-w-md animate-slide-up p-6 relative">
            <button
              onClick={() => setDeletingEvent(null)}
              className="absolute top-4 right-4 text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
            >
              <X size={20} />
            </button>

            <h2 className="section-title text-red-800 mb-2">Delete Event?</h2>
            <p className="text-sm text-[var(--color-text-primary)] mb-4">
              Are you sure you want to delete the event <strong>"{deletingEvent.name}"</strong>?
            </p>

            <div className="alert alert-error mb-6 py-2 px-3 text-xs leading-relaxed flex items-start gap-2">
              <Info className="alert-icon w-4 h-4 mt-0.5" />
              <span>
                <strong>Warning:</strong> This is a destructive action. Deleting this event will cascade delete allassociated ticket tiers, checkout transactions, team registrations, and issued user credentials. This action cannot be undone.
              </span>
            </div>

            <div className="flex gap-4">
              <button
                onClick={handleDeleteSubmit}
                className="btn btn-primary bg-red-700 hover:bg-red-800 border-red-700 hover:border-red-800 flex-1"
              >
                Yes, Delete Event
              </button>
              <button
                type="button"
                onClick={() => setDeletingEvent(null)}
                className="btn btn-outline flex-1"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

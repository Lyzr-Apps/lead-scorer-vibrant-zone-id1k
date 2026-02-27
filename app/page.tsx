'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { HiOutlineChartBar, HiOutlineEnvelope, HiOutlineUser, HiOutlineCheck, HiOutlineClock, HiOutlineArrowLeft } from 'react-icons/hi2'
import { FiSend, FiTarget, FiUsers, FiActivity, FiEdit, FiCopy, FiTrendingUp, FiMail, FiCheckCircle, FiAlertCircle, FiX } from 'react-icons/fi'
import { AiOutlineFire } from 'react-icons/ai'
import { BsSnow, BsThermometerHalf } from 'react-icons/bs'

// ─── Agent IDs ─────────────────────────────────────────────────────────────────
const MANAGER_AGENT_ID = '69a0fe4ead35e97324df0fe9'
const EMAIL_SENDER_AGENT_ID = '69a0fe65ad35e97324df0feb'

// ─── TypeScript Interfaces ─────────────────────────────────────────────────────
interface LeadFormData {
  lead_name: string
  email: string
  company: string
  website_visits: number
  email_opens: number
  content_downloads: number
  form_submissions: number
  demo_requested: boolean
}

interface DraftEmail {
  subject: string
  body: string
  recipient_email: string
  recipient_name: string
  tone: string
  cta_type: string
}

interface ScoredLead {
  lead_name: string
  company: string
  email: string
  score: number
  tier: string
  rationale: string[]
  engagement_summary: string
  draft_email: DraftEmail
  email_status: 'Draft' | 'Pending' | 'Sent'
  date: string
}

// ─── Sample Data ───────────────────────────────────────────────────────────────
const SAMPLE_LEADS: ScoredLead[] = [
  {
    lead_name: 'Jane Smith',
    company: 'Acme Corp',
    email: 'jane.smith@acme.com',
    score: 78,
    tier: 'Hot',
    rationale: [
      'Demo requested signals strong buying intent (+30 points)',
      '3 form submissions indicate active evaluation (+18 points)',
      '5 content downloads show deep research engagement (+15 points)',
    ],
    engagement_summary: 'High-intent lead with strong multi-channel engagement across demo requests, form submissions, and content consumption.',
    draft_email: {
      subject: 'Following up on your demo request, Jane',
      body: 'Hi Jane,\n\nI noticed you recently requested a demo of our platform. Your team at Acme Corp clearly takes a thoughtful approach.\n\nWould you have 30 minutes this week for a personalized walkthrough?\n\nBest,\n[Your Name]',
      recipient_email: 'jane.smith@acme.com',
      recipient_name: 'Jane Smith',
      tone: 'direct',
      cta_type: 'book_demo',
    },
    email_status: 'Sent',
    date: '2/26/2026',
  },
  {
    lead_name: 'Michael Chen',
    company: 'TechFlow Inc',
    email: 'michael@techflow.io',
    score: 55,
    tier: 'Warm',
    rationale: [
      'Multiple email opens show interest (+12 points)',
      '2 content downloads indicate research phase (+10 points)',
      'Regular website visits suggest ongoing evaluation (+8 points)',
    ],
    engagement_summary: 'Mid-funnel lead showing consistent interest through content consumption and email engagement.',
    draft_email: {
      subject: 'Resources for your evaluation, Michael',
      body: 'Hi Michael,\n\nI noticed you have been reviewing our resources at TechFlow Inc. I would love to share a relevant case study.\n\nBest,\n[Your Name]',
      recipient_email: 'michael@techflow.io',
      recipient_name: 'Michael Chen',
      tone: 'consultative',
      cta_type: 'share_resources',
    },
    email_status: 'Draft',
    date: '2/25/2026',
  },
  {
    lead_name: 'Sarah Johnson',
    company: 'CloudBase',
    email: 'sarah@cloudbase.com',
    score: 25,
    tier: 'Cold',
    rationale: [
      'Few website visits suggest early awareness (+5 points)',
      'Single email open shows minimal engagement (+3 points)',
    ],
    engagement_summary: 'Early-stage lead with minimal engagement. Nurture with educational content.',
    draft_email: {
      subject: 'An introduction to our platform',
      body: 'Hi Sarah,\n\nI wanted to introduce our platform and share how we are helping companies like CloudBase.\n\nBest,\n[Your Name]',
      recipient_email: 'sarah@cloudbase.com',
      recipient_name: 'Sarah Johnson',
      tone: 'educational',
      cta_type: 'learn_more',
    },
    email_status: 'Pending',
    date: '2/24/2026',
  },
]

// ─── Utility: Parse Agent Response ─────────────────────────────────────────────
function parseAgentResponse(result: any) {
  const response = result?.response?.result || result?.response || result
  if (typeof response === 'string') {
    try {
      return JSON.parse(response)
    } catch {
      return null
    }
  }
  return response
}

// ─── ErrorBoundary ─────────────────────────────────────────────────────────────
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ─── Score Circle Component ────────────────────────────────────────────────────
function ScoreCircle({ score, size = 140 }: { score: number; size?: number }) {
  const strokeWidth = 10
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (score / 100) * circumference
  const tierColor = score >= 70 ? '#059669' : score >= 40 ? '#d97706' : '#64748b'

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg width={size} height={size} className="transform -rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="hsl(160, 25%, 90%)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={tierColor}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-1000 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-bold tracking-tight" style={{ color: tierColor }}>
          {score}
        </span>
        <span className="text-xs text-muted-foreground font-medium">/ 100</span>
      </div>
    </div>
  )
}

// ─── Tier Badge Component ──────────────────────────────────────────────────────
function TierBadge({ tier, size = 'md' }: { tier: string; size?: 'sm' | 'md' }) {
  const normalized = (tier ?? '').toLowerCase()
  const baseClasses = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-3 py-1 text-sm'
  if (normalized === 'hot') {
    return (
      <span className={`${baseClasses} inline-flex items-center gap-1 rounded-full font-semibold bg-emerald-100 text-emerald-700 border border-emerald-200`}>
        <AiOutlineFire className="w-3.5 h-3.5" /> Hot
      </span>
    )
  }
  if (normalized === 'warm') {
    return (
      <span className={`${baseClasses} inline-flex items-center gap-1 rounded-full font-semibold bg-amber-100 text-amber-700 border border-amber-200`}>
        <BsThermometerHalf className="w-3.5 h-3.5" /> Warm
      </span>
    )
  }
  return (
    <span className={`${baseClasses} inline-flex items-center gap-1 rounded-full font-semibold bg-slate-100 text-slate-600 border border-slate-200`}>
      <BsSnow className="w-3.5 h-3.5" /> Cold
    </span>
  )
}

// ─── Email Status Badge ────────────────────────────────────────────────────────
function EmailStatusBadge({ status }: { status: string }) {
  const s = (status ?? '').toLowerCase()
  if (s === 'sent') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs rounded-full font-medium bg-emerald-50 text-emerald-600 border border-emerald-200">
        <HiOutlineCheck className="w-3 h-3" /> Sent
      </span>
    )
  }
  if (s === 'pending') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs rounded-full font-medium bg-amber-50 text-amber-600 border border-amber-200">
        <HiOutlineClock className="w-3 h-3" /> Pending
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs rounded-full font-medium bg-slate-50 text-slate-500 border border-slate-200">
      <FiEdit className="w-3 h-3" /> Draft
    </span>
  )
}

// ─── Number Input with +/- Controls ────────────────────────────────────────────
function NumberInput({
  label,
  value,
  onChange,
  icon,
}: {
  label: string
  value: number
  onChange: (v: number) => void
  icon: React.ReactNode
}) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
        {icon}
        {label}
      </label>
      <div className="flex items-center gap-0">
        <button
          type="button"
          onClick={() => onChange(Math.max(0, value - 1))}
          className="h-9 w-9 flex items-center justify-center rounded-l-lg border border-r-0 border-border bg-secondary/50 text-foreground hover:bg-secondary transition-colors text-sm font-medium"
        >
          -
        </button>
        <input
          type="number"
          min={0}
          value={value}
          onChange={(e) => onChange(Math.max(0, parseInt(e.target.value) || 0))}
          className="h-9 w-full border border-border bg-white/60 text-center text-sm font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-ring/30 appearance-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        <button
          type="button"
          onClick={() => onChange(value + 1)}
          className="h-9 w-9 flex items-center justify-center rounded-r-lg border border-l-0 border-border bg-secondary/50 text-foreground hover:bg-secondary transition-colors text-sm font-medium"
        >
          +
        </button>
      </div>
    </div>
  )
}

// ─── Glass Card ────────────────────────────────────────────────────────────────
function GlassCard({
  children,
  className = '',
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={`backdrop-blur-[16px] bg-white/75 border border-white/20 rounded-2xl shadow-md ${className}`}>
      {children}
    </div>
  )
}

// ─── Sidebar Component ─────────────────────────────────────────────────────────
function Sidebar({
  currentScreen,
  onNavigate,
  activeAgentId,
}: {
  currentScreen: string
  onNavigate: (screen: 'dashboard' | 'review') => void
  activeAgentId: string | null
}) {
  return (
    <aside className="w-64 flex-shrink-0 h-screen flex flex-col border-r border-border/50 bg-white/50 backdrop-blur-[16px]">
      {/* Logo */}
      <div className="p-6 border-b border-border/40">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center shadow-sm shadow-primary/20">
            <FiTarget className="w-5 h-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-foreground">LeadPulse</h1>
            <p className="text-[10px] text-muted-foreground font-medium tracking-wider uppercase">Score & Outreach</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-4 space-y-1">
        <button
          onClick={() => onNavigate('dashboard')}
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${currentScreen === 'dashboard' ? 'bg-primary/10 text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground hover:bg-secondary/60'}`}
        >
          <FiActivity className="w-4 h-4" />
          Dashboard
        </button>
        <button
          onClick={() => onNavigate('dashboard')}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-all"
        >
          <FiUsers className="w-4 h-4" />
          Lead History
        </button>
      </nav>

      {/* Gmail Status */}
      <div className="p-4 border-t border-border/40">
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-50/80 border border-emerald-200/60">
          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-xs font-medium text-emerald-700">Gmail Connected</span>
        </div>
      </div>

      {/* Agent Status */}
      <div className="p-4 border-t border-border/40 space-y-2">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground px-1">Agents</p>
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs">
            <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${activeAgentId === MANAGER_AGENT_ID ? 'bg-amber-400 animate-pulse' : 'bg-emerald-400'}`} />
            <span className="text-muted-foreground truncate">Lead Coordinator</span>
          </div>
          <div className="flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs">
            <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${activeAgentId === EMAIL_SENDER_AGENT_ID ? 'bg-amber-400 animate-pulse' : 'bg-emerald-400'}`} />
            <span className="text-muted-foreground truncate">Email Sender</span>
          </div>
        </div>
      </div>
    </aside>
  )
}

// ─── Confirmation Dialog ───────────────────────────────────────────────────────
function ConfirmDialog({
  isOpen,
  onConfirm,
  onCancel,
  recipientEmail,
  subject,
}: {
  isOpen: boolean
  onConfirm: () => void
  onCancel: () => void
  recipientEmail: string
  subject: string
}) {
  if (!isOpen) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm">
      <GlassCard className="p-6 max-w-md w-full mx-4 shadow-xl bg-white/90">
        <div className="flex items-start gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
            <FiSend className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-foreground">Confirm Send</h3>
            <p className="text-sm text-muted-foreground mt-1">
              Send email to <span className="font-medium text-foreground">{recipientEmail}</span>?
            </p>
            <p className="text-xs text-muted-foreground mt-1 truncate">
              Subject: {subject}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 justify-end">
          <button
            onClick={onCancel}
            className="px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground rounded-xl border border-border hover:bg-secondary/60 transition-all"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="px-4 py-2 text-sm font-medium bg-primary text-primary-foreground rounded-xl hover:opacity-90 transition-all shadow-sm shadow-primary/20"
          >
            Send Email
          </button>
        </div>
      </GlassCard>
    </div>
  )
}

// ─── Dashboard Screen ──────────────────────────────────────────────────────────
function DashboardScreen({
  formData,
  setFormData,
  isScoring,
  scoringError,
  onScoreAndDraft,
  leadHistory,
  onSelectLead,
  showSample,
}: {
  formData: LeadFormData
  setFormData: React.Dispatch<React.SetStateAction<LeadFormData>>
  isScoring: boolean
  scoringError: string | null
  onScoreAndDraft: () => void
  leadHistory: ScoredLead[]
  onSelectLead: (lead: ScoredLead) => void
  showSample: boolean
}) {
  const displayLeads = showSample && leadHistory.length === 0 ? SAMPLE_LEADS : leadHistory
  const isFormValid = formData.lead_name.trim() !== '' && formData.email.trim() !== '' && formData.company.trim() !== ''

  return (
    <div className="space-y-6">
      {/* Lead Input Form */}
      <GlassCard className="p-6">
        <div className="flex items-center gap-2.5 mb-5">
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
            <HiOutlineUser className="w-4 h-4 text-primary" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-foreground tracking-tight">New Lead</h2>
            <p className="text-xs text-muted-foreground">Enter lead engagement data to score and draft outreach</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Lead Name */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Lead Name *</label>
            <input
              type="text"
              placeholder="Jane Smith"
              value={formData.lead_name}
              onChange={(e) => setFormData((prev) => ({ ...prev, lead_name: e.target.value }))}
              className="w-full h-9 px-3 rounded-lg border border-border bg-white/60 text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-ring/30 transition-all"
            />
          </div>

          {/* Email */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Email *</label>
            <input
              type="email"
              placeholder="jane@company.com"
              value={formData.email}
              onChange={(e) => setFormData((prev) => ({ ...prev, email: e.target.value }))}
              className="w-full h-9 px-3 rounded-lg border border-border bg-white/60 text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-ring/30 transition-all"
            />
          </div>

          {/* Company */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Company *</label>
            <input
              type="text"
              placeholder="Acme Corp"
              value={formData.company}
              onChange={(e) => setFormData((prev) => ({ ...prev, company: e.target.value }))}
              className="w-full h-9 px-3 rounded-lg border border-border bg-white/60 text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-ring/30 transition-all"
            />
          </div>

          {/* Demo Requested Toggle */}
          <div className="space-y-1.5 flex flex-col justify-end">
            <label className="text-xs font-medium text-muted-foreground">Demo Requested</label>
            <button
              type="button"
              onClick={() => setFormData((prev) => ({ ...prev, demo_requested: !prev.demo_requested }))}
              className={`relative inline-flex h-9 w-[68px] items-center rounded-full transition-colors ${formData.demo_requested ? 'bg-primary' : 'bg-border'}`}
            >
              <span className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition-transform ${formData.demo_requested ? 'translate-x-[38px]' : 'translate-x-1.5'}`} />
              <span className={`absolute text-[10px] font-semibold ${formData.demo_requested ? 'left-2.5 text-primary-foreground' : 'right-2.5 text-muted-foreground'}`}>
                {formData.demo_requested ? 'Yes' : 'No'}
              </span>
            </button>
          </div>

          {/* Number Inputs */}
          <NumberInput
            label="Website Visits"
            value={formData.website_visits}
            onChange={(v) => setFormData((prev) => ({ ...prev, website_visits: v }))}
            icon={<FiTrendingUp className="w-3 h-3" />}
          />
          <NumberInput
            label="Email Opens"
            value={formData.email_opens}
            onChange={(v) => setFormData((prev) => ({ ...prev, email_opens: v }))}
            icon={<HiOutlineEnvelope className="w-3 h-3" />}
          />
          <NumberInput
            label="Content Downloads"
            value={formData.content_downloads}
            onChange={(v) => setFormData((prev) => ({ ...prev, content_downloads: v }))}
            icon={<HiOutlineChartBar className="w-3 h-3" />}
          />
          <NumberInput
            label="Form Submissions"
            value={formData.form_submissions}
            onChange={(v) => setFormData((prev) => ({ ...prev, form_submissions: v }))}
            icon={<FiEdit className="w-3 h-3" />}
          />
        </div>

        {/* Error Message */}
        {scoringError && (
          <div className="mt-4 flex items-center gap-2 px-3 py-2.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
            <FiAlertCircle className="w-4 h-4 flex-shrink-0" />
            {scoringError}
          </div>
        )}

        {/* CTA Button */}
        <div className="mt-5 flex items-center gap-3">
          <button
            onClick={onScoreAndDraft}
            disabled={!isFormValid || isScoring}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-primary text-primary-foreground shadow-md shadow-primary/20 hover:opacity-90 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isScoring ? (
              <>
                <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Scoring Lead...
              </>
            ) : (
              <>
                <FiTarget className="w-4 h-4" />
                Score & Draft
              </>
            )}
          </button>
          {!isFormValid && (
            <span className="text-xs text-muted-foreground">Fill in name, email, and company to continue</span>
          )}
        </div>
      </GlassCard>

      {/* Lead History */}
      <GlassCard className="p-6">
        <div className="flex items-center gap-2.5 mb-4">
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
            <FiUsers className="w-4 h-4 text-primary" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-foreground tracking-tight">Lead History</h2>
            <p className="text-xs text-muted-foreground">{displayLeads.length} scored lead{displayLeads.length !== 1 ? 's' : ''}</p>
          </div>
        </div>

        {displayLeads.length === 0 ? (
          <div className="text-center py-12">
            <div className="w-14 h-14 rounded-2xl bg-secondary/80 flex items-center justify-center mx-auto mb-3">
              <FiTarget className="w-6 h-6 text-muted-foreground" />
            </div>
            <p className="text-sm font-medium text-foreground mb-1">No leads scored yet</p>
            <p className="text-xs text-muted-foreground">Score your first lead to get started</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/60">
                  <th className="text-left py-2.5 px-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Lead</th>
                  <th className="text-left py-2.5 px-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Company</th>
                  <th className="text-center py-2.5 px-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Score</th>
                  <th className="text-center py-2.5 px-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Tier</th>
                  <th className="text-center py-2.5 px-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Email</th>
                  <th className="text-right py-2.5 px-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Date</th>
                </tr>
              </thead>
              <tbody>
                {displayLeads.map((lead, idx) => (
                  <tr
                    key={`${lead.email}-${idx}`}
                    onClick={() => onSelectLead(lead)}
                    className="border-b border-border/30 hover:bg-primary/5 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-3">
                      <div className="font-medium text-foreground">{lead.lead_name}</div>
                      <div className="text-xs text-muted-foreground">{lead.email}</div>
                    </td>
                    <td className="py-3 px-3 text-muted-foreground">{lead.company}</td>
                    <td className="py-3 px-3 text-center">
                      <span className="font-bold text-foreground">{lead.score}</span>
                    </td>
                    <td className="py-3 px-3 text-center">
                      <TierBadge tier={lead.tier} size="sm" />
                    </td>
                    <td className="py-3 px-3 text-center">
                      <EmailStatusBadge status={lead.email_status} />
                    </td>
                    <td className="py-3 px-3 text-right text-xs text-muted-foreground">{lead.date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>
    </div>
  )
}

// ─── Review Screen ─────────────────────────────────────────────────────────────
function ReviewScreen({
  currentResult,
  editedSubject,
  setEditedSubject,
  editedBody,
  setEditedBody,
  isSending,
  sendError,
  sendSuccess,
  onBack,
  onShowConfirm,
}: {
  currentResult: ScoredLead
  editedSubject: string
  setEditedSubject: (v: string) => void
  editedBody: string
  setEditedBody: (v: string) => void
  isSending: boolean
  sendError: string | null
  sendSuccess: boolean
  onBack: () => void
  onShowConfirm: () => void
}) {
  return (
    <div className="space-y-6">
      {/* Success Banner */}
      {sendSuccess && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-emerald-50 border border-emerald-200 shadow-sm">
          <FiCheckCircle className="w-5 h-5 text-emerald-600 flex-shrink-0" />
          <div>
            <p className="text-sm font-semibold text-emerald-800">Email sent successfully!</p>
            <p className="text-xs text-emerald-600">Redirecting to dashboard in a moment...</p>
          </div>
        </div>
      )}

      {/* Back button */}
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
      >
        <HiOutlineArrowLeft className="w-4 h-4" />
        Back to Dashboard
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Score Card Panel */}
        <GlassCard className="p-6">
          <div className="flex items-center gap-2.5 mb-5">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <HiOutlineChartBar className="w-4 h-4 text-primary" />
            </div>
            <h2 className="text-base font-semibold text-foreground tracking-tight">Lead Score</h2>
          </div>

          {/* Score Circle + Tier */}
          <div className="flex flex-col items-center mb-6">
            <ScoreCircle score={currentResult.score} />
            <div className="mt-3">
              <TierBadge tier={currentResult.tier} />
            </div>
          </div>

          {/* Lead Info */}
          <div className="space-y-3 mb-5">
            <div className="flex items-center gap-2 p-3 rounded-xl bg-secondary/40">
              <HiOutlineUser className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground truncate">{currentResult.lead_name}</p>
                <p className="text-xs text-muted-foreground truncate">{currentResult.email}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 p-3 rounded-xl bg-secondary/40">
              <FiActivity className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              <p className="text-sm font-medium text-foreground">{currentResult.company}</p>
            </div>
          </div>

          {/* Engagement Summary */}
          {currentResult.engagement_summary && (
            <div className="mb-5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Engagement Summary</h3>
              <p className="text-sm text-foreground leading-relaxed">{currentResult.engagement_summary}</p>
            </div>
          )}

          {/* Rationale */}
          {Array.isArray(currentResult.rationale) && currentResult.rationale.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Scoring Rationale</h3>
              <ul className="space-y-2">
                {currentResult.rationale.map((r, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-foreground">
                    <FiCheckCircle className="w-3.5 h-3.5 text-primary mt-0.5 flex-shrink-0" />
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Email Tone & CTA */}
          <div className="mt-5 flex items-center gap-2">
            {currentResult.draft_email?.tone && (
              <span className="text-xs px-2.5 py-1 rounded-full bg-secondary text-secondary-foreground font-medium capitalize">
                Tone: {currentResult.draft_email.tone}
              </span>
            )}
            {currentResult.draft_email?.cta_type && (
              <span className="text-xs px-2.5 py-1 rounded-full bg-secondary text-secondary-foreground font-medium">
                CTA: {(currentResult.draft_email.cta_type ?? '').replace(/_/g, ' ')}
              </span>
            )}
          </div>
        </GlassCard>

        {/* Email Draft Panel */}
        <GlassCard className="p-6 flex flex-col">
          <div className="flex items-center gap-2.5 mb-5">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <FiMail className="w-4 h-4 text-primary" />
            </div>
            <h2 className="text-base font-semibold text-foreground tracking-tight">Email Draft</h2>
          </div>

          {/* Recipient Pill */}
          <div className="mb-4">
            <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Recipient</label>
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-secondary/60 border border-border/60">
              <HiOutlineEnvelope className="w-3.5 h-3.5 text-muted-foreground" />
              <span className="text-sm text-foreground font-medium">{currentResult.draft_email?.recipient_name ?? currentResult.lead_name}</span>
              <span className="text-xs text-muted-foreground">{currentResult.draft_email?.recipient_email ?? currentResult.email}</span>
            </div>
          </div>

          {/* Subject */}
          <div className="mb-4 space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Subject</label>
            <input
              type="text"
              value={editedSubject}
              onChange={(e) => setEditedSubject(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-border bg-white/60 text-sm font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-ring/30 transition-all"
            />
          </div>

          {/* Body */}
          <div className="flex-1 mb-4 space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Body</label>
            <textarea
              value={editedBody}
              onChange={(e) => setEditedBody(e.target.value)}
              rows={12}
              className="w-full px-3 py-2.5 rounded-xl border border-border bg-white/60 text-sm text-foreground leading-relaxed resize-none focus:outline-none focus:ring-2 focus:ring-ring/30 transition-all"
            />
          </div>

          {/* Error */}
          {sendError && (
            <div className="mb-4 flex items-center gap-2 px-3 py-2.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
              <FiAlertCircle className="w-4 h-4 flex-shrink-0" />
              {sendError}
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center gap-3 mt-auto">
            <button
              onClick={onShowConfirm}
              disabled={isSending || sendSuccess || !editedSubject.trim() || !editedBody.trim()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-primary text-primary-foreground shadow-md shadow-primary/20 hover:opacity-90 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSending ? (
                <>
                  <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Sending...
                </>
              ) : (
                <>
                  <FiSend className="w-4 h-4" />
                  Approve & Send
                </>
              )}
            </button>
            <button
              onClick={onBack}
              className="px-4 py-2.5 rounded-xl text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-secondary/60 border border-transparent hover:border-border transition-all"
            >
              Discard
            </button>
          </div>
        </GlassCard>
      </div>
    </div>
  )
}

// ─── Main Page ─────────────────────────────────────────────────────────────────
export default function Page() {
  // Navigation
  const [currentScreen, setCurrentScreen] = useState<'dashboard' | 'review'>('dashboard')

  // Sample data toggle
  const [showSample, setShowSample] = useState(false)

  // Lead form
  const [formData, setFormData] = useState<LeadFormData>({
    lead_name: '',
    email: '',
    company: '',
    website_visits: 0,
    email_opens: 0,
    content_downloads: 0,
    form_submissions: 0,
    demo_requested: false,
  })

  // Agent states
  const [isScoring, setIsScoring] = useState(false)
  const [isSending, setIsSending] = useState(false)
  const [scoringError, setScoringError] = useState<string | null>(null)
  const [sendError, setSendError] = useState<string | null>(null)
  const [sendSuccess, setSendSuccess] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  // Results
  const [currentResult, setCurrentResult] = useState<ScoredLead | null>(null)
  const [editedSubject, setEditedSubject] = useState('')
  const [editedBody, setEditedBody] = useState('')

  // Lead history
  const [leadHistory, setLeadHistory] = useState<ScoredLead[]>([])

  // Confirmation dialog
  const [showConfirmDialog, setShowConfirmDialog] = useState(false)

  // ─── Sample Data Toggle ──────────────────────────────────────────────
  useEffect(() => {
    if (showSample && formData.lead_name === '' && formData.email === '' && formData.company === '') {
      setFormData({
        lead_name: 'Jane Smith',
        email: 'jane@acme.com',
        company: 'Acme Corp',
        website_visits: 12,
        email_opens: 8,
        content_downloads: 5,
        form_submissions: 3,
        demo_requested: true,
      })
    }
    if (!showSample && formData.lead_name === 'Jane Smith' && formData.email === 'jane@acme.com') {
      setFormData({
        lead_name: '',
        email: '',
        company: '',
        website_visits: 0,
        email_opens: 0,
        content_downloads: 0,
        form_submissions: 0,
        demo_requested: false,
      })
    }
  }, [showSample])

  // ─── Score & Draft Handler ───────────────────────────────────────────
  const handleScoreAndDraft = useCallback(async () => {
    setIsScoring(true)
    setScoringError(null)
    setActiveAgentId(MANAGER_AGENT_ID)

    try {
      const result = await callAIAgent(JSON.stringify(formData), MANAGER_AGENT_ID)

      if (result.success) {
        const data = parseAgentResponse(result)

        if (data && data.score !== undefined) {
          const scoredLead: ScoredLead = {
            lead_name: data.lead_name || formData.lead_name,
            company: data.company || formData.company,
            email: data.email || formData.email,
            score: typeof data.score === 'number' ? data.score : parseInt(data.score) || 0,
            tier: data.tier || (data.score >= 70 ? 'Hot' : data.score >= 40 ? 'Warm' : 'Cold'),
            rationale: Array.isArray(data.rationale) ? data.rationale : [],
            engagement_summary: data.engagement_summary || '',
            draft_email: {
              subject: data.draft_email?.subject || '',
              body: data.draft_email?.body || '',
              recipient_email: data.draft_email?.recipient_email || formData.email,
              recipient_name: data.draft_email?.recipient_name || formData.lead_name,
              tone: data.draft_email?.tone || '',
              cta_type: data.draft_email?.cta_type || '',
            },
            email_status: 'Draft',
            date: new Date().toLocaleDateString(),
          }

          setCurrentResult(scoredLead)
          setEditedSubject(scoredLead.draft_email.subject)
          setEditedBody(scoredLead.draft_email.body)
          setCurrentScreen('review')
          setLeadHistory((prev) => [scoredLead, ...prev])
        } else {
          setScoringError('Invalid response from agent. Please try again.')
        }
      } else {
        setScoringError(result.error || 'Failed to score lead. Please try again.')
      }
    } catch {
      setScoringError('Network error. Please try again.')
    } finally {
      setIsScoring(false)
      setActiveAgentId(null)
    }
  }, [formData])

  // ─── Send Email Handler ──────────────────────────────────────────────
  const handleSendEmail = useCallback(async () => {
    if (!currentResult) return
    setShowConfirmDialog(false)
    setIsSending(true)
    setSendError(null)
    setActiveAgentId(EMAIL_SENDER_AGENT_ID)

    try {
      const message = `Send an email to ${currentResult.email} with subject: ${editedSubject} and body: ${editedBody}`
      const result = await callAIAgent(message, EMAIL_SENDER_AGENT_ID)

      if (result.success) {
        setSendSuccess(true)
        setLeadHistory((prev) =>
          prev.map((lead) =>
            lead.email === currentResult.email && lead.date === currentResult.date
              ? { ...lead, email_status: 'Sent' as const }
              : lead
          )
        )
        setTimeout(() => {
          setCurrentScreen('dashboard')
          setCurrentResult(null)
          setSendSuccess(false)
          setFormData({
            lead_name: '',
            email: '',
            company: '',
            website_visits: 0,
            email_opens: 0,
            content_downloads: 0,
            form_submissions: 0,
            demo_requested: false,
          })
        }, 3000)
      } else {
        setSendError(result.error || 'Failed to send email. Please try again.')
      }
    } catch {
      setSendError('Network error. Please try again.')
    } finally {
      setIsSending(false)
      setActiveAgentId(null)
    }
  }, [currentResult, editedSubject, editedBody])

  // ─── Select Lead from History ────────────────────────────────────────
  const handleSelectLead = useCallback((lead: ScoredLead) => {
    setCurrentResult(lead)
    setEditedSubject(lead.draft_email?.subject ?? '')
    setEditedBody(lead.draft_email?.body ?? '')
    setSendSuccess(false)
    setSendError(null)
    setCurrentScreen('review')
  }, [])

  // ─── Navigate ────────────────────────────────────────────────────────
  const handleNavigate = useCallback((screen: 'dashboard' | 'review') => {
    setCurrentScreen(screen)
    setSendSuccess(false)
    setSendError(null)
    setScoringError(null)
  }, [])

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex" style={{ background: 'linear-gradient(135deg, hsl(160, 40%, 94%) 0%, hsl(180, 35%, 93%) 30%, hsl(160, 35%, 95%) 60%, hsl(140, 40%, 94%) 100%)' }}>
        {/* Sidebar */}
        <Sidebar currentScreen={currentScreen} onNavigate={handleNavigate} activeAgentId={activeAgentId} />

        {/* Main Content */}
        <main className="flex-1 flex flex-col min-h-screen overflow-y-auto">
          {/* Top Header */}
          <header className="flex-shrink-0 px-8 py-4 border-b border-border/30 bg-white/30 backdrop-blur-[8px] flex items-center justify-between">
            <div>
              <h1 className="text-lg font-bold tracking-tight text-foreground">
                {currentScreen === 'dashboard' ? 'Dashboard' : 'Review Lead'}
              </h1>
              <p className="text-xs text-muted-foreground">
                {currentScreen === 'dashboard'
                  ? 'Score leads and manage outreach'
                  : `Reviewing ${currentResult?.lead_name ?? 'lead'}`}
              </p>
            </div>
            <div className="flex items-center gap-3">
              {/* Sample Data Toggle */}
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <span className="text-xs font-medium text-muted-foreground">Sample Data</span>
                <button
                  type="button"
                  onClick={() => setShowSample((prev) => !prev)}
                  className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${showSample ? 'bg-primary' : 'bg-border'}`}
                >
                  <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition-transform ${showSample ? 'translate-x-[18px]' : 'translate-x-[3px]'}`} />
                </button>
              </label>
            </div>
          </header>

          {/* Page Content */}
          <div className="flex-1 p-8">
            {currentScreen === 'dashboard' ? (
              <DashboardScreen
                formData={formData}
                setFormData={setFormData}
                isScoring={isScoring}
                scoringError={scoringError}
                onScoreAndDraft={handleScoreAndDraft}
                leadHistory={leadHistory}
                onSelectLead={handleSelectLead}
                showSample={showSample}
              />
            ) : currentResult ? (
              <ReviewScreen
                currentResult={currentResult}
                editedSubject={editedSubject}
                setEditedSubject={setEditedSubject}
                editedBody={editedBody}
                setEditedBody={setEditedBody}
                isSending={isSending}
                sendError={sendError}
                sendSuccess={sendSuccess}
                onBack={() => handleNavigate('dashboard')}
                onShowConfirm={() => setShowConfirmDialog(true)}
              />
            ) : (
              <div className="flex items-center justify-center py-20">
                <div className="text-center">
                  <FiTarget className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                  <p className="text-sm text-muted-foreground">No lead selected. Go back to dashboard.</p>
                  <button
                    onClick={() => handleNavigate('dashboard')}
                    className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                  >
                    <HiOutlineArrowLeft className="w-4 h-4" />
                    Dashboard
                  </button>
                </div>
              </div>
            )}
          </div>
        </main>

        {/* Confirmation Dialog */}
        <ConfirmDialog
          isOpen={showConfirmDialog}
          onConfirm={handleSendEmail}
          onCancel={() => setShowConfirmDialog(false)}
          recipientEmail={currentResult?.email ?? ''}
          subject={editedSubject}
        />
      </div>
    </ErrorBoundary>
  )
}

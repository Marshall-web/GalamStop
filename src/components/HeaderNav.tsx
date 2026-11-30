import { Menu, User, X } from 'lucide-react';
import { useState } from 'react';
import type { NavSection } from '../types/terrascope';

interface HeaderNavProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  operator: { name: string; role: string; organization: string };
  stacStatus: 'connected' | 'checking' | 'limited';
}

const NAV_ITEMS: Array<{ id: NavSection; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'monitor', label: 'Monitor' },
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'discover', label: 'Discover' },
  { id: 'reports', label: 'Reports' },
];

export function HeaderNav({
  activeSection,
  onSelectSection,
  operator,
  stacStatus,
}: HeaderNavProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-40">
      <div className="flex items-center justify-between gap-4 px-4 py-3.5 md:px-[calc(44*var(--u))] md:pt-[calc(24*var(--u))] md:pb-3">
        {/* Zone 1: Brand wordmark + abstract Earth-orbit contour symbol */}
        <button
          type="button"
          onClick={() => {
            onSelectSection('overview');
            setMobileMenuOpen(false);
          }}
          className="pointer-events-auto group flex items-center gap-2.5 text-left focus:outline-none focus-visible:ring-1 focus-visible:ring-[#A7D66D] whitespace-nowrap shrink-0"
          aria-label="TerraScope Overview"
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 28 28"
            fill="none"
            className="h-5 w-5 md:h-[calc(24*var(--u))] md:w-[calc(24*var(--u))] text-[#F5EFE2] transition-transform duration-300 group-hover:rotate-12"
            aria-hidden="true"
          >
            <circle cx="14" cy="14" r="10.5" stroke="currentColor" strokeWidth="1.2" strokeOpacity="0.45" />
            <ellipse
              cx="14"
              cy="14"
              rx="12.5"
              ry="5.2"
              transform="rotate(-24 14 14)"
              stroke="#A7D66D"
              strokeWidth="1.35"
            />
            <circle cx="14" cy="14" r="2.2" fill="#F5EFE2" />
          </svg>
          <span
            className="font-sans-ui font-medium tracking-[-0.02em] text-[#F5EFE2]"
            style={{ fontSize: 'clamp(1.125rem, calc(26 * var(--u)), 1.75rem)' }}
          >
            TerraScope
          </span>
        </button>

        {/* Zone 2: Desktop Navigation Links */}
        <nav
          aria-label="Primary"
          className="pointer-events-auto hidden md:flex items-center gap-8"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                className={`relative py-1 uppercase transition-colors duration-200 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#A7D66D] ${
                  isActive
                    ? 'text-[#F5EFE2]'
                    : 'text-[#9BA69B] hover:text-[#F5EFE2]'
                }`}
                style={{
                  fontSize: 'clamp(11px, calc(13 * var(--u)), 14px)',
                  letterSpacing: '0.14em',
                  fontWeight: isActive ? 600 : 500,
                }}
              >
                {item.label}
                <span
                  className={`absolute inset-x-0 -bottom-0.5 h-[1.5px] bg-[#A7D66D] transition-opacity duration-200 ${
                    isActive ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Operator profile control + live status indicator + mobile menu button */}
        <div className="pointer-events-auto relative flex items-center gap-3 shrink-0">
          <div
            className="hidden sm:flex items-center gap-2 text-[11px] uppercase tracking-[0.12em] text-[#9BA69B] whitespace-nowrap"
            title={
              stacStatus === 'connected'
                ? 'Earth Observation Catalog Connected'
                : stacStatus === 'checking'
                  ? 'Connecting to Earth Observation Catalog'
                  : 'Local Baseline Mode (Catalog Offline)'
            }
          >
            <span
              className={`inline-block h-2 w-2 rounded-full ${
                stacStatus === 'connected'
                  ? 'bg-[#A7D66D]'
                  : stacStatus === 'checking'
                    ? 'bg-[#E7AD4B]'
                    : 'bg-[#9BA69B]'
              }`}
              aria-hidden="true"
            />
            <span className="hidden lg:inline">
              {stacStatus === 'connected'
                ? 'EO Live'
                : stacStatus === 'checking'
                  ? 'Connecting'
                  : 'Baseline'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setProfileOpen((v) => !v)}
            className="flex h-9 w-9 md:h-9 md:w-9 items-center justify-center rounded-full border border-[#F5EFE2]/20 bg-[#111713]/75 text-[#F5EFE2] backdrop-blur-md transition-colors hover:border-[#A7D66D]/70 hover:text-[#A7D66D] focus:outline-none focus-visible:ring-1 focus-visible:ring-[#A7D66D]"
            aria-label="Operator profile"
            aria-expanded={profileOpen}
          >
            <User className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#F5EFE2]/20 bg-[#111713]/80 text-[#F5EFE2] backdrop-blur-md md:hidden"
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>

          {profileOpen && (
            <div className="absolute right-0 top-12 w-64 rounded-lg border border-[#F5EFE2]/12 bg-[#111713]/95 p-4 text-left shadow-2xl backdrop-blur-xl">
              <p className="text-xs uppercase tracking-[0.12em] text-[#9BA69B]">Operator Session</p>
              <p className="mt-1.5 text-sm font-semibold text-[#F5EFE2]">{operator.name}</p>
              <p className="text-xs text-[#9BA69B]">{operator.role}</p>
              <p className="mt-2 border-t border-[#F5EFE2]/10 pt-2 text-[11px] text-[#9BA69B]">
                {operator.organization}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Compact mobile navigation drawer */}
      {mobileMenuOpen && (
        <div className="pointer-events-auto mx-4 mt-1 rounded-lg border border-[#F5EFE2]/15 bg-[#111713]/95 p-3 backdrop-blur-xl md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectSection(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`flex items-center justify-between rounded px-3 py-2.5 text-left text-xs uppercase tracking-[0.14em] transition-colors ${
                    isActive
                      ? 'bg-[#A7D66D]/15 text-[#F5EFE2] font-semibold'
                      : 'text-[#9BA69B] hover:bg-[#F5EFE2]/5 hover:text-[#F5EFE2]'
                  }`}
                >
                  <span>{item.label}</span>
                  {isActive && <span className="h-1.5 w-1.5 rounded-full bg-[#A7D66D]" />}
                </button>
              );
            })}
          </nav>
        </div>
      )}
    </header>
  );
}

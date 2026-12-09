'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { List, X } from '@phosphor-icons/react';

export const SIDEBAR_ID = 'erp-sidebar';
export const CONTENT_ID = 'erp-content';

type DrawerState = { open: boolean; setOpen: (open: boolean) => void; buttonRef: React.RefObject<HTMLButtonElement> };
const DrawerContext = createContext<DrawerState | null>(null);

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Client frame for the ERP shell. On large screens the sidebar is persistent; below `lg`
 * it becomes a drawer opened by <MenuButton>: focus moves into it, Tab is trapped,
 * Escape or the backdrop closes it, and focus returns to the menu button.
 */
export function ShellFrame({ children }: { children: ReactNode }) {
  const [open, setOpenState] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();

  const setOpen = useCallback((next: boolean) => {
    setOpenState(next);
    if (!next) {
      document.getElementById(CONTENT_ID)?.removeAttribute('inert');
      buttonRef.current?.focus();
    }
  }, []);

  // Close the drawer after navigating.
  useEffect(() => { setOpenState(false); }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const sidebar = document.getElementById(SIDEBAR_ID);
    const content = document.getElementById(CONTENT_ID);
    // Page content behind the open drawer is removed from the tab order and the accessibility tree.
    content?.setAttribute('inert', '');
    const first = sidebar?.querySelector<HTMLElement>(FOCUSABLE);
    first?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') { event.preventDefault(); setOpen(false); return; }
      if (event.key !== 'Tab' || !sidebar) return;
      const items = Array.from(sidebar.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((item) => item.offsetParent !== null);
      if (items.length === 0) return;
      const firstItem = items[0]!;
      const lastItem = items[items.length - 1]!;
      if (event.shiftKey && document.activeElement === firstItem) { event.preventDefault(); lastItem.focus(); }
      else if (!event.shiftKey && document.activeElement === lastItem) { event.preventDefault(); firstItem.focus(); }
      else if (!sidebar.contains(document.activeElement)) { event.preventDefault(); firstItem.focus(); }
    }
    // The drawer only exists below lg; leaving that range closes it.
    const desktop = window.matchMedia('(min-width: 1024px)');
    function onResize() { if (desktop.matches) setOpenState(false); }
    document.addEventListener('keydown', onKeyDown);
    desktop.addEventListener('change', onResize);
    return () => {
      content?.removeAttribute('inert');
      document.removeEventListener('keydown', onKeyDown);
      desktop.removeEventListener('change', onResize);
    };
  }, [open, setOpen]);

  return (
    <DrawerContext.Provider value={{ open, setOpen, buttonRef }}>
      <div data-nav-open={open ? 'true' : 'false'} className="group/shell app-backdrop min-h-screen text-ink print:min-h-0 print:bg-white">
        {children}
        {open && (
          <div aria-hidden="true" onClick={() => setOpen(false)}
            className="fixed inset-0 z-30 bg-nav/50 lg:hidden print:hidden" />
        )}
      </div>
    </DrawerContext.Provider>
  );
}

/** Header button that opens the navigation drawer below 1024px. */
export function MenuButton() {
  const state = useContext(DrawerContext);
  if (!state) return null;
  const { open, setOpen, buttonRef } = state;
  return (
    <button ref={buttonRef} type="button" aria-expanded={open} aria-controls={SIDEBAR_ID}
      aria-label={open ? 'Close navigation menu' : 'Open navigation menu'} title={open ? 'Close menu' : 'Menu'}
      onClick={() => setOpen(!open)}
      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-control border border-line-strong bg-surface text-ink hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 lg:hidden">
      {open ? <X size={20} aria-hidden="true" /> : <List size={20} aria-hidden="true" />}
    </button>
  );
}

/** Close button shown inside the drawer on small screens. */
export function DrawerCloseButton() {
  const state = useContext(DrawerContext);
  if (!state) return null;
  return (
    <button type="button" onClick={() => state.setOpen(false)} aria-label="Close navigation menu" title="Close menu"
      className="inline-flex h-10 w-10 items-center justify-center rounded-control text-white hover:bg-nav-active focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nav-focus lg:hidden">
      <X size={20} aria-hidden="true" />
    </button>
  );
}

/**
 * Sidebar navigation link. `aria-current="page"` marks the item for the current URL;
 * a parent with sub-items (Human Resources) is highlighted as the open section instead.
 */
export function SidebarLink({ href, currentPath, exact = false, parent = false, level = 0, icon, children }: {
  href: string;
  currentPath: string;
  exact?: boolean;
  parent?: boolean;
  level?: 0 | 1;
  icon?: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname() ?? currentPath;
  const inSection = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
  const current = parent ? pathname === href : inSection;
  const base = 'relative flex min-h-10 items-center gap-3 rounded-control text-sm transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nav-focus';
  const indent = level === 1 ? 'ml-5 min-h-9 pl-4 pr-3' : 'px-3';
  const state = current
    ? 'bg-nav-active font-semibold text-white before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-full before:bg-nav-focus'
    : inSection
      ? 'font-semibold text-white hover:bg-nav-active'
      : 'font-medium text-nav-muted hover:bg-nav-active hover:text-white';
  return (
    <Link href={href} aria-current={current ? 'page' : undefined} className={`${base} ${indent} ${state}`}>
      {icon}
      <span className="min-w-0 truncate">{children}</span>
    </Link>
  );
}

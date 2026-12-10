import React, { useRef } from 'react';
import { EditorialFooter } from './EditorialFooter';

interface HiddenFooterSceneProps {
  foreground: React.ReactNode;
  onNavigate: (to: string) => void;
  onOpenCookiePreferences: () => void;
  isAuthenticated: boolean;
}

/**
 * Compact layered hidden-footer scene:
 * - Foreground section sits above (z-20) in normal document flow with a subtle edge shadow.
 * - Stationary EditorialFooter sits underneath (z-10, sticky bottom-0) at its natural compact height
 *   with zero full-viewport reservations or oversized scroll tracks.
 */
export const HiddenFooterScene: React.FC<HiddenFooterSceneProps> = ({
  foreground,
  onNavigate,
  onOpenCookiePreferences,
  isAuthenticated,
}) => {
  const foregroundRef = useRef<HTMLDivElement>(null);

  return (
    <div data-hidden-footer-scene="true" className="relative w-full">
      <div
        ref={foregroundRef}
        data-footer-foreground="true"
        className="relative z-20 w-full will-change-transform shadow-[0_22px_52px_rgba(24,33,59,0.22)] dark:shadow-[0_22px_52px_rgba(0,0,0,0.72)]"
      >
        {foreground}
      </div>

      <EditorialFooter
        onNavigate={onNavigate}
        onOpenCookiePreferences={onOpenCookiePreferences}
        isAuthenticated={isAuthenticated}
        foregroundRef={foregroundRef}
      />
    </div>
  );
};

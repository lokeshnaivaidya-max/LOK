import React from 'react';
import { EditorialFooter } from './EditorialFooter';

interface HiddenFooterSceneProps {
  foreground: React.ReactNode;
  onNavigate: (to: string) => void;
  onOpenCookiePreferences: () => void;
  isAuthenticated: boolean;
}

/**
 * Compact two-layer hidden-footer composition:
 * - Foreground section sits above (z-20) in natural flow with a crisp shadow edge.
 * - Stationary EditorialFooter sits underneath (z-10, sticky bottom-0) without
 *   any oversized scroll track or viewport-tall reservation.
 */
export const HiddenFooterScene: React.FC<HiddenFooterSceneProps> = ({
  foreground,
  onNavigate,
  onOpenCookiePreferences,
  isAuthenticated,
}) => {
  const foregroundRef = React.useRef<HTMLDivElement>(null);

  return (
    <div data-hidden-footer-scene="true" className="relative w-full">
      <div
        data-footer-foreground="true"
        ref={foregroundRef}
        className="relative z-20 w-full shadow-[0_20px_48px_rgba(24,33,59,0.22)] dark:shadow-[0_20px_48px_rgba(0,0,0,0.65)]"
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

import { useState, useEffect } from 'react';
import { isEmbeddedInHa } from '../display/nav-style';

/**
 * Detects HA ingress / iframe mode and measures the available width.
 * HA's sidebar takes space from the left, and the ingress iframe
 * fills the remaining area. We detect changes by watching for
 * resize events, which fire when HA's sidebar toggles.
 */
export function useIngressDetect() {
  const [isIngress, setIsIngress] = useState(() => isEmbeddedInHa());
  const [compact, setCompact] = useState(
    () => (isEmbeddedInHa() && typeof window !== 'undefined' ? window.innerWidth < 600 : false),
  );

  useEffect(() => {
    const inIngress = isEmbeddedInHa();
    setIsIngress(inIngress);

    if (!inIngress) return;

    // Add ingress class to html element for CSS targeting
    document.documentElement.classList.add('ha-ingress');

    function checkWidth() {
      // When HA sidebar is expanded (~256px), our iframe is narrower
      // When collapsed (~56px), we have more room
      // Only go compact on truly narrow viewports (phone-width)
      setCompact(window.innerWidth < 600);
    }

    checkWidth();
    window.addEventListener('resize', checkWidth);
    return () => window.removeEventListener('resize', checkWidth);
  }, []);

  return { isIngress, compact };
}

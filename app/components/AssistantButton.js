'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { FiCpu } from 'react-icons/fi';
import AssistantChat from '../ai-assistant/components/AssistantChat';

const AssistantButton = () => {
  const pathname = usePathname();
  const [shouldShow, setShouldShow] = useState(false);

  useEffect(() => {
    // Don't show on landing page or login page
    const hiddenPaths = ['/', '/login', '/signup'];
    setShouldShow(!hiddenPaths.includes(pathname));
  }, [pathname]);

  if (!shouldShow) return null;

  return <AssistantChat />;
};

export default AssistantButton; 
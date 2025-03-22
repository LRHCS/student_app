'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { FiCpu } from 'react-icons/fi';
import AssistantChat from '../ai-assistant/components/AssistantChat';

const AssistantButton = () => {
  const [showChat, setShowChat] = useState(false);
  const router = useRouter();

  const toggleChat = () => {
    setShowChat(prev => !prev);
  };

  const navigateToAssistantPage = () => {
    router.push('/ai-assistant');
  };

  return (
    <>
<AssistantChat />
    </>
  );
};

export default AssistantButton; 
"use client";
import { useState, useEffect, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import Image from "next/image";
import { AiOutlineSend, AiOutlinePlus, AiOutlineCaretDown, AiOutlineCaretRight, AiOutlineEdit, AiOutlineDelete, AiOutlineMenu, AiOutlineClose, AiOutlineCamera, AiOutlineSetting, AiOutlineCrown, AiOutlineUserDelete } from "react-icons/ai";
import { IoGameController } from "react-icons/io5";
import { FaStopwatch, FaTrophy } from "react-icons/fa";
import { BiRun } from "react-icons/bi";
import { supabase } from "../../utils/supabase/client";
import Link from "next/link";
import toast from "react-hot-toast";
import PromptModal from "../../components/Modals/PromptModal";
import ConfirmModal from "../../components/Modals/ConfirmModal";
import { v4 as uuidv4 } from 'uuid';
import { GrUserAdmin } from "react-icons/gr";
import UserProfileModal from "../../components/Modals/UserProfileModal";
import { RiUserAddLine, RiUserReceivedLine, RiUserSharedLine, RiUserStarLine } from "react-icons/ri";


export default function StudyGroupClient({ 
  initialGroup, 
  initialMembers, 
  initialChannels, 
  initialFolders,
  initialUser,
  initialMessages,
  initialNotes,
  initialExams
}) {
  const router = useRouter();
  const params = useParams();
  const group_id = params.groupId;
  
  const [group, setGroup] = useState(initialGroup);
  const [messages, setMessages] = useState(initialMessages);
  const [members, setMembers] = useState(initialMembers);
  const [messageText, setMessageText] = useState("");
  const [currentUser, setCurrentUser] = useState(initialUser);
  const [channels, setChannels] = useState(initialChannels);
  const [selectedChannel, setSelectedChannel] = useState(initialChannels && initialChannels.length > 0 ? initialChannels[0] : null);
  const [isCreatingChannel, setIsCreatingChannel] = useState(false);
  const [newChannel, setNewChannel] = useState({ title: "", description: "", folder: "" });
  const [folders, setFolders] = useState(initialFolders);
  const messagesEndRef = useRef(null);

  const [folderOpen, setFolderOpen] = useState({});
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [showCommandMenu, setShowCommandMenu] = useState(false);
  const [commandSuggestions, setCommandSuggestions] = useState([]);
  const [notesMenu, setNotesMenu] = useState(false);
  const [selectedCommandIndex, setSelectedCommandIndex] = useState(0);
  const [selectedNoteIndex, setSelectedNoteIndex] = useState(0);
  const [isProcessingCommand, setIsProcessingCommand] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState(null);
  // Add mention-related state
  const [showMentionMenu, setShowMentionMenu] = useState(false);
  const [mentionQuery, setMentionQuery] = useState("");
  const [mentionStartIndex, setMentionStartIndex] = useState(-1);
  const [selectedMentionIndex, setSelectedMentionIndex] = useState(0);

  // Competition states
  const [competitionState, setCompetitionState] = useState({
    isActive: false,
    inviterId: null,
    inviterName: null,
    challengerId: null,
    challengerName: null,
    questions: [],
    currentQuestionIndex: 0,
    scores: {},
    timeLimit: 30,
    timeRemaining: 30,
    status: 'idle' // 'idle', 'starting', 'active', 'waiting', 'finished'
  });
  const [showCompetitionModal, setShowCompetitionModal] = useState(false);
  const [competitionInvite, setCompetitionInvite] = useState(null);
  const [showChallengeHistory, setShowChallengeHistory] = useState(false);
  const competitionTimerRef = useRef(null);

  const folderedChannels = channels.filter(ch => ch.folder_id);
  const ungroupedChannels = channels.filter(ch => !ch.folder_id);

  const groupedChannels = folderedChannels.reduce((groups, channel) => {
    const folder = folders.find(f => f.id === channel.folder_id);
    if (folder && !groups[folder.id]) groups[folder.id] = [];
    if (folder) groups[folder.id].push(channel);
    return groups;
  }, {});

  const toggleFolder = (folderName) => {
    setFolderOpen((prev) => ({ ...prev, [folderName]: !prev[folderName] }));
  };

  // Ensure channels are properly initialized
  useEffect(() => {
    if (channels && channels.length > 0 && !selectedChannel) {
      setSelectedChannel(channels[0]);
    }
  }, [channels, selectedChannel]);

  // Scroll to bottom of messages when messages change or component mounts
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  useEffect(() => {
    const groups = Object.keys(groupedChannels);
    setFolderOpen((prev) => {
      const newState = { ...prev };
      groups.forEach((group) => {
        if (newState[group] === undefined) {
          newState[group] = true; // open by default
        }
      });
      return newState;
    });
  }, [channels]);

  const generateExamUrl = (examId) => {
    return `/exam/${examId}`;
  };

  const AVAILABLE_COMMANDS = [
    { command: 'share', description: 'Share a note or exam with the group' },
    { command: 'flashcardrace', description: 'Challenge someone to a flashcard race' },
  ];

  const [shareType, setShareType] = useState(null); // 'note' or 'exam'
  const [userNotes, setUserNotes] = useState(initialNotes);
  const [userExams, setUserExams] = useState(initialExams);

  // Competition related functions
  const startCompetition = async (challengerId, challengerName) => {
    if (!challengerId || !challengerName) {
      showAlert("Invalid challenger information", "error");
      return;
    }

    // Check if we have any exams to pull questions from
    if (!initialExams || initialExams.length === 0) {
      showAlert("No exams available to pull questions from", "error");
      return;
    }

    // Fetch random practice questions from the group's exams
    const questions = [];
    const validExams = initialExams.filter(exam => exam.topic_id);
    
    if (validExams.length === 0) {
      showAlert("No exams with valid topics found", "error");
      return;
    }

    try {
      for (const exam of validExams) {
        if (!exam.topic_id) continue;
        
        const { data: lessonsData, error } = await supabase
          .from("lessons")
          .select("practice_question")
          .eq("topic_id", exam.topic_id);

        if (error) {
          console.error("Error fetching practice questions:", error);
          continue;
        }

        if (lessonsData && Array.isArray(lessonsData)) {
          lessonsData.forEach(lesson => {
            if (lesson?.practice_question?.questions && Array.isArray(lesson.practice_question.questions)) {
              questions.push(...lesson.practice_question.questions);
            }
          });
        }
      }

      // Verify we have enough questions
      if (questions.length === 0) {
        showAlert("No practice questions available", "error");
        return;
      }

      // Randomly select 5 questions (or fewer if not enough available)
      const questionCount = Math.min(5, questions.length);
      const selectedQuestions = questions
        .sort(() => Math.random() - 0.5)
        .slice(0, questionCount)
        .map(q => ({
          ...q,
          userAnswers: {},
          timesTaken: {}
        }));

      const newCompetitionState = {
        isActive: true,
        inviterId: currentUser.id,
        inviterName: currentUser.full_name,
        challengerId,
        challengerName,
        questions: selectedQuestions,
        currentQuestionIndex: 0,
        scores: {
          [currentUser.id]: 0,
          [challengerId]: 0
        },
        timeLimit: 30,
        timeRemaining: 30,
        status: 'waiting' // Waiting for challenger to accept
      };

      // Send competition invite through Supabase realtime
      await supabase
        .from('messages')
        .insert({
          group_id,
          user_id: currentUser.id,
          content: JSON.stringify({
            type: 'competition_invite',
            competition: newCompetitionState
          }),
          message_type: 'competition'
        });
      
      showAlert(`Competition invite sent to ${challengerName}`, 'success');
    } catch (error) {
      console.error("Error starting competition:", error);
      showAlert("Failed to start competition", "error");
    }
  };

  const handleCompetitionInvite = async (invite) => {
    setCompetitionInvite(invite);
    setShowCompetitionModal(true);
  };

  const acceptCompetition = async () => {
    // Update competition state
    const updatedState = {
      ...competitionInvite,
      status: 'starting' // Will trigger the countdown in ChallengeGame
    };
    
    setCompetitionState(updatedState);
    setShowCompetitionModal(false);
    
    // Notify inviter that challenge was accepted
    await supabase
      .from('messages')
      .insert({
        group_id,
        user_id: currentUser.id,
        content: JSON.stringify({
          type: 'competition_accepted',
          competition: updatedState
        }),
        message_type: 'competition'
      });
  };
  
  const closeCompetition = () => {
    setCompetitionState(prev => ({
      ...prev,
      isActive: false,
      status: 'idle'
    }));
  };
  
  const showChallengeHistoryModal = () => {
    setShowChallengeHistory(true);
  };

  // Rename from competitionCommands to historyCommands and remove the challenge command
  const historyCommands = [
    {
      name: 'history',
      description: 'View challenge history for this study group',
      usage: '/history',
      handler: async () => {
        showChallengeHistoryModal();
      }
    },
    {
      name: 'flashcardrace',
      description: 'Challenge someone to a flashcard race',
      usage: '/flashcardrace',
      handler: async () => {
        setShowFlashcardRaceMemberSelect(true);
        return true;
      }
    }
  ];

  const handleCommand = async (command, args) => {
    const allCommands = [...AVAILABLE_COMMANDS, ...historyCommands];
    const cmd = allCommands.find(c => c.name === command);
    
    if (cmd) {
      await cmd.handler(args);
      return true;
    }
    
    return false;
  };

  const generateNoteUrl = async (noteId) => {
    const { data: noteData, error } = await supabase
      .from('lessons')
      .select(`
        id,
        title,
        topic_id,
        topics!inner (
          id,
          title,
          course_id,
          courses!inner (
            id,
            title
          )
        )
      `)
      .eq('id', noteId)
      .single();

    if (error || !noteData?.topics?.courses) {
      console.error('Error fetching note details:', error);
      return '#';
    }

    try {
      const courseTitle = encodeURIComponent(noteData.topics.courses.title.replace(/\s+/g, '-').toLowerCase());
      const topicTitle = encodeURIComponent(noteData.topics.title.replace(/\s+/g, '-').toLowerCase());
      
      return `/course/${courseTitle}/topic/${topicTitle}/notes/${noteId}`;
    } catch (error) {
      console.error('Error generating URL:', error);
      return '#';
    }
  };

  const shareNote = async (noteId) => {
    try {
      const { data: noteData, error: noteError } = await supabase
        .from('lessons')
        .select('*')
        .eq('id', noteId)
        .single();

      if (noteError) {
        console.error('Error fetching note:', noteError);
        showAlert('Failed to fetch note content', 'error');
        return;
      }

      const noteUrl = await generateNoteUrl(noteId);
      if (!noteUrl) {
        showAlert('Failed to generate note link', 'error');
        return;
      }

      const sharedMessage = {
        channel_id: selectedChannel.id,
        group_id: group_id,
        uid: currentUser.id,
        display_name: currentUser.email,
        message: `Shared note: ${noteData.title}\n\n${noteData.content}`,
        type: 'shared_note',
        metadata: {
          noteId: noteData.id,
          noteTitle: noteData.title,
          noteUrl: noteUrl
        }
      };

      const { error: sendError } = await supabase
        .from('group_messages')
        .insert([sharedMessage]);

      if (sendError) {
        console.error('Error sharing note:', sendError);
        showAlert('Failed to share note', 'error');
      } else {

        setMessageText('');
      }
    } catch (error) {
      console.error('Error in shareNote:', error);
      showAlert('Failed to share note', 'error');
    }
  };

  const shareExam = async (examId) => {
    try {
      // Fetch exam data with lessons and notes
      const { data: examData, error: examError } = await supabase
        .from('exams')
        .select(`
          *,
          lessons(*)
        `)
        .eq('id', examId)
        .single();

      if (examError) {
        console.error('Error fetching exam:', examError);
        showAlert('Failed to fetch exam', 'error');
        return;
      }

      const examUrl = generateExamUrl(examId);

      // Get current shared_list or initialize empty array
      const currentSharedList = examData.shared_list || [];
      
      // Add current group members to shared list
      const groupMemberIds = members.map(member => member.uid);
      const updatedSharedList = [...new Set([...currentSharedList, ...groupMemberIds])];

      // Update exam's shared_list
      const { error: updateExamError } = await supabase
        .from('exams')
        .update({ shared_list: updatedSharedList })
        .eq('id', examId);

      if (updateExamError) {
        console.error('Error updating exam shared list:', updateExamError);
        showAlert('Failed to update exam sharing', 'error');
        return;
      }

      // Update shared_list for all associated lessons and notes
      const allLessons = examData.lessons || [];
      if (allLessons.length > 0) {
        const lessonIds = allLessons.map(lesson => lesson.id);
        
        // Update lessons shared_list
        const { error: updateLessonsError } = await supabase
          .from('lessons')
          .update({ shared_list: updatedSharedList })
          .in('id', lessonIds);

        if (updateLessonsError) {
          console.error('Error updating lessons shared list:', updateLessonsError);
          showAlert('Failed to update lessons sharing', 'error');
          return;
        }
      }

      // Create a message to notify the group
      const sharedMessage = {
        channel_id: selectedChannel.id,
        group_id: group_id,
        uid: currentUser.id,
        display_name: currentUser.email,
        message: `Shared exam: ${examData.title}\nURL: ${examUrl}\nLessons: ${examData.lessons?.length || 0}`,
        type: 'shared_exam',
        metadata: {
          examId: examData.id,
          examTitle: examData.title,
          examUrl: examUrl,
          lessonCount: examData.lessons?.length || 0
        }
      };

      const { error: sendError } = await supabase
        .from('group_messages')
        .insert([sharedMessage]);

      if (sendError) {
        console.error('Error sending share message:', sendError);
        showAlert('Failed to send share notification', 'error');
        return;
      }

      showAlert('Exam shared successfully', 'success');
    } catch (error) {
      console.error('Error in shareExam:', error);
      showAlert('Failed to share exam', 'error');
    }
  };

  const handleMessageInputChange = (e) => {
    const value = e.target.value;
    setMessageText(value);

    // Check for @ mentions
    const lastAtSymbolIndex = value.lastIndexOf('@');
    if (lastAtSymbolIndex !== -1 && (lastAtSymbolIndex === 0 || value[lastAtSymbolIndex - 1] === ' ')) {
      // Get the text after the @ symbol
      const query = value.slice(lastAtSymbolIndex + 1).split(' ')[0];
      setMentionQuery(query);
      setMentionStartIndex(lastAtSymbolIndex);
      setShowMentionMenu(true);
      setSelectedMentionIndex(0);
      setShowCommandMenu(false);
      setNotesMenu(false);
      setShowFlashcardRaceMemberSelect(false);
    } else {
      setShowMentionMenu(false);
    }

    if (value.startsWith('/')) {
      const commandText = value.slice(1);
      const suggestions = AVAILABLE_COMMANDS.filter(cmd => 
        cmd.command.startsWith(commandText.toLowerCase())
      );
      setCommandSuggestions(suggestions);
      setShowCommandMenu(suggestions.length > 0);
      setSelectedCommandIndex(0); // Reset selection when suggestions change
      setNotesMenu(false);
      setShowFlashcardRaceMemberSelect(false);
    } else {
      setShowCommandMenu(false);
      setNotesMenu(false);
      setShowFlashcardRaceMemberSelect(false);
    }
  };

  const handleKeyDown = (e) => {
    // Handle mention menu navigation
    if (showMentionMenu) {
      switch (e.key) {
        case 'ArrowUp':
          e.preventDefault();
          setSelectedMentionIndex(prev => 
            prev > 0 ? prev - 1 : filteredMentions.length - 1
          );
          break;
        case 'ArrowDown':
          e.preventDefault();
          setSelectedMentionIndex(prev => 
            prev < filteredMentions.length - 1 ? prev + 1 : 0
          );
          break;
        case 'Enter':
          e.preventDefault();
          if (filteredMentions.length > 0) {
            insertMention(filteredMentions[selectedMentionIndex]);
          }
          break;
        case 'Escape':
          e.preventDefault();
          setShowMentionMenu(false);
          break;
        case 'Tab':
          e.preventDefault();
          if (filteredMentions.length > 0) {
            insertMention(filteredMentions[selectedMentionIndex]);
          }
          break;
      }
      return;
    }

    if (showCommandMenu) {
      switch (e.key) {
        case 'ArrowUp':
          e.preventDefault();
          setSelectedCommandIndex(prev => 
            prev > 0 ? prev - 1 : commandSuggestions.length - 1
          );
          break;
        case 'ArrowDown':
          e.preventDefault();
          setSelectedCommandIndex(prev => 
            prev < commandSuggestions.length - 1 ? prev + 1 : 0
          );
          break;
        case 'Enter':
          if (commandSuggestions.length > 0) {
            e.preventDefault();
            const selectedCommand = commandSuggestions[selectedCommandIndex];
            setMessageText(`/${selectedCommand.command} `);
            setShowCommandMenu(false);
            if (selectedCommand.command === 'share') {
              setNotesMenu(true);
              setSelectedNoteIndex(0);
            } else if (selectedCommand.command === 'flashcardrace') {
              setShowFlashcardRaceMemberSelect(true);
            }
          }
          break;
        case 'Escape':
          e.preventDefault();
          setShowCommandMenu(false);
          break;
      }
        return;
      }

    if (notesMenu) {
      switch (e.key) {
        case 'ArrowUp':
          e.preventDefault();
          if (!shareType) {
            setSelectedNoteIndex(prev => prev > 0 ? 0 : 1);
          } else {
            const items = shareType === 'note' ? userNotes : userExams;
            setSelectedNoteIndex(prev => 
              prev > 0 ? prev - 1 : items.length - 1
            );
          }
          break;
        case 'ArrowDown':
          e.preventDefault();
          if (!shareType) {
            setSelectedNoteIndex(prev => prev < 1 ? 1 : 0);
          } else {
            const items = shareType === 'note' ? userNotes : userExams;
            setSelectedNoteIndex(prev => 
              prev < items.length - 1 ? prev + 1 : 0
            );
          }
          break;
        case 'Enter':
          e.preventDefault();
          if (!shareType) {
            const type = selectedNoteIndex === 0 ? 'note' : 'exam';
            setShareType(type);
            setSelectedNoteIndex(0);
            setMessageText(`/share ${type} `);
          } else {
            const items = shareType === 'note' ? userNotes : userExams;
            if (items.length > 0) {
              const selectedItem = items[selectedNoteIndex];
              shareType === 'note' ? shareNote(selectedItem.id) : shareExam(selectedItem.id);
              setNotesMenu(false);
              setShareType(null);
              setMessageText('');
            }
          }
          break;
        case 'Escape':
          e.preventDefault();
          if (shareType) {
            setShareType(null);
            setSelectedNoteIndex(0);
            setMessageText('/share ');
          } else {
            setNotesMenu(false);
            setMessageText('');
          }
          break;
      }
      return;
    }

    // Handle flashcard race member selection menu
    if (showFlashcardRaceMemberSelect) {
      switch (e.key) {
        case 'ArrowUp':
          e.preventDefault();
          setSelectedMemberIndex(prev => 
            prev > 0 ? prev - 1 : members.filter(m => m.uid !== currentUser?.id).length - 1
          );
          break;
        case 'ArrowDown':
          e.preventDefault();
          setSelectedMemberIndex(prev => 
            prev < members.filter(m => m.uid !== currentUser?.id).length - 1 ? prev + 1 : 0
          );
          break;
        case 'Enter':
          e.preventDefault();
          const filteredMembers = members.filter(m => m.uid !== currentUser?.id);
          if (filteredMembers.length > 0) {
            const selectedMember = filteredMembers[selectedMemberIndex];
            handleFlashcardRaceInvite(selectedMember.uid);
          }
          break;
        case 'Escape':
          e.preventDefault();
          setShowFlashcardRaceMemberSelect(false);
          setMessageText('');
          break;
      }
      return;
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!messageText.trim()) return;
    if (!currentUser) return showAlert("You must be logged in to send a message.", "error");
    if (!selectedChannel) return showAlert("Please select a channel first.", "error");

    if (messageText.startsWith('/')) {
      const parts = messageText.slice(1).split(' ');
      const command = parts[0].toLowerCase();
      const args = parts.slice(1);
      
      // Check if it's a share command
      if (command === 'share') {
        // Handle share command
        // ... existing share command handling
      }
      
      // Check for flashcardrace command
      if (command === 'flashcardrace') {
        setShowFlashcardRaceMemberSelect(true);
        setMessageText("");
        return;
      }
      
      // Check if it's a history command
      const historyCommand = historyCommands.find(cmd => cmd.name === command);
      if (historyCommand) {
        await historyCommand.handler(args);
        setMessageText("");
        return;
      }
      
      // Unknown command
      showAlert(`Unknown command: /${command}`, "error");
      return;
    }

    // Process message for mentions
    const mentionsRegex = /@([a-zA-Z0-9_]+)/g;
    const mentionMatches = [...messageText.matchAll(mentionsRegex)];
    const mentionedUsers = mentionMatches.map(match => {
      const username = match[1];
      const member = members.find(m => 
        (m.display_name && m.display_name.toLowerCase() === username.toLowerCase()) ||
        (m.full_name && m.full_name.toLowerCase() === username.toLowerCase())
      );
      return member ? member.uid : null;
    }).filter(Boolean);

    // Normal message handling
    const messageData = {
      channel_id: selectedChannel.id,
      group_id: group_id,
      uid: currentUser.id,
      display_name: currentUser.display_name,
      message: messageText,
      type: 'text',
      metadata: {
        mentions: mentionedUsers.length > 0 ? mentionedUsers : undefined
      }
    };

    const { error } = await supabase
      .from("group_messages")
      .insert([messageData]);
    
    if (error) {
      console.error("Error sending message:", error);
      showAlert("Message failed to send.", "error");
    } else {
      setMessageText("");
    }
  };

  const handleSubmitChannel = async (e) => {
    e.preventDefault();
    if (!newChannel.title.trim()) return showAlert("Channel title is required.", "error");

    try {
      const { data, error } = await supabase
        .from("group_channels")
        .insert([{ 
          group_id: group_id, 
          title: newChannel.title, 
          description: newChannel.description, 
          folder_id: newChannel.folder || null 
        }])
        .select();

      if (error) throw error;

      const createdChannel = data[0];
      setChannels([...channels, createdChannel]);
      if (!selectedChannel) setSelectedChannel(createdChannel);
      setNewChannel({ title: "", description: "", folder: "" });
      setIsCreatingChannel(false);
    } catch (error) {
      console.error("Error creating channel:", error);
      showAlert("Failed to create channel.", "error");
    }
  };

  const handleInviteUser = async (e) => {
      e.preventDefault();
      if (!inviteEmail.trim()) return showAlert("Please enter an email.", "error");

      const { data, error } = await supabase
         .from("group_invitations")
         .insert([{ group_id: group_id, email: inviteEmail, invited_by: currentUser.id }])
         .select();
      if (error) {
         console.error("Error inviting user:", error);
         showAlert("Failed to send invitation.", "error");
      } else {

        setInviteEmail("");
         setIsInviteOpen(false);
      }
  };

  const [orderedFolders, setOrderedFolders] = useState([]);
  const [channelsOrder, setChannelsOrder] = useState({});
  const [ungroupedChannelsOrder, setUngroupedChannelsOrder] = useState([]);
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");

  const [draggedItem, setDraggedItem] = useState(null);
  const [dropTarget, setDropTarget] = useState(null);

  const [promptModal, setPromptModal] = useState({
    isOpen: false,
    title: "",
    message: "",
    initialValue: "",
    placeholder: "",
    onConfirm: () => {},
  });

  const [confirmModal, setConfirmModal] = useState({
    isOpen: false,
    title: "",
    message: "",
    onConfirm: () => {},
    confirmText: "",
    confirmStyle: "danger"
  });

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [mobileView, setMobileView] = useState('chat');

  const [showgroupsettings, setShowgroupsettings] = useState(false);
  const [isCurrentUserAdmin, setIsCurrentUserAdmin] = useState(false);
  const [showMemberSettings, setShowMemberSettings] = useState(false);

  // Add state for member selection menu
  const [showMemberSelect, setShowMemberSelect] = useState(false);

  // Add state for tracking friend relationships
  const [friendStatus, setFriendStatus] = useState({});

  useEffect(() => {
    const folderNames = Object.keys(groupedChannels);
    const newFolders = folderNames.filter(name => !orderedFolders.includes(name));
    if (newFolders.length > 0) {
      setOrderedFolders(prev => [...prev, ...newFolders]);
    }
  }, [groupedChannels]);

  useEffect(() => {
    for (const folder in groupedChannels) {
      setChannelsOrder(prev => {
        if (prev[folder] === undefined) {
          return { ...prev, [folder]: groupedChannels[folder].map(ch => ch.id) };
        }
        return prev;
      });
    }
  }, [groupedChannels]);

  useEffect(() => {
    if (ungroupedChannels.length > 0 && ungroupedChannelsOrder.length !== ungroupedChannels.length) {
      setUngroupedChannelsOrder(ungroupedChannels.map(ch => ch.id));
    }
  }, [ungroupedChannels]);

  useEffect(() => {
    const currentMember = members.find(m => m.uid === currentUser?.id);
    setIsCurrentUserAdmin(currentMember?.is_admin || false);
  }, [members, currentUser]);

  useEffect(() => {
    if (currentUser?.id && members.length > 0) {
      loadFriendStatus();
    }
  }, [currentUser?.id, members]);

  // Function to load friend status for all members
  const loadFriendStatus = async () => {
    if (!currentUser?.id) return;

    try {
      // Get current user's data
      const { data, error } = await supabase
        .from('profiles')
        .select('friends, friend_requests')
        .eq('id', currentUser.id)
        .single();

      if (error) throw error;

      // Check user's friend list
      const friendsList = data.friends?.list || [];
      
      // Check for incoming/outgoing requests in the friend_requests field
      const friendRequests = data.friend_requests || { incoming: [], outgoing: [] };
      const incomingRequests = friendRequests.incoming || [];
      const outgoingRequests = friendRequests.outgoing || [];

      // Create a map of member IDs to their friend status
      const statusMap = {};
      members.forEach(member => {
        if (member.uid === currentUser.id) {
          statusMap[member.uid] = 'self';
        } else if (friendsList.includes(member.uid)) {
          statusMap[member.uid] = 'friend';
        } else if (incomingRequests.includes(member.uid)) {
          statusMap[member.uid] = 'pending';
        } else if (outgoingRequests.includes(member.uid)) {
          statusMap[member.uid] = 'sent';
        } else {
          statusMap[member.uid] = 'none';
        }
      });

      setFriendStatus(statusMap);
    } catch (error) {
      console.error('Error loading friend status:', error);
      showAlert('Failed to load friend status', 'error');
    }
  };

  // Function to send friend request
  const sendFriendRequest = async (userId) => {
    if (!currentUser?.id) return;
    
    try {
      // Get current user's data
      const { data: userData, error: userError } = await supabase
        .from('profiles')
        .select('friend_requests')
        .eq('id', currentUser.id)
        .single();

      if (userError) throw userError;

      // Initialize friend_requests if it doesn't exist
      const friendRequests = userData.friend_requests || {
        incoming: [],
        outgoing: []
      };

      // Add to outgoing requests
      if (!friendRequests.outgoing) friendRequests.outgoing = [];
      friendRequests.outgoing.push(userId);

      // Update current user's profile
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ friend_requests: friendRequests })
        .eq('id', currentUser.id);

      if (updateError) throw updateError;

      // Get target user's data
      const { data: targetData, error: targetError } = await supabase
        .from('profiles')
        .select('friend_requests, display_name')
        .eq('id', userId)
        .single();

      if (targetError) throw targetError;
      
      // Initialize target's friend_requests if it doesn't exist
      const targetFriendRequests = targetData.friend_requests || {
        incoming: [],
        outgoing: []
      };

      // Add to target's incoming requests
      if (!targetFriendRequests.incoming) targetFriendRequests.incoming = [];
      targetFriendRequests.incoming.push(currentUser.id);

      // Update target user's profile
      const { error: targetUpdateError } = await supabase
        .from('profiles')
        .update({ friend_requests: targetFriendRequests })
        .eq('id', userId);

      if (targetUpdateError) throw targetUpdateError;

      // Update local state
      setFriendStatus(prev => ({
        ...prev,
        [userId]: 'sent'
      }));
      
      const member = members.find(m => m.uid === userId);
      showAlert(`Friend request sent to ${member?.display_name || 'user'}`, 'success');
    } catch (error) {
      console.error('Error sending friend request:', error);
      showAlert('Failed to send friend request', 'error');
    }
  };

  // Function to accept friend request
  const acceptFriendRequest = async (userId) => {
    if (!currentUser?.id) return;
    
    try {
      console.log('Starting friend acceptance process:', { currentUserId: currentUser.id, targetUserId: userId });
      
      // Get both users' data in parallel for consistency
      const [currentUserResponse, targetUserResponse] = await Promise.all([
        supabase
          .from('profiles')
          .select('friends, friend_requests')
          .eq('id', currentUser.id)
          .single(),
        supabase
          .from('profiles')
          .select('friends, friend_requests, display_name')
          .eq('id', userId)
          .single()
      ]);

      if (currentUserResponse.error) throw currentUserResponse.error;
      if (targetUserResponse.error) throw targetUserResponse.error;

      const userData = currentUserResponse.data;
      const targetData = targetUserResponse.data;
      
      console.log('Current profile data:', { 
        currentUser: userData, 
        targetUser: targetData 
      });

      // Ensure friends structure is properly initialized with default empty array
      // This is crucial for the update to work correctly
      let friendsData = userData.friends || {};
      if (!friendsData.list || !Array.isArray(friendsData.list)) {
        friendsData.list = [];
      }
      
      // Ensure friend_requests structure is properly initialized
      let friendRequests = userData.friend_requests || {};
      if (!friendRequests.incoming || !Array.isArray(friendRequests.incoming)) {
        friendRequests.incoming = [];
      }
      if (!friendRequests.outgoing || !Array.isArray(friendRequests.outgoing)) {
        friendRequests.outgoing = [];
      }

      // Ensure target's friends structure is properly initialized
      let targetFriendsData = targetData.friends || {};
      if (!targetFriendsData.list || !Array.isArray(targetFriendsData.list)) {
        targetFriendsData.list = [];
      }
      
      // Ensure target's friend_requests structure is properly initialized
      let targetFriendRequests = targetData.friend_requests || {};
      if (!targetFriendRequests.incoming || !Array.isArray(targetFriendRequests.incoming)) {
        targetFriendRequests.incoming = [];
      }
      if (!targetFriendRequests.outgoing || !Array.isArray(targetFriendRequests.outgoing)) {
        targetFriendRequests.outgoing = [];
      }

      // Check if not already friends and add to friends list
      if (!friendsData.list.includes(userId)) {
        friendsData.list.push(userId);
      }
      
      // Remove from incoming requests
      friendRequests.incoming = friendRequests.incoming.filter(id => id !== userId);
      
      // Add current user to target's friends list if not already there
      if (!targetFriendsData.list.includes(currentUser.id)) {
        targetFriendsData.list.push(currentUser.id);
      }
      
      // Remove from target's outgoing requests
      targetFriendRequests.outgoing = targetFriendRequests.outgoing.filter(id => id !== currentUser.id);

      console.log('Updated data to save:', {
        currentUserFriends: friendsData,
        currentUserRequests: friendRequests,
        targetUserFriends: targetFriendsData,
        targetUserRequests: targetFriendRequests
      });

      // Update both user profiles individually to better handle errors
      const currentUserUpdate = await supabase
        .from('profiles')
        .update({ 
          friends: friendsData,
          friend_requests: friendRequests
        })
        .eq('id', currentUser.id);

      if (currentUserUpdate.error) {
        console.error('Error updating current user:', currentUserUpdate.error);
        throw currentUserUpdate.error;
      }

      const targetUserUpdate = await supabase
        .from('profiles')
        .update({ 
          friends: targetFriendsData,
          friend_requests: targetFriendRequests
        })
        .eq('id', userId);

      if (targetUserUpdate.error) {
        console.error('Error updating target user:', targetUserUpdate.error);
        throw targetUserUpdate.error;
      }

      // Verify the changes were applied correctly
      const [verifyCurrentUser, verifyTargetUser] = await Promise.all([
        supabase
          .from('profiles')
          .select('friends')
          .eq('id', currentUser.id)
          .single(),
        supabase
          .from('profiles')
          .select('friends')
          .eq('id', userId)
          .single()
      ]);

      console.log('Verification results:', {
        currentUserFriends: verifyCurrentUser.data?.friends,
        targetUserFriends: verifyTargetUser.data?.friends
      });

      // If verification fails, try one more direct update with explicit structure
      if (!verifyCurrentUser.data?.friends?.list?.includes(userId)) {
        console.warn('Current user update verification failed, trying direct update');
        await supabase
          .from('profiles')
          .update({ 
            friends: { 
              list: [...(verifyCurrentUser.data?.friends?.list || []), userId] 
            }
          })
          .eq('id', currentUser.id);
      }

      if (!verifyTargetUser.data?.friends?.list?.includes(currentUser.id)) {
        console.warn('Target user update verification failed, trying direct update');
        await supabase
          .from('profiles')
          .update({ 
            friends: { 
              list: [...(verifyTargetUser.data?.friends?.list || []), currentUser.id] 
            }
          })
          .eq('id', userId);
      }

      // Update local state
      setFriendStatus(prev => ({
        ...prev,
        [userId]: 'friend'
      }));
      
      const member = members.find(m => m.uid === userId);
      showAlert(`You are now friends with ${member?.display_name || targetData.display_name || 'user'}`, 'success');
      
      // Force reload friend status for all members
      loadFriendStatus();
    } catch (error) {
      console.error('Error accepting friend request:', error);
      showAlert('Failed to accept friend request. Please try again.', 'error');
    }
  };

  const handleFolderDragStart = (e, folderName, index) => {
    setDraggedItem({ type: 'folder', name: folderName, index });
    e.dataTransfer.setData("application/json", JSON.stringify({ type: "folder", folderName, index }));
  };

  const handleFolderDragOver = (e, index) => {
    e.preventDefault();
    if (draggedItem?.type === 'folder' && draggedItem.index !== index) {
      setDropTarget({ type: 'folder', index });
    }
  };

  const handleFolderDragLeave = () => {
    setDropTarget(null);
  };

  const handleFolderDrop = (e, dropIndex) => {
    e.preventDefault();
    setDropTarget(null);
    setDraggedItem(null);
    const data = JSON.parse(e.dataTransfer.getData("application/json"));
    if(data.type !== "folder") return;
    const draggedFolder = data.folderName;
    let newOrder = Array.from(orderedFolders);
    newOrder.splice(data.index, 1);
    newOrder.splice(dropIndex, 0, draggedFolder);
    setOrderedFolders(newOrder);
  };

  const handleChannelDragStart = (e, channelId, folderName, index) => {
    setDraggedItem({ type: 'channel', id: channelId, fromFolder: folderName, index });
    e.dataTransfer.setData("application/json", JSON.stringify({ 
      type: "channel", 
      channelId, 
      fromFolder: folderName, 
      index 
    }));
  };

  const handleChannelDragOver = (e, folderName, index) => {
    e.preventDefault();
    if (draggedItem?.type === 'channel') {
      setDropTarget({ type: 'channel', folderName, index });
    }
  };

  const handleChannelDrop = async (e, toFolderId, dropIndex) => {
    e.preventDefault();
    const data = JSON.parse(e.dataTransfer.getData("application/json"));
    if (data.type !== "channel") return;

    const { error } = await supabase
      .from("group_channels")
      .update({ folder_id: toFolderId })
      .eq("id", data.channelId);

    if (error) {
      console.error("Error moving channel:", error);
      return;
    }

    setChannels(prevChannels => {
      return prevChannels.map(channel => {
        if (channel.id === data.channelId) {
          return { ...channel, folder_id: toFolderId };
        }
        return channel;
      });
    });

    if (data.fromFolder) {
      setChannelsOrder(prev => ({
        ...prev,
        [data.fromFolder]: prev[data.fromFolder].filter(id => id !== data.channelId)
      }));
    } else {
      setUngroupedChannelsOrder(prev => prev.filter(id => id !== data.channelId));
    }

    if (toFolderId) {
      setChannelsOrder(prev => ({
        ...prev,
        [toFolderId]: [
          ...(prev[toFolderId] || []).slice(0, dropIndex),
          data.channelId,
          ...(prev[toFolderId] || []).slice(dropIndex)
        ]
      }));
    } else {
      setUngroupedChannelsOrder(prev => [
        ...prev.slice(0, dropIndex),
        data.channelId,
        ...prev.slice(dropIndex)
      ]);
    }

    setDraggedItem(null);
    setDropTarget(null);
  };

  const handleUngroupedChannelDragStart = (e, channelId, index) => {
    setDraggedItem({ type: 'channel', id: channelId, fromFolder: null, index });
    e.dataTransfer.setData("application/json", JSON.stringify({ 
      type: "channel", 
      channelId, 
      fromFolder: null, 
      index 
    }));
  };

  const handleUngroupedChannelDrop = (e, dropIndex) => {
    handleChannelDrop(e, null, dropIndex);
  };

  const handleCreateFolder = async (e) => {
    e.preventDefault();
    if(!newFolderName.trim()) {
      showAlert("Folder name is required.", "error");
      return;
    }
    if(folders.some(f => f.name === newFolderName)) {
      showAlert("Folder already exists.", "error");
      return;
    }

    try {
      const { data, error } = await supabase
        .from("group_folders")
        .insert([{ 
          group_id: group_id,
          name: newFolderName,
          order: folders.length
        }])
        .select();

      if (error) throw error;

      setFolders(prev => [...prev, data[0]]);
      setOrderedFolders(prev => [...prev, data[0].id]);
      setNewFolderName("");
      setIsCreatingFolder(false);
    } catch (error) {
      console.error("Error creating folder:", error);
      showAlert("Failed to create folder. Please try again.", "error");
    }
  };

  useEffect(() => {
    const fetchFolders = async () => {
      try {
        const { data, error } = await supabase
          .from("group_folders")
          .select("*")
          .eq("group_id", group_id)
          .order("order");

        if (error) throw error;

        if (data) {
          setFolders(data);
          setOrderedFolders(data.map(folder => folder.id));
        }
      } catch (error) {
        console.error("Error fetching folders:", error);
      }
    };

    if (group_id) {
      fetchFolders();
    }
  }, [group_id]);

  const handleDeleteFolder = async (folderId) => {
    setConfirmModal({
      isOpen: true,
      title: "Delete Folder",
      message: "Are you sure you want to delete this folder? All channels will be moved to ungrouped.",
      confirmText: "Delete Folder",
      confirmStyle: "danger",
      onConfirm: async () => {
        try {
          const { error } = await supabase
            .from("group_folders")
            .delete()
            .eq("id", folderId);

          if (error) throw error;

          const { error: channelError } = await supabase
            .from("group_channels")
            .update({ folder_id: null })
            .eq("folder_id", folderId);

          if (channelError) throw channelError;

          setFolders(prev => prev.filter(f => f.id !== folderId));
          setOrderedFolders(prev => prev.filter(id => id !== folderId));
          setChannels(prev => prev.map(ch => 
            ch.folder_id === folderId ? { ...ch, folder_id: null } : ch
          ));
        } catch (error) {
          console.error("Error deleting folder:", error);
          showAlert("Failed to delete folder.", "error");
        }
      }
    });
  };

  const handleEditFolder = async (folder) => {
    setPromptModal({
      isOpen: true,
      title: "Edit Folder Name",
      message: "Enter new name for the folder:",
      initialValue: folder.name,
      placeholder: "Folder name",
      onConfirm: async (newName) => {
        if (!newName || newName === folder.name) return;

        try {
          const { error } = await supabase
            .from("group_folders")
            .update({ name: newName })
            .eq("id", folder.id);

          if (error) throw error;

          setFolders(prev => prev.map(f => 
            f.id === folder.id ? { ...f, name: newName } : f
          ));

        } catch (error) {
          console.error("Error updating folder:", error);
          showAlert("Failed to update folder name.", "error");
        }
      }
    });
  };

  const handleEditChannel = async (channel) => {
    setPromptModal({
      isOpen: true,
      title: "Edit Channel Name",
      message: "Enter new name for the channel:",
      initialValue: channel.title,
      placeholder: "Channel name",
      onConfirm: async (newTitle) => {
        if (!newTitle || newTitle === channel.title) return;

        try {
          const { error } = await supabase
            .from("group_channels")
            .update({ title: newTitle })
            .eq("id", channel.id);

          if (error) throw error;

          setChannels(prev => prev.map(ch => 
            ch.id === channel.id ? { ...ch, title: newTitle } : ch
          ));

        } catch (error) {
          console.error("Error updating channel:", error);
          showAlert("Failed to update channel name.", "error");
        }
      }
    });
  };

  const handleDeleteChannel = async (channelId) => {
    setConfirmModal({
      isOpen: true,
      title: "Delete Channel",
      message: "Are you sure you want to delete this channel? This action cannot be undone.",
      confirmText: "Delete Channel",
      confirmStyle: "danger",
      onConfirm: async () => {
        try {
          const { error } = await supabase
            .from("group_channels")
            .delete()
            .eq("id", channelId);

          if (error) throw error;

          setChannels(prev => prev.filter(ch => ch.id !== channelId));
          if (selectedChannel?.id === channelId) {
            setSelectedChannel(null);
          }

        } catch (error) {
          console.error("Error deleting channel:", error);
          showAlert("Failed to delete channel.", "error");
        }
      }
    });
  };

  const showAlert = (message, type = "info") => {
    if (type === "error") {
      toast.error(message);
    } else if (type === "success") {
      toast.success(message);
    } else {
      toast(message);
    }
  };

  const renderMessage = (message) => {
    if (message.message_type === 'competition') {
      const competitionData = JSON.parse(message.content);
      const isInviter = message.user_id === competitionData.competition.inviterId;
      const isChallenger = message.user_id === competitionData.competition.challengerId;
      
      switch (competitionData.type) {
        case 'competition_invite':
          return (
            <div className="bg-blue-50 p-4 rounded-lg my-2">
              <div className="flex items-center gap-2 text-blue-600 font-medium mb-2">
                <FaTrophy className="text-yellow-500" />
                <span>Challenge Invitation</span>
              </div>
              <p className="text-gray-700">
                {message.user.full_name} challenged {competitionData.competition.challengerName} to a practice question battle!
              </p>
            </div>
          );
          
        case 'competition_accepted':
          return (
            <div className="bg-green-50 p-4 rounded-lg my-2">
              <div className="flex items-center gap-2 text-green-600 font-medium mb-2">
                <BiRun className="text-green-600" />
                <span>Challenge Accepted</span>
              </div>
              <p className="text-gray-700">
                {message.user.full_name} accepted the challenge from {competitionData.competition.inviterName}!
              </p>
            </div>
          );
          
        case 'competition_ended':
          const { scores, inviterId, challengerId, inviterName, challengerName } = competitionData.competition;
          const inviterScore = scores[inviterId] || 0;
          const challengerScore = scores[challengerId] || 0;
          const winner = inviterScore > challengerScore 
            ? inviterName 
            : inviterScore < challengerScore 
              ? challengerName 
              : "It's a tie";
              
          return (
            <div className="bg-purple-50 p-4 rounded-lg my-2">
              <div className="flex items-center gap-2 text-purple-600 font-medium mb-2">
                <FaTrophy className="text-yellow-500" />
                <span>Challenge Complete</span>
              </div>
              <p className="text-gray-700 mb-2">
                {inviterName} vs {challengerName}
              </p>
              <div className="flex justify-between items-center">
                <div className="font-medium text-gray-900">{inviterScore}</div>
                <div className="text-xs text-gray-500 mx-2">vs</div>
                <div className="font-medium text-gray-900">{challengerScore}</div>
              </div>
              <div className="mt-2 text-sm font-medium text-blue-600">
                Winner: {winner}
              </div>
            </div>
          );
          
        default:
          return null;
      }
    }

    if (message.type === 'flashcard_race_invite') {
      // Get the invited user
      const invitedMember = members.find(m => m.uid === message.metadata?.invited_user);
      const invitedUserName = invitedMember?.display_name || invitedMember?.full_name || 'someone';
      
      return (
        <div className="bg-purple-50 p-4 rounded-lg my-2">
          <div className="flex items-center gap-2 text-purple-600 font-medium mb-2">
            <IoGameController className="text-purple-500" />
            <span>Flashcard Race Challenge</span>
          </div>
          <p className="text-gray-700">
            {message.display_name} invited {invitedUserName} to a flashcard race!
          </p>
          <div className="mt-2">
            {message.metadata?.invited_user === currentUser?.id && (
              <button 
                onClick={() => {
                  // Open the flashcard race game in a new tab with the invitation
                  window.open(`/flashcard-race?exam_id=${message.metadata.exam_id}&invitation=${message.metadata.invitation_id}`, '_blank');
                }}
                className="px-4 py-1 bg-purple-100 hover:bg-purple-200 text-purple-700 rounded-full text-sm"
              >
                Accept Challenge
              </button>
            )}
            {message.uid === currentUser?.id && (
              <button 
                onClick={() => {
                  // Sender can also enter the waiting room
                  window.open(`/flashcard-race?exam_id=${message.metadata.exam_id}&invitation=${message.metadata.invitation_id}`, '_blank');
                }}
                className="px-4 py-1 bg-blue-100 hover:bg-blue-200 text-blue-700 rounded-full text-sm"
              >
                Enter Game
              </button>
            )}
          </div>
        </div>
      );
    }

    if (!message || !message.id) return null; // Add safety check
    
    const sender = members.find((m) => m.uid === message.uid);
    const messageDate = new Date(message.created_at);
    const prevMessage = messages[messages.indexOf(message) - 1];
    const showTimestamp = shouldShowTimestamp(message, prevMessage);
    
    // Format message text to highlight mentions
    const formatMessageWithMentions = (text) => {
      if (!text) return '';
      
      const parts = [];
      const mentionsRegex = /@([a-zA-Z0-9_]+)/g;
      let lastIndex = 0;
      let match;
      
      while ((match = mentionsRegex.exec(text)) !== null) {
        // Add text before the mention
        if (match.index > lastIndex) {
          parts.push(text.substring(lastIndex, match.index));
        }
        
        const username = match[1];
        const mentioned = members.find(m => 
          (m.display_name && m.display_name.toLowerCase() === username.toLowerCase()) ||
          (m.full_name && m.full_name.toLowerCase() === username.toLowerCase())
        );
        
        // Add the mention with styling
        if (mentioned) {
          parts.push(
            <span 
              key={`mention-${mentioned.uid}-${match.index}`} 
              className="font-semibold text-blue-600 bg-blue-50 px-1 rounded"
            >
              @{username}
            </span>
          );
        } else {
          parts.push(`@${username}`);
        }
        
        lastIndex = match.index + match[0].length;
      }
      
      // Add any remaining text
      if (lastIndex < text.length) {
        parts.push(text.substring(lastIndex));
      }
      
      return parts;
    };
    
    return (
      <div key={`message-${message.id}-${message.created_at}-${uuidv4()}`} className="mb-3">
        {showTimestamp && (
          <div className="flex justify-center mb-2">
            <span className="text-xs text-gray-500 bg-gray-100 px-3 py-1 rounded-full">
              {formatMessageDate(messageDate)}
            </span>
          </div>
        )}
        <div className="flex items-start gap-2">
          <div className="w-12 h-12 relative">
            <Image
              src={sender?.avatar || "/default-avatar.png"}
              alt="avatar"
              fill
              sizes="(max-width: 48px) 100vw, 48px"
              className="rounded-full mt-1"
            />
            {/* Add level indicator */}
            {sender && (
              <div 
                className={`absolute backdrop-blur-2xl -bottom-1 -right-1 text-white text-xs font-bold rounded-full w-6 h-6 flex items-center justify-center border-2 border-white shadow-md transition-all
                  ${getLevelColor(calculateLevel(sender.xp))}
                `}
                title={`Level ${calculateLevel(sender.xp)}`}
              >
                {calculateLevel(sender.xp)-1}
              </div>
            )}
          </div>

          <div className="flex-1">
            <div className="flex items-center gap-2">
              <span className="font-bold text-gray-600">{sender?.display_name || message.display_name}</span>
              <span className="text-xs text-gray-400">
                {messageDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
            {message.type === 'image' ? (
              <div className="mt-2 max-w-md relative">
                <Image
                  src={message.message}
                  alt="Shared image"
                  width={400}
                  height={300}
                  sizes="(max-width: 400px) 100vw, 400px"
                  className="rounded-lg object-contain"
                  unoptimized={true}
                />
              </div>
            ) : message.type === 'shared_note' || message.type === 'shared_exam' ? (
              <div className="mt-2 p-4 bg-blue-50 rounded-lg border border-blue-200">
                <div className="flex items-center justify-between mb-2">
                  {message.metadata?.noteUrl || message.metadata?.examUrl ? (
                    <Link 
                      href={message.metadata.noteUrl || message.metadata.examUrl}
                      className="text-blue-600 hover:text-blue-800 text-sm font-medium px-3 py-1 rounded-full bg-blue-100 hover:bg-blue-200 transition-colors"
                    >
                      {message.metadata.noteTitle || message.metadata.examTitle}
                    </Link>
                  ) : null}
                </div>
                {message.metadata.lessonCount > 0 && (
                  <p className="text-sm text-gray-600 mt-1">
                    Includes {message.metadata.lessonCount} lesson{message.metadata.lessonCount !== 1 ? 's' : ''}
                  </p>
                )}
              </div>
            ) : (
              <div className="mt-1 text-sm text-gray-900">
                {formatMessageWithMentions(message.message)}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  const shouldShowTimestamp = (currentMessage, prevMessage) => {
    if (!prevMessage) return true;
    
    const currentDate = new Date(currentMessage.created_at);
    const prevDate = new Date(prevMessage.created_at);
    
    return (
      currentDate.getHours() !== prevDate.getHours() ||
      currentDate.getDate() !== prevDate.getDate() ||
      currentDate.getMonth() !== prevDate.getMonth() ||
      currentDate.getFullYear() !== prevDate.getFullYear()
    );
  };

  const formatMessageDate = (date) => {
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    
    if (date.toDateString() === today.toDateString()) {
      return 'Today ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } else if (date.toDateString() === yesterday.toDateString()) {
      return 'Yesterday ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } else {
      return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
    if (file.size > MAX_FILE_SIZE) {
      showAlert("Image size should be less than 5MB", "error");
      return;
    }

    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif'];
    if (!allowedTypes.includes(file.type)) {
      showAlert("Only JPEG, PNG and GIF images are allowed", "error");
      return;
    }

    const filePath = `${currentUser.id}/${Date.now()}_${file.name}`;
    
    try {

      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('file')
        .upload(filePath, file, {
          cacheControl: '3600',
          upsert: false,
        });
        
      if (uploadError) {
        console.error('Error uploading file:', uploadError);
        return;
      }
      
      const { data: { publicUrl } } = supabase.storage
        .from('file')
        .getPublicUrl(filePath);
        
      const messageData = {
        channel_id: selectedChannel.id,
        group_id: group_id,
        uid: currentUser.id,
        display_name: currentUser.email,
        message: publicUrl,
        type: 'image'
      };
      
      const { error: messageError } = await supabase
        .from("group_messages")
        .insert([messageData]);
        
      if (messageError) throw messageError;
      

    } catch (error) {
      console.error("Error uploading image:", error);
      showAlert("Failed to upload image. Please try again.", "error");
    }
  };

  useEffect(() => {
    if (!selectedChannel) return;

    const fetchMessages = async () => {
      const { data, error } = await supabase
        .from("group_messages")
        .select("*")
        .eq("channel_id", selectedChannel.id)
        .order("created_at", { ascending: true });

      if (error) {
        console.error("Error fetching messages:", error);
        showAlert("Failed to load messages.", "error");
      } else {
        // Create a Map to deduplicate messages by ID and ensure proper ordering
        const uniqueMessages = new Map();
        data?.forEach(message => {
          // Only add if not already present
          if (!uniqueMessages.has(message.id)) {
            uniqueMessages.set(message.id, message);
          }
        });
        setMessages(Array.from(uniqueMessages.values()));
      }
    };

    fetchMessages();

    const messageChannel = supabase.channel("realtime_group_messages_channel_" + selectedChannel.id);
    messageChannel.on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "group_messages",
        filter: `channel_id=eq.${selectedChannel.id}`,
      },
      (payload) => {
        console.log("Realtime message received:", payload);
        setMessages(prev => {
          // Create a Map of existing messages
          const messageMap = new Map(prev.map(m => [m.id, m]));
          
          // Only add the new message if it doesn't exist and has a valid ID
          if (payload.new && payload.new.id && !messageMap.has(payload.new.id)) {
            messageMap.set(payload.new.id, payload.new);
          }
          
          // Convert back to array and sort by created_at
          return Array.from(messageMap.values())
            .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
        });
      }
    ).subscribe();

    return () => {
      supabase.removeChannel(messageChannel);
    };
  }, [selectedChannel]);

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  useEffect(() => {
    if (channels.length > 0 && !selectedChannel) {
      setSelectedChannel(channels[0]);
    }
  }, [channels]);

  const handleDeleteGroup = async () => {
    setConfirmModal({
      isOpen: true,
      title: "Delete Study Group",
      message: "Are you sure you want to delete this group? This action cannot be undone.",
      confirmText: "Delete Group",
      confirmStyle: "danger",
      onConfirm: async () => {
        try {
          const { error } = await supabase
            .from("groups")
            .delete()
            .eq("id", group_id);

          if (error) throw error;
          
          router.push("/dashboard");
        } catch (error) {
          console.error("Error deleting group:", error);
          showAlert("Failed to delete group", "error");
        }
      }
    });
  };

  const handleRenameGroup = () => {
    setPromptModal({
      isOpen: true,
      title: "Rename Study Group",
      message: "Enter new name for the group:",
      initialValue: group.title,
      placeholder: "Group name",
      onConfirm: async (newName) => {
        try {
          const { error } = await supabase
            .from("Studygroups")
            .update({ title: newName })
            .eq("id", group_id);

          if (error) throw error;

          setGroup(prev => ({ ...prev, title: newName }));
          showAlert("Group renamed successfully", "success");
        } catch (error) {
          console.error("Error renaming group:", error);
          showAlert("Failed to rename group", "error");
        }
      }
    });
  };

  const toggleMemberAdmin = async (memberId) => {
    const member = members.find(m => m.uid === memberId);
    if (!member) return;

    try {
      const { error } = await supabase
        .from("group_members")
        .update({ is_admin: !member.is_admin })
        .eq("uid", memberId)
        .eq("group_id", group_id);

      if (error) throw error;

      setMembers(prev => prev.map(m => 
        m.uid === memberId ? { ...m, is_admin: !m.is_admin } : m
      ));

      showAlert(`Admin rights ${member.is_admin ? 'removed from' : 'granted to'} ${member.display_name || member.display_name}`, "success");
    } catch (error) {
      console.error("Error updating member admin status:", error);
      showAlert("Failed to update admin status", "error");
    }
  };

  const handleKickMember = async (memberId) => {
    const member = members.find(m => m.uid === memberId);
    if (!member) return;

    setConfirmModal({
      isOpen: true,
      title: "Kick Member",
      message: `Are you sure you want to remove ${member.display_name || member.display_name} from the group?`,
      confirmText: "Remove Member",
      confirmStyle: "danger",
      onConfirm: async () => {
        try {
          const { error } = await supabase
            .from("group_members")
            .delete()
            .eq("uid", memberId)
            .eq("group_id", group_id);

          if (error) throw error;

          setMembers(prev => prev.filter(m => m.uid !== memberId));
          showAlert("Member removed successfully", "success");
        } catch (error) {
          console.error("Error removing member:", error);
          showAlert("Failed to remove member", "error");
        }
      }
    });
  };

  const sortedMembers = () => {
    const owner = members.find(m => m.is_admin && m.uid === group.created_by);
    const currentUserMember = members.find(m => m.uid === currentUser?.id);
    const otherMembers = members.filter(m => 
      m.uid !== group.created_by && 
      m.uid !== currentUser?.id
    );

    // Sort other members by XP level in descending order
    const sortedOtherMembers = [...otherMembers].sort((a, b) => {
      // If XP is undefined, treat it as 0
      const xpA = a.xp || 0;
      const xpB = b.xp || 0;
      return xpB - xpA; // Sort in descending order
    });
    
    let sortedList = [];
    
    // Add current user first if they're not the owner
    if (currentUserMember && currentUserMember.uid !== group.created_by) {
      sortedList.push(currentUserMember);
    }
    
    // Add owner first if they're not the current user
    if (owner && owner.uid !== currentUser?.id) {
      sortedList.push(owner);
    }
    
    // Add other members sorted by XP
    sortedList = [...sortedList, ...sortedOtherMembers];
    
    return sortedList;
  };

  // Calculate user level based on XP
  const calculateLevel = (xp) => {
    // If xp is undefined or null, return level 1
    if (!xp) return 1;
    
    // A simple level calculation formula: 
    // Level = 1 + floor(sqrt(xp / 100))
    // This means:
    // Level 1: 0-99 XP
    // Level 2: 100-399 XP
    // Level 3: 400-899 XP
    // etc.
    return Math.floor(xp / 100) + 1;  };

  // Get color for level indicator
  const getLevelColor = (level) => {
    if (level >= 100) return 'bg-yellow-500';
    if (level >= 80) return 'bg-orange-500';
    if (level >= 60) return 'bg-red-500';
    if (level >= 40) return 'bg-purple-500';
    if (level >= 20) return 'bg-indigo-500';
    if (level >= 10) return 'bg-blue-500';
    if (level >= 5) return 'bg-green-500';
    return 'bg-gray-500';
  };

  // Get text color for level display
  const getLevelTextColor = (level) => {
    if (level >= 100) return 'text-yellow-600';
    if (level >= 80) return 'text-orange-600';
    if (level >= 60) return 'text-red-600';
    if (level >= 40) return 'text-purple-600';
    if (level >= 20) return 'text-indigo-600';
    if (level >= 10) return 'text-blue-600';
    if (level >= 5) return 'text-green-600';
    return 'text-gray-600';
  };

  // Update message subscription to handle competition messages
  useEffect(() => {
    const channel = supabase
      .channel(`room:${group_id}`)
      .on('postgres_changes', { 
        event: 'INSERT', 
        schema: 'public', 
        table: 'messages',
        filter: `group_id=eq.${group_id}`
      }, payload => {
        // Handle competition messages
        if (payload.new.message_type === 'competition') {
          const competitionData = JSON.parse(payload.new.content);
          
          switch (competitionData.type) {
            case 'competition_invite':
              if (competitionData.competition.challengerId === currentUser.id) {
                handleCompetitionInvite(competitionData.competition);
              }
              break;
              
            case 'competition_accepted':
              if (competitionData.competition.inviterId === currentUser.id) {
                setCompetitionState(competitionData.competition);
              }
              break;
              
            case 'competition_update':
            case 'competition_answer':
            case 'competition_next_question':
              if (
                competitionData.competition.inviterId === currentUser.id ||
                competitionData.competition.challengerId === currentUser.id
              ) {
                setCompetitionState(competitionData.competition);
              }
              break;
              
            case 'competition_ended':
              if (
                competitionData.competition.inviterId === currentUser.id ||
                competitionData.competition.challengerId === currentUser.id
              ) {
                setCompetitionState({
                  ...competitionData.competition,
                  status: 'finished'
                });
              }
              break;
              
            default:
              break;
          }
        } else {
          // ... existing message handling ...
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [group_id, currentUser?.id]);

  // Add competition timer effect
  useEffect(() => {
    if (competitionState.status === 'active' && competitionState.timeRemaining > 0) {
      competitionTimerRef.current = setInterval(() => {
        setCompetitionState(prev => ({
          ...prev,
          timeRemaining: prev.timeRemaining - 1
        }));
      }, 1000);

      return () => clearInterval(competitionTimerRef.current);
    }
  }, [competitionState.status, competitionState.timeRemaining]);

  // Add the member profile viewing functionality
  const handleShowUserProfile = (userId) => {
    if (userId) {
      setSelectedUserId(userId);
    }
  };

  const handleCloseUserProfile = () => {
    setSelectedUserId(null);
  };

  // Add onFriendStatusChange handler to update friend status when changed in the modal
  const handleFriendStatusChange = (userId, newStatus) => {
    setFriendStatus(prev => ({
      ...prev,
      [userId]: newStatus
    }));
  };

  // Filter members for mention selector
  const filteredMentions = members.filter(member => {
    if (!mentionQuery) return true;
    return member.display_name?.toLowerCase().includes(mentionQuery.toLowerCase()) ||
           member.full_name?.toLowerCase().includes(mentionQuery.toLowerCase());
  });

  const insertMention = (member) => {
    const before = messageText.substring(0, mentionStartIndex);
    const after = messageText.substring(mentionStartIndex + mentionQuery.length + 1);
    const newText = `${before}@${member.display_name || member.full_name} ${after}`;
    setMessageText(newText);
    setShowMentionMenu(false);
  };

  // Add flashcard race command
  const [showFlashcardRaceMemberSelect, setShowFlashcardRaceMemberSelect] = useState(false);
  const [selectedFlashcardExam, setSelectedFlashcardExam] = useState(''); // Change from null to empty string
  const [selectedMemberIndex, setSelectedMemberIndex] = useState(0);
  
  const handleFlashcardRaceInvite = async (memberId) => {
    if (!currentUser?.id || !memberId) return;
    
    try {
      // First check if user has any exams to use for the flashcard race
      if (!userExams || userExams.length === 0) {
        showAlert("You need to have exams before you can start a flashcard race", "error");
        return;
      }
      
      // Default to first exam if none selected
      const examId = selectedFlashcardExam && selectedFlashcardExam !== '' 
        ? selectedFlashcardExam 
        : userExams[0].id;
      
      // Get member details
      const challengeMember = members.find(m => m.uid === memberId);
      if (!challengeMember) {
        showAlert("Could not find the selected member", "error");
        return;
      }

      // Create a flashcard race invitation
      const { data: invitationData, error } = await supabase
        .from('game_invitations')
        .insert({
          sender_id: currentUser.id,
          receiver_id: memberId,
          status: 'pending',
          game_type: 'flashcard_race',
          sent_at: new Date().toISOString(),
          sender_name: currentUser.full_name || currentUser.email,
          metadata: {
            exam_id: examId,
            group_id: group_id
          }
        })
        .select();

      if (error) {
        console.error("Error creating flashcard race invitation:", error);
        showAlert("Failed to send invitation", "error");
        return;
      }

      // Get the invitation ID from the returned data
      const invitationId = invitationData[0]?.id;
      if (!invitationId) {
        console.error("No invitation ID returned");
        showAlert("Failed to create invitation", "error");
        return;
      }

      // Send a message notification in the chat
      const messageData = {
        channel_id: selectedChannel.id,
        group_id: group_id,
        uid: currentUser.id,
        display_name: currentUser.display_name || currentUser.email,
        message: `Invited ${challengeMember.display_name || challengeMember.full_name} to a Flashcard Race!`,
        type: 'flashcard_race_invite',
        metadata: {
          invited_user: memberId,
          exam_id: examId,
          invitation_id: invitationId // Store the actual invitation ID
        }
      };

      const { error: messageError } = await supabase
        .from("group_messages")
        .insert([messageData]);
      
      if (messageError) {
        console.error("Error sending invitation message:", messageError);
      }

      setMessageText("");
      setShowFlashcardRaceMemberSelect(false);
      showAlert(`Flashcard race invitation sent to ${challengeMember.display_name || challengeMember.full_name}`, "success");
    } catch (error) {
      console.error("Error in flashcard race invitation:", error);
      showAlert("Failed to send invitation", "error");
    }
  };

  if (!group) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  return (
    <>
      <div className="h-screen flex flex-col">
        {/* Mobile header */}
        <div className="md:hidden flex items-center justify-between p-4 border-b">
          <button
            onClick={() => setMobileView('channels')}
            className="p-2 hover:bg-gray-100 rounded-full"
          >
            <AiOutlineMenu size={24} />
          </button>
          <h1 className="text-lg font-semibold">{group.title}</h1>
          <button
            onClick={() => setMobileView('members')}
            className="p-2 hover:bg-gray-100 rounded-full"
          >
            <div className="relative">
              <AiOutlineMenu size={24} />
              <span className="absolute -top-1 -right-1 bg-blue-500 text-white rounded-full w-4 h-4 flex items-center justify-center text-xs">
                {members.length}
              </span>
            </div>
          </button>
        </div>

        {/* Desktop header */}
        <div className="hidden md:flex items-center justify-between gap-2 p-4 border-b">
          <div className="flex items-center gap-2">
            <Link href="/dashboard" className="hover:underline font-bold">
              Dashboard
            </Link>
            <span>/</span>
            <span>{group.title}</span>
          </div>
          {isCurrentUserAdmin && (
            <div className="relative">
              <button
                onClick={() => setShowgroupsettings(!showgroupsettings)}
                className="p-2 hover:bg-gray-100 rounded-full"
              >
                <AiOutlineSetting size={24} />
              </button>
              {showgroupsettings && (
                <div className="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg py-1 z-50">
                  <div
                    onClick={handleRenameGroup}
                    className="block w-full text-left px-4 py-2 hover:bg-gray-100 cursor-pointer"
                  >
                    Rename Group
                  </div>
                  <div
                    onClick={() => setShowMemberSettings(true)}
                    className="block w-full text-left px-4 py-2 hover:bg-gray-100 cursor-pointer"
                  >
                    Manage Members
                  </div>
                  <div
                    onClick={handleDeleteGroup}
                    className="block w-full text-left px-4 py-2 text-red-600 hover:bg-gray-100 cursor-pointer"
                  >
                    Delete Group
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Main content */}
        <div className="flex h-[calc(100vh-57px)]">
          {/* Left sidebar - Channels */}
          <div className={`
            md:w-1/4 border-r border-gray-200
            ${mobileView === 'channels' ? 'fixed inset-0 bg-white z-40' : 'hidden md:block'}
          `}>
            {/* Channel mobile header */}
            {mobileView === 'channels' && (
              <div className="flex items-center justify-between p-4 border-b md:hidden">
                <h2 className="text-xl font-bold">Channels</h2>
                <button
                  onClick={() => setMobileView('chat')}
                  className="p-2 hover:bg-gray-100 rounded-full"
                >
                  <AiOutlineClose size={24} />
                </button>
              </div>
            )}
            
            {/* Channel content */}
            <div className="p-4 overflow-y-auto h-full">
              {/* Folders and channels rendering */}
              {orderedFolders.map((folderId, folderIndex) => {
                const folder = folders.find(f => f.id === folderId);
                if (!folder) return null;
                return (
                  <div key={folder.id}>
                    {dropTarget?.type === 'folder' && dropTarget.index === folderIndex && (
                      <div className="h-1 bg-blue-500 rounded my-1" />
                    )}
                    <div
                      draggable
                      onDragStart={(e) => handleFolderDragStart(e, folder.id, folderIndex)}
                      onDragOver={(e) => handleFolderDragOver(e, folderIndex)}
                      onDragLeave={handleFolderDragLeave}
                      onDrop={(e) => handleFolderDrop(e, folderIndex)}
                      onClick={() => toggleFolder(folder.id)}
                      onDragEnd={() => {
                        setDraggedItem(null);
                        setDropTarget(null);
                      }}
                      className={`group flex items-center justify-between cursor-pointer p-2 ${
                        draggedItem?.type === 'folder' && draggedItem.name === folder.id
                          ? 'opacity-50'
                          : ''
                      } bg-gray-200 rounded mt-2 hover:bg-gray-300 transition-colors`}
                    >
                      <span className="font-semibold">{folder.name}</span>
                      <div className="flex items-center gap-2">
                        <div className="hidden group-hover:flex items-center gap-1">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleEditFolder(folder);
                            }}
                            className="p-1 hover:bg-gray-400 rounded"
                          >
                            <AiOutlineEdit size={16} />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteFolder(folder.id);
                            }}
                            className="p-1 hover:bg-gray-400 rounded text-red-600"
                          >
                            <AiOutlineDelete size={16} />
                          </button>
                        </div>
                        {folderOpen[folder.id] ? (
                          <AiOutlineCaretDown />
                        ) : (
                          <AiOutlineCaretRight />
                        )}
                      </div>
                    </div>
                    {folderOpen[folder.id] && (
                      <ul className="ml-4 mt-1">
                        {(channelsOrder[folder.id] || []).length === 0 ? (
                          <div
                            className={`p-4 border-2 border-dashed rounded-md ${
                              dropTarget?.type === 'channel' && dropTarget.folderName === folder.id
                                ? 'border-blue-500 bg-blue-50'
                                : 'border-gray-300'
                            }`}
                            onDragOver={(e) => handleChannelDragOver(e, folder.id, 0)}
                            onDrop={(e) => handleChannelDrop(e, folder.id, 0)}
                          >
                            Drop channel here
                          </div>
                        ) : (
                          <>
                            {(channelsOrder[folder.id] || []).map((channelId, channelIndex) => {
                              const channel = groupedChannels[folder.id]?.find(ch => ch.id === channelId);
                              if (!channel) return null;
                              return (
                                <li key={channel.id}>
                                  {dropTarget?.type === 'channel' && 
                                   dropTarget.folderName === folder.id && 
                                   dropTarget.index === channelIndex && (
                                    <div className="h-1 bg-blue-500 rounded my-1" />
                                  )}
                                  <div
                                    draggable
                                    onDragStart={(e) => handleChannelDragStart(e, channel.id, folder.id, channelIndex)}
                                    onDragOver={(e) => handleChannelDragOver(e, folder.id, channelIndex)}
                                    onDrop={(e) => handleChannelDrop(e, folder.id, channelIndex)}
                                    onClick={() => setSelectedChannel(channel)}
                                    className={`group flex items-center justify-between p-2 cursor-pointer rounded ${
                                      draggedItem?.type === 'channel' && draggedItem.id === channel.id
                                        ? 'opacity-50'
                                        : ''
                                    } ${
                                      selectedChannel && selectedChannel.id === channel.id
                                        ? "bg-blue-100"
                                        : "hover:bg-gray-100"
                                    }`}
                                  >
                                    <span>{channel.title}</span>
                                    <div className="hidden group-hover:flex items-center gap-1">
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleEditChannel(channel);
                                        }}
                                        className="p-1 hover:bg-gray-200 rounded"
                                      >
                                        <AiOutlineEdit size={16} />
                                      </button>
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleDeleteChannel(channel.id);
                                        }}
                                        className="p-1 hover:bg-gray-200 rounded text-red-600"
                                      >
                                        <AiOutlineDelete size={16} />
                                      </button>
                                    </div>
                                  </div>
                                </li>
                              );
                            })}
                            {dropTarget?.type === 'channel' && 
                             dropTarget.folderName === folder.id && 
                             dropTarget.index === channelsOrder[folder.id]?.length && (
                              <div className="h-1 bg-blue-500 rounded my-1" />
                            )}
                          </>
                        )}
                      </ul>
                    )}
                  </div>
                );
              })}
              {dropTarget?.type === 'folder' && dropTarget.index === orderedFolders.length && (
                <div className="h-1 bg-blue-500 rounded my-1" />
              )}
              {ungroupedChannels.length > 0 && (
                <>
                  <ul className="ml-4 mt-1">
                    {ungroupedChannelsOrder.map((channelId, index) => {
                      const channel = ungroupedChannels.find(ch => ch.id === channelId);
                      if (!channel) return null;
                      return (
                        <li key={channel.id}>
                          {dropTarget?.type === 'channel' && 
                           dropTarget.folderName === null && 
                           dropTarget.index === index && (
                            <div className="h-1 bg-blue-500 rounded my-1" />
                          )}
                          <div
                            draggable
                            onDragStart={(e) => handleUngroupedChannelDragStart(e, channel.id, index)}
                            onDragOver={(e) => handleChannelDragOver(e, null, index)}
                            onDrop={(e) => handleChannelDrop(e, null, index)}
                            onClick={() => setSelectedChannel(channel)}
                            className={`group flex items-center justify-between p-2 cursor-pointer rounded ${
                              draggedItem?.type === 'channel' && draggedItem.id === channel.id
                                ? 'opacity-50'
                                : ''
                            } ${
                              selectedChannel && selectedChannel.id === channel.id
                                ? "bg-blue-100"
                                : "hover:bg-gray-100"
                            }`}
                          >
                            <span>{channel.title}</span>
                            <div className="hidden group-hover:flex items-center gap-1">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleEditChannel(channel);
                                }}
                                className="p-1 hover:bg-gray-200 rounded"
                              >
                                <AiOutlineEdit size={16} />
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteChannel(channel.id);
                                }}
                                className="p-1 hover:bg-gray-200 rounded text-red-600"
                              >
                                <AiOutlineDelete size={16} />
                              </button>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                    {dropTarget?.type === 'channel' && 
                     dropTarget.folderName === null && 
                     dropTarget.index === ungroupedChannelsOrder.length && (
                      <div className="h-1 bg-blue-500 rounded my-1" />
                    )}
                  </ul>
                </>
              )}  
              <div className="mt-4 space-y-2">
                <button 
                  onClick={() => setIsCreatingChannel(true)} 
                  className="w-full px-4 py-2 text-blue-500 hover:bg-blue-50 rounded-md transition-colors flex items-center gap-2"
                >
                  <AiOutlinePlus /> Create Channel
                </button>
                <button 
                  onClick={() => setIsInviteOpen(true)} 
                  className="w-full px-4 py-2 text-blue-500 hover:bg-blue-50 rounded-md transition-colors"
                >
                  Invite Users
                </button>
                <button 
                  onClick={() => setIsCreatingFolder(true)}
                  className="w-full px-4 py-2 text-blue-500 hover:bg-blue-50 rounded-md transition-colors"
                >
                  Create Folder
                </button>
              </div>
            </div>
          </div>

          {/* Center - Chat */}
          <div className={`
            flex-1 flex flex-col
            ${mobileView === 'chat' ? 'block' : 'hidden md:flex'}
          `}>
            {/* Chat content */}
            {selectedChannel ? (
              <>
                <div className="flex-1 overflow-y-auto p-4">
                  {/* Messages rendering */}
                  {messages.map((message) => renderMessage(message))}
                  <div ref={messagesEndRef} />
                </div>
                <div className="border-t p-4 relative">
                  {/* Message input area */}
                  <form onSubmit={handleSendMessage} className="flex gap-2">
                    <div className="flex-1 relative flex gap-2">
                      <label className="cursor-pointer p-2 hover:bg-gray-100 rounded-full">
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleImageUpload}
                          className="hidden"
                        />
                        <AiOutlineCamera size={20} className="text-gray-600" />
                      </label>
                      <input
                        type="text"
                        value={messageText}
                        onChange={handleMessageInputChange}
                        onKeyDown={handleKeyDown}
                        placeholder="Type your message... (try /share or @username)"
                        className="w-full px-4 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                      
                      {/* Mention menu */}
                      {showMentionMenu && (
                        <div className="absolute bottom-full left-0 w-full bg-white border rounded-lg shadow-lg mb-1 max-h-48 overflow-y-auto">
                          <div className="px-4 py-2 bg-gray-100 font-medium">
                            Mention a member
                          </div>
                          {filteredMentions.length > 0 ? (
                            filteredMentions.map((member, index) => (
                              <button
                                key={member.uid}
                                type="button"
                                onClick={() => insertMention(member)}
                                className={`w-full px-4 py-2 text-left hover:bg-gray-100 flex items-center gap-2 ${
                                  index === selectedMentionIndex ? 'bg-blue-50' : ''
                                }`}
                              >
                                <div className="w-8 h-8 relative overflow-hidden rounded-full">
                                  <Image
                                    src={member.avatar || "/default-avatar.png"}
                                    alt="avatar"
                                    width={32}
                                    height={32}
                                    className="object-cover"
                                  />
                                </div>
                                <span>{member.display_name || member.full_name}</span>
                              </button>
                            ))
                          ) : (
                            <div className="px-4 py-2 text-gray-500 italic">
                              No matching members found
                            </div>
                          )}
                        </div>
                      )}
                      
                      {showCommandMenu && (
                        <div className="absolute bottom-full left-0 w-full bg-white border rounded-lg shadow-lg mb-1 max-h-48 overflow-y-auto">
                          {commandSuggestions.map((cmd, index) => (
                            <button
                              key={cmd.command}
                              type="button"
                              onClick={() => {
                                setMessageText(`/${cmd.command} `);
                                setShowCommandMenu(false);
                                if (cmd.command === 'share') {
                                  setNotesMenu(true);
                                  setSelectedNoteIndex(0);
                                } else if (cmd.command === 'flashcardrace') {
                                  setShowFlashcardRaceMemberSelect(true);
                                }
                              }}
                              className={`w-full px-4 py-2 text-left hover:bg-gray-100 flex items-center gap-2 ${
                                index === selectedCommandIndex ? 'bg-blue-50' : ''
                              }`}
                            >
                              <span className="font-bold">/{cmd.command}</span>
                              <span className="text-gray-600 text-sm">{cmd.description}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      
                      {showMemberSelect && (
                        <div className="absolute bottom-full left-0 w-full bg-white border rounded-lg shadow-lg mb-1 max-h-48 overflow-y-auto">
                          <div className="px-4 py-2 bg-gray-100 font-medium">
                            Select Member to Challenge
                          </div>
                          {members.filter(m => m.uid !== currentUser?.id).map((member, index) => (
                            <button
                              key={member.uid}
                              type="button"
                              onClick={async () => {
                                setShowMemberSelect(false);
                                setMessageText('');
                                await startCompetition(member.uid, member.full_name);
                                showAlert(`Competition invite sent to ${member.full_name}`, 'success');
                              }}
                              className={`w-full px-4 py-2 text-left hover:bg-gray-100 flex items-center gap-2 ${
                                index === selectedCommandIndex ? 'bg-blue-50' : ''
                              }`}
                            >
                              <div className="w-8 h-8 relative">
                                <Image
                                  src={member.avatar || "/default-avatar.png"}
                                  alt="avatar"
                                  fill="true"
                                  className="rounded-full"
                                />
                              </div>
                              <span>{member.full_name}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {notesMenu && (
                        <div className="absolute bottom-full left-0 w-full bg-white border rounded-lg shadow-lg mb-1 max-h-48 overflow-y-auto">
                          {!shareType ? (
                            <>
                              <div className="px-4 py-2 bg-gray-100 font-medium">
                                Select Type to Share
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setShareType('note');
                                  setSelectedNoteIndex(0);
                                  setMessageText('/share note ');
                                }}
                                className={`w-full px-4 py-2 text-left hover:bg-gray-100 flex items-center gap-2 ${
                                  selectedNoteIndex === 0 ? 'bg-blue-50' : ''
                                }`}
                              >
                                <span>Note</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setShareType('exam');
                                  setSelectedNoteIndex(0);
                                  setMessageText('/share exam ');
                                }}
                                className={`w-full px-4 py-2 text-left hover:bg-gray-100 flex items-center gap-2 ${
                                  selectedNoteIndex === 1 ? 'bg-blue-50' : ''
                                }`}
                              >
                                <span>Exam</span>
                              </button>
                            </>
                          ) : (
                            <>
                              <div className="px-4 py-2 bg-gray-100 font-medium">
                                Select {shareType === 'note' ? 'Note' : 'Exam'} to Share
                              </div>
                              {(shareType === 'note' ? userNotes : userExams).map((item, index) => (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => {
                                    shareType === 'note' ? shareNote(item.id) : shareExam(item.id);
                                    setNotesMenu(false);
                                    setShareType(null);
                                    setMessageText('');
                                  }}
                                  className={`w-full px-4 py-2 text-left hover:bg-gray-100 flex items-center gap-2 ${
                                    selectedNoteIndex === index ? 'bg-blue-50' : ''
                                  }`}
                                >
                                  <span>{item.title}</span>
                                </button>
                              ))}
                              {(shareType === 'note' ? userNotes : userExams).length === 0 && (
                                <div className="px-4 py-2 text-gray-500 italic">
                                  No {shareType === 'note' ? 'notes' : 'exams'} available
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      )}
                    </div>
                    <button 
                      type="submit" 
                      className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
                      disabled={isProcessingCommand}
                    >
                      <AiOutlineSend size={20} />
                    </button>
                  </form>
                </div>
              </>
            ) : (
              <div className="p-4">Please select a channel.</div>
            )}
          </div>

          {/* Right sidebar - Members */}
          <div className={`
            md:w-1/4 border-l border-gray-200
            ${mobileView === 'members' ? 'fixed inset-0 bg-white z-40' : 'hidden md:block'}
          `}>
            {/* Members mobile header */}
            {mobileView === 'members' && (
              <div className="flex items-center justify-between p-4 border-b md:hidden">
                <h2 className="text-xl font-bold">Members</h2>
                <button
                  onClick={() => setMobileView('chat')}
                  className="p-2 hover:bg-gray-100 rounded-full"
                >
                  <AiOutlineClose size={24} />
                </button>
              </div>
            )}
            
            {/* Members list */}
            <div className="p-4 overflow-y-auto h-full">
              <h2 className="text-2xl font-semibold mb-4">Members</h2>
              <div className="flex items-center justify-between mb-3">
                <p className="text-sm text-gray-600">Sorted by XP level</p>
                <div className="flex items-center text-xs text-gray-500">
                  <span className="w-2 h-2 rounded-full bg-blue-500 mr-1"></span>
                  <span>You</span>
                </div>
              </div>
              <ul className="space-y-3">
                {sortedMembers().map((member) => (
                  <li 
                    key={member.uid} 
                    className={`flex items-center gap-3 p-2 border rounded transition-colors ${
                      member.uid === currentUser?.id ? 'bg-blue-50 hover:bg-blue-100' : 'hover:bg-gray-50'
                    }`}
                  >
                    <div 
                      className="flex flex-1 items-center gap-3 cursor-pointer"
                      onClick={() => handleShowUserProfile(member.uid)}
                    >
                      <div className="w-12 h-12 relative">
                        <Image
                          src={member.avatar || "/default-avatar.png"}
                          alt="avatar"
                          fill={true}
                          className="rounded-full"
                        />
                        {/* Level indicator with styles based on level */}
                        <div 
                          className={`absolute backdrop-blur-2xl -bottom-1 -right-1 text-white text-xs font-bold rounded-full w-6 h-6 flex items-center justify-center border-2 border-white shadow-md transition-all
                            ${getLevelColor(calculateLevel(member.xp))}
                          `}
                          title={`Level ${calculateLevel(member.xp)}`}
                        >
                          {calculateLevel(member.xp)-1}
                        </div>
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span>{member.display_name || member.display_name}</span>
                          {member.uid === group.created_by && (
                            <AiOutlineCrown className="text-yellow-500" title="Owner" />
                          )}
                          {member.is_admin && member.uid !== group.created_by && (
                            <AiOutlineSetting className="text-blue-500" title="Admin" />
                          )}
                        </div>
                        {member.uid === currentUser?.id && (
                          <span className="text-sm text-blue-600">You</span>
                        )}
                      </div>
                    </div>
                    
                    {/* Add Friend button - only show if not self and not already friends */}
                    {member.uid !== currentUser?.id && (
                      <div>
                        {friendStatus[member.uid] === 'none' && (
                          <button 
                            className="p-2 text-blue-600 hover:bg-blue-100 rounded-full" 
                            title="Add friend"
                            onClick={(e) => {
                              sendFriendRequest(member.uid);
                            }}
                          >
                            <RiUserAddLine size={18} />
                          </button>
                        )}
                        {friendStatus[member.uid] === 'pending' && (
                          <button 
                            className="p-2 text-green-600 hover:bg-green-100 rounded-full" 
                            title="Accept friend request"
                            onClick={(e) => {
                              acceptFriendRequest(member.uid);
                            }}
                          >
                            <RiUserReceivedLine size={18} />
                          </button>
                        )}
                        {friendStatus[member.uid] === 'sent' && (
                          <div className="p-2 text-gray-500" title="Friend request sent">
                            <RiUserSharedLine size={18} />
                          </div>
                        )}
                        {friendStatus[member.uid] === 'friend' && (
                          <div className="p-2 text-green-600" title="Friends">
                            <RiUserStarLine size={18} />
                          </div>
                        )}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* Modals */}
      {showMemberSettings && (
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
          {/* Member settings modal content */}
          <div className="bg-white p-6 rounded-lg shadow-lg w-[800px] max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-2xl font-semibold">Manage Members</h3>
              <button
                onClick={() => setShowMemberSettings(false)}
                className="p-2 hover:bg-gray-100 rounded-full"
              >
                <AiOutlineClose size={20} />
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 px-4">Member</th>
                    <th className="text-left py-3 px-4">Email</th>
                    <th className="text-left py-3 px-4">XP / Level</th>
                    <th className="text-right py-3 px-4">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {members
                    .filter(member => member.uid !== group.created_by && member.uid !== currentUser?.id)
                    .sort((a, b) => (b.xp || 0) - (a.xp || 0)) // Sort by XP in descending order
                    .map((member) => (
                      <tr 
                        key={member.uid}
                        className="border-b last:border-b-0"
                      >
                        <td className="py-4 px-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 relative">
                              <Image
                                src={member.avatar || "/default-avatar.png"}
                                alt="avatar"
                                fill="true"
                                className="rounded-full"
                              />
                            </div>
                            <span className="font-medium">{member.display_name || member.display_name}</span>
                          </div>
                        </td>
                        <td className="py-4 px-4 text-gray-600">
                          {member.display_name}
                        </td>
                        <td className="py-4 px-4">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => toggleMemberAdmin(member.uid)}
                              className={`px-4 py-2 rounded-md text-sm flex items-center gap-2 ${
                                member.is_admin 
                                  ? 'bg-red-100 text-red-600 hover:bg-red-200'
                                  : 'bg-green-100 text-green-600 hover:bg-green-200'
                              }`}
                            >
                              <AiOutlineSetting size={18} />
                              {member.is_admin ? <GrUserAdmin className="text-red-600" size={18}/> : <GrUserAdmin className="text-green-600" size={18}/>
                            }
                            </button>
                            <button
                              onClick={() => handleKickMember(member.uid)}
                              className="p-2 text-red-600 hover:bg-red-100 rounded-md"
                              title="Remove from group"
                            >
                              <AiOutlineUserDelete size={20} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            {members.filter(member => member.uid !== group.created_by && member.uid !== currentUser?.id).length === 0 && (
              <div className="text-center py-8 text-gray-500">
                No other members to manage
              </div>
            )}
          </div>
        </div>
      )}

      {/* Replace showRenameModal with promptModal */}
      <PromptModal
        isOpen={promptModal.isOpen}
        onClose={() => setPromptModal(prev => ({ ...prev, isOpen: false }))}
        onSubmit={(value) => {
          promptModal.onConfirm(value);
          setPromptModal(prev => ({ ...prev, isOpen: false }));
        }}
        title={promptModal.title}
        message={promptModal.message}
        submitText="Save"
        initialValue={promptModal.initialValue}
        placeholder={promptModal.placeholder}
      />


      <ConfirmModal
        isOpen={confirmModal.isOpen}
        onClose={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
        onConfirm={confirmModal.onConfirm}
        title={confirmModal.title}
        message={confirmModal.message}
        confirmText={confirmModal.confirmText}
        confirmStyle={confirmModal.confirmStyle}
      />

      {/* User Profile Modal */}
      {selectedUserId && (
        <UserProfileModal
          userId={selectedUserId}
          onClose={handleCloseUserProfile}
          onFriendStatusChange={handleFriendStatusChange}
        />
      )}

      {/* Channel Creation Modal */}
      {isCreatingChannel && (
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
          <div className="bg-white p-6 rounded-lg shadow-lg w-[500px]">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-semibold">Create New Channel</h3>
              <button
                onClick={() => setIsCreatingChannel(false)}
                className="p-2 hover:bg-gray-100 rounded-full"
              >
                <AiOutlineClose size={20} />
              </button>
            </div>
            <form onSubmit={handleSubmitChannel} className="space-y-4">
              <div>
                <label className="block text-gray-700 mb-1">Channel Name</label>
                <input
                  type="text"
                  value={newChannel.title}
                  onChange={(e) => setNewChannel({...newChannel, title: e.target.value})}
                  className="w-full px-4 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="e.g. general, homework-help"
                  required
                />
              </div>
              <div>
                <label className="block text-gray-700 mb-1">Description (optional)</label>
                <textarea
                  value={newChannel.description}
                  onChange={(e) => setNewChannel({...newChannel, description: e.target.value})}
                  className="w-full px-4 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Describe the purpose of this channel"
                  rows="3"
                />
              </div>
              <div>
                <label className="block text-gray-700 mb-1">Folder (optional)</label>
                <select
                  value={newChannel.folder}
                  onChange={(e) => setNewChannel({...newChannel, folder: e.target.value})}
                  className="w-full px-4 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">No folder</option>
                  {folders.map(folder => (
                    <option key={folder.id} value={folder.id}>{folder.name}</option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 mt-6">
                <button
                  type="button"
                  onClick={() => setIsCreatingChannel(false)}
                  className="px-4 py-2 border rounded hover:bg-gray-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
                >
                  Create Channel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Invite Users Modal */}
      {isInviteOpen && (
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
          <div className="bg-white p-6 rounded-lg shadow-lg w-[500px]">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-semibold">Invite Users</h3>
              <button
                onClick={() => setIsInviteOpen(false)}
                className="p-2 hover:bg-gray-100 rounded-full"
              >
                <AiOutlineClose size={20} />
              </button>
            </div>
            <form onSubmit={handleInviteUser} className="space-y-4">
              <div>
                <label className="block text-gray-700 mb-1">Email Address</label>
                <input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  className="w-full px-4 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Enter email to invite"
                  required
                />
              </div>
              <p className="text-sm text-gray-600">
                An invitation email will be sent to this address
              </p>
              <div className="flex justify-end gap-2 mt-6">
                <button
                  type="button"
                  onClick={() => setIsInviteOpen(false)}
                  className="px-4 py-2 border rounded hover:bg-gray-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
                >
                  Send Invitation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Folder Modal */}
      {isCreatingFolder && (
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
          <div className="bg-white p-6 rounded-lg shadow-lg w-[500px]">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-semibold">Create New Folder</h3>
              <button
                onClick={() => setIsCreatingFolder(false)}
                className="p-2 hover:bg-gray-100 rounded-full"
              >
                <AiOutlineClose size={20} />
              </button>
            </div>
            <form onSubmit={handleCreateFolder} className="space-y-4">
              <div>
                <label className="block text-gray-700 mb-1">Folder Name</label>
                <input
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  className="w-full px-4 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="e.g. General, Courses, Projects"
                  required
                />
              </div>
              <div className="flex justify-end gap-2 mt-6">
                <button
                  type="button"
                  onClick={() => setIsCreatingFolder(false)}
                  className="px-4 py-2 border rounded hover:bg-gray-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
                >
                  Create Folder
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Flashcard Race Member Selection Modal */}
      {showFlashcardRaceMemberSelect && (
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
          <div className="bg-white p-6 rounded-lg shadow-lg w-[500px]">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-semibold">Select Member to Challenge</h3>
              <button
                onClick={() => setShowFlashcardRaceMemberSelect(false)}
                className="p-2 hover:bg-gray-100 rounded-full"
              >
                <AiOutlineClose size={20} />
              </button>
            </div>
            <form onSubmit={handleFlashcardRaceInvite} className="space-y-4">
              <div>
                <label className="block text-gray-700 mb-1">Select Exam</label>
                <select
                  value={selectedFlashcardExam || ''}
                  onChange={(e) => setSelectedFlashcardExam(e.target.value)}
                  className="w-full px-4 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {userExams && userExams.length > 0 ? (
                    userExams.map(exam => (
                      <option key={exam.id} value={exam.id}>{exam.title}</option>
                    ))
                  ) : (
                    <option value="">No exams available</option>
                  )}
                </select>
              </div>
              <div className="flex justify-end gap-2 mt-6">
                <button
                  type="button"
                  onClick={() => setShowFlashcardRaceMemberSelect(false)}
                  className="px-4 py-2 border rounded hover:bg-gray-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
                >
                  Send Invitation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Flashcard Race Member Selection Modal */}
      {showFlashcardRaceMemberSelect && userExams?.length > 0 && (
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
          <div className="bg-white p-6 rounded-lg shadow-lg w-[500px]">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-semibold">Select Member to Challenge</h3>
              <button
                onClick={() => setShowFlashcardRaceMemberSelect(false)}
                className="p-2 hover:bg-gray-100 rounded-full"
              >
                <AiOutlineClose size={20} />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-gray-700 mb-1">Select Exam</label>
                <select
                  value={selectedFlashcardExam || (userExams[0]?.id || '')}
                  onChange={(e) => setSelectedFlashcardExam(e.target.value)}
                  className="w-full px-4 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {userExams.map(exam => (
                    <option key={exam.id} value={exam.id}>{exam.title}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-gray-700 mb-1">Select Member</label>
                <div className="max-h-60 overflow-y-auto border rounded-lg">
                  {members.filter(m => m.uid !== currentUser?.id).map((member, index) => (
                    <div 
                      key={member.uid}
                      onClick={() => handleFlashcardRaceInvite(member.uid)}
                      className="p-3 flex items-center rounded-lg cursor-pointer transition hover:bg-gray-50"
                    >
                      <div className="relative w-10 h-10 mr-3">
                        <Image
                          src={member.avatar || "/default-avatar.png"}
                          alt={member.display_name || member.full_name}
                          fill
                          className="rounded-full"
                        />
                      </div>
                      <span>{member.display_name || member.full_name}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 mt-6">
                <button
                  type="button"
                  onClick={() => setShowFlashcardRaceMemberSelect(false)}
                  className="px-4 py-2 border rounded hover:bg-gray-100"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* No exams warning for flashcard race */}
      {showFlashcardRaceMemberSelect && (!userExams || userExams.length === 0) && (
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50 z-50">
          <div className="bg-white p-6 rounded-lg shadow-lg w-[500px]">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-semibold">Cannot Start Flashcard Race</h3>
              <button
                onClick={() => setShowFlashcardRaceMemberSelect(false)}
                className="p-2 hover:bg-gray-100 rounded-full"
              >
                <AiOutlineClose size={20} />
              </button>
            </div>
            <p className="text-red-600 mb-6">
              You need to have at least one exam with flashcards to start a race. Please create an exam first.
            </p>
            <div className="flex justify-end">
              <button
                onClick={() => setShowFlashcardRaceMemberSelect(false)}
                className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
} 
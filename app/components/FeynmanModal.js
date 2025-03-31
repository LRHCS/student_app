import { IoMdClose } from 'react-icons/io'
import FeynmanAI from './FeynmanAI'

export default function FeynmanModal({ isOpen, setIsOpen, examId, topicId }) {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black bg-opacity-50 flex items-center justify-center">
            <div className="relative w-full max-w-3xl mx-4 bg-white rounded-lg shadow-xl animate-fadeIn">
                <div className="absolute right-0 top-0 pr-4 pt-4">
                    <button
                        onClick={() => setIsOpen(false)}
                        className="text-gray-400 hover:text-gray-500 focus:outline-none"
                    >
                        <IoMdClose className="h-6 w-6" />
                    </button>
                </div>
                <div className="p-6">
                    <FeynmanAI examId={examId} topicId={topicId} />
                </div>
            </div>
        </div>
    )
}

// Add this to your globals.css file if you haven't already:
// @keyframes fadeIn {
//   from { opacity: 0; transform: scale(0.95); }
//   to { opacity: 1; transform: scale(1); }
// }
// .animate-fadeIn {
//   animation: fadeIn 0.2s ease-out;
// } 
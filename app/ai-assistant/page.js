import AssistantChat from './components/AssistantChat';

export const metadata = {
  title: 'AI Study Assistant',
  description: 'Your intelligent assistant that understands natural language to help manage your studies',
};

export default function AiAssistantPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <main className="flex-1 p-6 md:p-10 max-w-5xl mx-auto w-full">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-violet-800 mb-2">AI Study Assistant</h1>
          <p className="text-gray-600">
            Your intelligent assistant that understands natural language to manage your study materials
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <div className="bg-white p-6 rounded-lg shadow border border-gray-200">
            <h2 className="text-xl font-semibold mb-4 text-violet-700">What I Can Do</h2>
            <ul className="space-y-3">
              <li className="flex items-start">
                <span className="bg-violet-100 text-violet-800 p-1 rounded mr-2 mt-0.5">•</span>
                <span>Manage your courses, topics, lessons, assignments, and exams</span>
              </li>
              <li className="flex items-start">
                <span className="bg-violet-100 text-violet-800 p-1 rounded mr-2 mt-0.5">•</span>
                <span>Generate mind maps from your lesson content</span>
              </li>
              <li className="flex items-start">
                <span className="bg-violet-100 text-violet-800 p-1 rounded mr-2 mt-0.5">•</span>
                <span>Create pre-study materials to prepare for lessons</span>
              </li>
              <li className="flex items-start">
                <span className="bg-violet-100 text-violet-800 p-1 rounded mr-2 mt-0.5">•</span>
                <span>Generate practice questions for effective learning</span>
              </li>
              <li className="flex items-start">
                <span className="bg-violet-100 text-violet-800 p-1 rounded mr-2 mt-0.5">•</span>
                <span>Create practice exams to test your knowledge</span>
              </li>
              <li className="flex items-start">
                <span className="bg-violet-100 text-violet-800 p-1 rounded mr-2 mt-0.5">•</span>
                <span>Summarize your notes for quick review</span>
              </li>
            </ul>
          </div>

          <div className="bg-white p-6 rounded-lg shadow border border-gray-200">
            <h2 className="text-xl font-semibold mb-4 text-violet-700">How to Use</h2>
            <p className="text-gray-600 mb-4">
              Click the chat button in the bottom right corner and simply tell me what you need in your own words. 
              No specific commands or formats required!
            </p>
            <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
              <h3 className="font-medium text-gray-700 mb-2">Example requests:</h3>
              <ul className="space-y-2 text-sm text-gray-600">
                <li><span className="text-violet-600 font-medium">Create a course:</span> "I need a new course for my Physics class"</li>
                <li><span className="text-violet-600 font-medium">List topics:</span> "What topics do I have in my Math course?"</li>
                <li><span className="text-violet-600 font-medium">Create a mind map:</span> "Can you make a mind map for my Algebra lesson?"</li>
                <li><span className="text-violet-600 font-medium">Get practice questions:</span> "I need to practice Thermodynamics, give me some questions"</li>
              </ul>
            </div>
          </div>
        </div>
        
        <div className="mt-10 bg-violet-50 p-6 rounded-lg border border-violet-200">
          <h2 className="text-xl font-semibold mb-4 text-violet-700">Pro Tips</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <h3 className="font-medium text-violet-800 mb-2">Natural Language</h3>
              <p className="text-gray-600">
                I understand natural language! Just talk to me like you would to a person. No need for specific commands.
              </p>
            </div>
            <div>
              <h3 className="font-medium text-violet-800 mb-2">Context Matters</h3>
              <p className="text-gray-600">
                I can understand context from our conversation, so you can refer to things we've already discussed.
              </p>
            </div>
          </div>
        </div>
      </main>
      
      <AssistantChat />
    </div>
  );
} 
import { INTENT_TYPES } from './intentUtils';

export async function analyzeIntentWithAI(userInput) {
  try {
    console.log('Analyzing intent for:', userInput);
    
    // Use our server-side API instead of calling Anthropic directly
    const response = await fetch('/api/ai/intent-analyzer', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ userInput })
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Error from intent analyzer API:', errorText);
      throw new Error(`API request failed with status ${response.status}: ${errorText}`);
    }

    const result = await response.json();
    
    console.log('Intent analysis result:', result);
    
    // Validate the result structure
    if (!result.intent) {
      console.error('Missing intent in API response');
      return { intent: INTENT_TYPES.UNKNOWN, params: {}, confidence: 0.1 };
    }
    
    if (!result.params) {
      result.params = {};
    }
    
    if (result.confidence === undefined) {
      result.confidence = 0.5;
    }
    
    return result;
  } catch (error) {
    console.error('Intent analysis error:', error);
    return { intent: INTENT_TYPES.UNKNOWN, params: {}, confidence: 0.1 };
  }
}

// These functions are moved to the server-side API
// Only keeping this export for backwards compatibility
export const generatePrompt = () => {};

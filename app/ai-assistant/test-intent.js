import { analyzeIntentWithAI } from './lib/aiIntentAnalyzer';
import { INTENT_TYPES } from './lib/intentUtils';

/**
 * Simple utility to test the intent analyzer
 * 
 * Usage:
 * 1. Call with a query string: await testIntentAnalysis("create a course Math 101")
 * 2. Check the console output for results
 */
export async function testIntentAnalysis(userInput) {
  console.log('========== INTENT ANALYZER TEST ==========');
  console.log('Testing input:', userInput);
  
  const result = await analyzeIntentWithAI(userInput);
  
  console.log('Analysis result:');
  console.log('  - Intent:', result.intent);
  console.log('  - Confidence:', result.confidence);
  console.log('  - Parameters:', JSON.stringify(result.params, null, 2));
  
  // Validate the results
  console.log('Validation:');
  if (!result.intent) {
    console.error('❌ No intent detected');
  } else if (result.intent === INTENT_TYPES.UNKNOWN) {
    console.warn('⚠️ Unknown intent detected with confidence:', result.confidence);
  } else {
    console.log('✅ Intent detected:', result.intent);
  }
  
  if (!result.params || Object.keys(result.params).length === 0) {
    console.warn('⚠️ No parameters extracted');
  } else {
    console.log('✅ Parameters extracted:', Object.keys(result.params).join(', '));
  }
  
  console.log('=========================================');
  return result;
}

// Export all intent types for reference
export { INTENT_TYPES }; 
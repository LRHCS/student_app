import { NextResponse } from 'next/server';
import assistantService from '../../../ai-assistant/lib/assistantService';

export async function POST(request) {
  try {
    const { userInput, intentAnalysis } = await request.json();
    
    if (!userInput || typeof userInput !== 'string') {
      return NextResponse.json(
        { 
          message: 'Invalid input. Please provide a valid userInput string.',
          success: false 
        },
        { status: 400 }
      );
    }
    
    // Make sure the assistant service is initialized with proper auth
    const isInitialized = await assistantService.initialize();
    if (!isInitialized) {
      return NextResponse.json(
        { 
          message: 'You need to be logged in to use the AI assistant.',
          success: false 
        },
        { status: 401 }
      );
    }
    
    // If intent analysis was already done by the client, we can use it directly
    // Otherwise, the assistant service will perform its own analysis
    let response;
    try {
      if (intentAnalysis) {
        response = await assistantService.processInputWithIntent(
          userInput, 
          intentAnalysis.intent, 
          intentAnalysis.params, 
          intentAnalysis.confidence
        );
      } else {
        response = await assistantService.processInput(userInput);
      }
    } catch (error) {
      console.error('Error processing input:', error);
      return NextResponse.json(
        { 
          message: `Error processing your request: ${error.message}`,
          success: false 
        },
        { status: 500 }
      );
    }
    
    return NextResponse.json(response);
  } catch (error) {
    console.error('AI Assistant API error:', error);
    return NextResponse.json(
      { 
        message: `Sorry, I encountered an error: ${error.message}`,
        success: false
      },
      { status: 500 }
    );
  }
} 
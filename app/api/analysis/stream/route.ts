// app/api/analysis/stream/route.ts

import { NextRequest } from 'next/server';
import { OpenAIStream, StreamingTextResponse } from 'ai';
import { openai } from '@ai-sdk/openai';

export async function POST(request: NextRequest) {
  const { description, schedule } = await request.json();

  const response = await openai.chat.completions.create({
    model: 'gpt-4-turbo-preview',
    messages: [
      { role: 'system', content: 'Analyze this construction delay...' },
      { role: 'user', content: description }
    ],
    stream: true,
  });

  // Convert to stream
  const stream = OpenAIStream(response, {
    async onCompletion(completion) {
      // Save to database after streaming completes
      await saveAnalysis(completion);
    },
  });

  return new StreamingTextResponse(stream);
}
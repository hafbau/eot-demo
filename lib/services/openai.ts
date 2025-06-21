import OpenAI from 'openai';
import { ExtractedDelayData, ImpactAnalysis, ScheduleSummary } from '@/types/analysis';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY!,
});

export async function extractDelayInformation(
  description: string,
  scheduleSummary: ScheduleSummary
): Promise<ExtractedDelayData> {
  const prompt = `
You are an expert construction claims analyst. Extract structured delay information from this description.

Project Context:
- Project: ${scheduleSummary.projectName}
- Start Date: ${scheduleSummary.startDate.toISOString().split('T')[0]}
- End Date: ${scheduleSummary.endDate.toISOString().split('T')[0]}
- Total Activities: ${scheduleSummary.totalActivities || scheduleSummary.activities.length}
- Critical Activities: ${scheduleSummary.criticalActivities || scheduleSummary.activities.filter(a => a.isCritical).length}

Delay Description:
"${description}"

Extract delay information and return JSON in this format:
{
  "delays": [
    {
      "description": "brief delay description",
      "startDate": "YYYY-MM-DD",
      "endDate": "YYYY-MM-DD",
      "affectedActivities": ["activity names or task codes mentioned"]
    }
  ],
  "confidence": 0.0-1.0,
  "reasoning": "explanation of extraction logic"
}

If dates are vague, make reasonable assumptions based on project timeline.
`;

  const response = await openai.chat.completions.create({
    model: 'gpt-4-turbo-preview',
    messages: [
      { role: 'system', content: 'You are a construction claims expert. Always return valid JSON.' },
      { role: 'user', content: prompt }
    ],
    response_format: { type: 'json_object' },
    temperature: 0.3,
  });

  const result = JSON.parse(response.choices[0].message.content!);
  
  return {
    delays: result.delays.map((delay: any) => ({
      description: delay.description,
      startDate: new Date(delay.startDate),
      endDate: new Date(delay.endDate),
      affectedActivities: delay.affectedActivities
    })),
    confidence: result.confidence,
    reasoning: result.reasoning
  };
}

export async function analyzeDelayImpact(
  extractedData: ExtractedDelayData,
  scheduleSummary: ScheduleSummary
): Promise<ImpactAnalysis> {
  const prompt = `
Analyze the impact of these delays on the project schedule:

Project: ${scheduleSummary.projectName}
Critical Path Activities: ${scheduleSummary.criticalPath.slice(0, 10).join(', ')}
Project Duration: ${scheduleSummary.projectDuration || 'Not specified'} days

Delays:
${extractedData.delays.map(d => 
  `- ${d.description} (${d.startDate.toISOString().split('T')[0]} to ${d.endDate.toISOString().split('T')[0]})`
).join('\n')}

Provide impact analysis and return JSON:
{
  "projectDelay": number (days of EOT justified),
  "criticalPathImpact": "description of critical path impact",
  "costImpact": number (estimated cost impact in USD),
  "recommendations": ["list", "of", "recommendations"]
}

Consider concurrent delays, float consumption, and mitigation opportunities.
`;

  const response = await openai.chat.completions.create({
    model: 'gpt-4-turbo-preview',
    messages: [
      { role: 'system', content: 'You are a forensic schedule analyst.' },
      { role: 'user', content: prompt }
    ],
    response_format: { type: 'json_object' },
    temperature: 0.2,
  });

  return JSON.parse(response.choices[0].message.content!);
}
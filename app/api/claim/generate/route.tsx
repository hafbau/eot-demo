// app/api/claim/generate/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { Document, Page, Text, View, StyleSheet, pdf } from '@react-pdf/renderer';
import { createClient } from '@supabase/supabase-js';
import OpenAI from 'openai';

const generateSchema = z.object({
  analysisId: z.string().uuid(),
  contractType: z.enum(['fidic_red', 'fidic_yellow', 'nec3', 'nec4']).default('fidic_red'),
});

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY!,
});

export async function POST(request: NextRequest) {
  try {
    // 1. Validate input
    const body = await request.json();
    const { analysisId, contractType } = generateSchema.parse(body);

    // 2. Fetch analysis data
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_KEY!
    );

    const { data: analysis, error } = await supabase
      .from('delay_analyses')
      .select(`
        *,
        analysis_sessions (*)
      `)
      .eq('id', analysisId)
      .single();

    if (error) throw error;

    // 3. Generate claim content using GPT-4
    const claimContent = await generateClaimContent(analysis, contractType);

    // 4. Create PDF document
    const ClaimDocument = () => (
      <Document>
        <Page size="A4" style={styles.page}>
          {/* Executive Summary */}
          <View style={styles.section}>
            <Text style={styles.title}>EXTENSION OF TIME CLAIM</Text>
            <Text style={styles.subtitle}>
              Project: {analysis.analysis_sessions.schedule_summary.projectName}
            </Text>
            <View style={styles.summaryBox}>
              <Text style={styles.summaryItem}>EOT Claimed: {analysis.eot_days} days</Text>
              <Text style={styles.summaryItem}>
                Value: ${(analysis.impact_analysis.costImpact || 0).toLocaleString()}
              </Text>
              <Text style={styles.summaryItem}>
                Clause: {analysis.extracted_data.contractClause}
              </Text>
            </View>
          </View>

          {/* Delay Event Details */}
          <View style={styles.section}>
            <Text style={styles.heading}>1. DELAY EVENT DETAILS</Text>
            <Text style={styles.body}>{claimContent.delayDetails}</Text>
          </View>

          {/* Contractual Entitlement */}
          <View style={styles.section}>
            <Text style={styles.heading}>2. CONTRACTUAL ENTITLEMENT</Text>
            <Text style={styles.body}>{claimContent.contractual}</Text>
          </View>

          {/* Time Impact Analysis */}
          <View style={styles.section}>
            <Text style={styles.heading}>3. TIME IMPACT ANALYSIS</Text>
            <Text style={styles.body}>{claimContent.timeImpact}</Text>
          </View>

          {/* Additional sections... */}
        </Page>
      </Document>
    );

    // 5. Generate PDF buffer
    const pdfBuffer = await pdf(ClaimDocument()).toBuffer();

    // 6. Upload to Supabase Storage
    const fileName = `claims/${analysisId}/EOT_Claim_${Date.now()}.pdf`;
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('project-files')
      .upload(fileName, pdfBuffer, {
        contentType: 'application/pdf',
        cacheControl: '3600',
      });

    if (uploadError) throw uploadError;

    // 7. Get public URL
    const { data: urlData } = supabase.storage
      .from('project-files')
      .getPublicUrl(fileName);

    // 8. Update analysis record
    await supabase
      .from('delay_analyses')
      .update({
        claim_pdf_url: urlData.publicUrl,
        claim_generated_at: new Date().toISOString(),
      })
      .eq('id', analysisId);

    // 9. Return response
    return NextResponse.json({
      claimUrl: urlData.publicUrl,
      pages: 8, // Fixed for MVP
      generatedAt: new Date().toISOString(),
    });

  } catch (error) {
    console.error('Claim generation error:', error);
    return NextResponse.json(
      { error: 'Failed to generate claim' },
      { status: 500 }
    );
  }
}

async function generateClaimContent(analysis: any, contractType: string) {
  const prompt = `
  Generate professional EOT claim content for:
  
  Project: ${analysis.analysis_sessions.schedule_summary.projectName}
  Delay: ${analysis.delay_description}
  Impact: ${analysis.eot_days} days
  Contract: ${contractType}
  
  Provide sections for:
  1. Delay event details (factual, specific)
  2. Contractual entitlement (cite specific clauses)
  3. Time impact analysis (technical but clear)
  4. Mitigation measures taken
  5. Quantum calculation
  
  Use formal, professional language appropriate for submission to the Engineer/Employer.
  `;

  const response = await openai.chat.completions.create({
    model: 'gpt-4-turbo-preview',
    messages: [
      { role: 'system', content: 'You are a construction claims expert drafting formal EOT claims.' },
      { role: 'user', content: prompt }
    ],
    temperature: 0.3,
  });

  // Parse response into sections
  return parseClaimSections(response.choices[0].message.content!);
}

const styles = StyleSheet.create({
  page: {
    padding: 40,
    fontSize: 11,
    fontFamily: 'Helvetica',
  },
  section: {
    marginBottom: 20,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 20,
  },
  heading: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  body: {
    lineHeight: 1.6,
    textAlign: 'justify',
  },
  summaryBox: {
    backgroundColor: '#f5f5f5',
    padding: 15,
    borderRadius: 5,
  },
  summaryItem: {
    marginBottom: 5,
    fontSize: 12,
  },
});
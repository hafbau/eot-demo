// app/api/claim/generate/route.tsx

import React from 'react';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { pdf } from '@react-pdf/renderer';
import { createAdminClient } from '@/lib/supabase/server';
import OpenAI from 'openai';
import EOTClaimReport from './eot-claim-report';

const generateSchema = z.object({
  analysisId: z.string().uuid(),
  contractType: z.enum(['fidic_red', 'fidic_yellow', 'nec3', 'nec4']).default('fidic_red'),
  // Accept analysis data directly for client-side storage scenarios
  analysisData: z.object({
    extractedData: z.any(),
    impactAnalysis: z.any(),
    sessionData: z.object({
      sessionId: z.string(),
      description: z.string(),
      scheduleSummary: z.any()
    })
  }).optional(),
});

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY!,
});

export async function POST(request: NextRequest) {
  try {
    // 1. Validate input
    const body = await request.json();
    const { analysisId, contractType, analysisData } = generateSchema.parse(body);

    let analysis;

    if (analysisData) {
      // 2a. Use provided analysis data (client-side storage scenario)
      analysis = {
        id: analysisId,
        extracted_data: analysisData.extractedData,
        impact_analysis: analysisData.impactAnalysis,
        delay_description: analysisData.sessionData.description,
        analysis_sessions: {
          id: analysisData.sessionData.sessionId,
          project_name: analysisData.sessionData.scheduleSummary.projectName,
          schedule_summary: analysisData.sessionData.scheduleSummary
        }
      };
    } else {
      // 2b. Fetch analysis data from database (future implementation)
      const supabase = await createAdminClient();

      const { data: dbAnalysis, error } = await supabase
        .from('delay_analyses')
        .select(`
          *,
          analysis_sessions (*)
        `)
        .eq('id', analysisId)
        .single();

      if (error || !dbAnalysis) {
        return NextResponse.json(
          { 
            error: 'Missing analysis or project data. Please complete the analysis first.',
            details: 'Analysis data not found in database. Please provide analysisData in request body.'
          }, 
          { status: 400 }
        );
      }

      analysis = dbAnalysis;
    }

    console.log('=== DEBUG: Raw analysis object ===');
    console.log('Analysis keys:', Object.keys(analysis || {}));
    console.log('Analysis.analysis_sessions:', analysis.analysis_sessions);
    console.log('Analysis.impact_analysis:', analysis.impact_analysis);
    console.log('Analysis.extracted_data:', analysis.extracted_data);

    // 3. Generate claim content using GPT-4
    console.log('=== DEBUG: Generating claim content ===');
    const claimContent = await generateClaimContent(analysis, contractType);
    console.log('Claim content generated:', claimContent ? 'SUCCESS' : 'FAILED');
    console.log('Claim content keys:', Object.keys(claimContent || {}));

    // 4. Transform analysis data to match EOTClaimReport expectations
    console.log('=== DEBUG: Transforming analysis data ===');
    const transformedAnalysis = {
      id: analysis.id,
      eot_days: analysis.impact_analysis?.projectDelay || 0,
      extracted_data: {
        contractClause: analysis.extracted_data?.contractClause || '8.4',
        delays: analysis.extracted_data?.delays || []
      },
      impact_analysis: {
        costImpact: analysis.impact_analysis?.costImpact || 0,
        criticalPathImpact: analysis.impact_analysis?.criticalPathImpact || '',
        projectDelay: analysis.impact_analysis?.projectDelay || 0
      },
      delay_description: analysis.delay_description || '',
      analysis_sessions: {
        schedule_summary: {
          projectName: analysis.analysis_sessions?.project_name || analysis.analysis_sessions?.schedule_summary?.projectName || 'Unknown Project'
        }
      },
      // Add all the missing properties that EOTClaimReport expects
      claimReference: `EOT-${Date.now()}`,
      contractType: contractType.toUpperCase(),
      delayType: 'Excusable, Compensable',
      noticeDate: 'Within 28 days',
      originalCompletionDate: analysis.analysis_sessions?.schedule_summary?.endDate instanceof Date 
        ? analysis.analysis_sessions.schedule_summary.endDate.toLocaleDateString()
        : 'TBD',
      revisedCompletionDate: (() => {
        const original = analysis.analysis_sessions?.schedule_summary?.endDate;
        const delayDays = analysis.impact_analysis?.projectDelay || 0;
        if (original && delayDays > 0) {
          const originalDate = original instanceof Date ? original : new Date(original);
          const newDate = new Date(originalDate.getTime() + delayDays * 24 * 60 * 60 * 1000);
          return newDate.toLocaleDateString();
        }
        return 'TBD';
      })(),
      // Additional properties expected by EOTClaimReport
      delayEvents: analysis.extracted_data?.delays?.map((delay: any) => ({
        description: delay.description || 'Delay event',
        startDate: delay.startDate ? new Date(delay.startDate).toLocaleDateString() : 'TBD',
        endDate: delay.endDate ? new Date(delay.endDate).toLocaleDateString() : 'TBD',
        impact: delay.impactDays || 0
      })) || [{
        description: analysis.delay_description || 'Delay event',
        startDate: 'TBD',
        endDate: 'TBD',
        impact: analysis.impact_analysis?.projectDelay || 0
      }],
      riskEvent: 'Employer Risk Event',
      floatConsumed: analysis.impact_analysis?.projectDelay || 0,
      criticalActivities: [],
      preliminariesCost: 0,
      supervisionCost: 0,
      equipmentCost: 0,
      overheadsCost: 0,
      productivityLoss: 0,
      additionalHours: 0,
      accelerationCost: 0,
      forecastCompletionDate: (() => {
        const original = analysis.analysis_sessions?.schedule_summary?.endDate;
        const delayDays = analysis.impact_analysis?.projectDelay || 0;
        if (original && delayDays > 0) {
          const originalDate = original instanceof Date ? original : new Date(original);
          const newDate = new Date(originalDate.getTime() + delayDays * 24 * 60 * 60 * 1000);
          return newDate.toLocaleDateString();
        }
        return 'TBD';
      })()
    };

    console.log('=== DEBUG: Transformed analysis ===');
    console.log('TransformedAnalysis keys:', Object.keys(transformedAnalysis || {}));
    console.log('TransformedAnalysis.eot_days:', transformedAnalysis.eot_days);
    console.log('TransformedAnalysis.analysis_sessions:', transformedAnalysis.analysis_sessions);

    // 5. Validate inputs before PDF generation
    if (!transformedAnalysis) {
      throw new Error('transformedAnalysis is undefined');
    }
    if (!claimContent) {
      throw new Error('claimContent is undefined');
    }
    if (!transformedAnalysis.analysis_sessions) {
      throw new Error('transformedAnalysis.analysis_sessions is undefined');
    }
    if (!transformedAnalysis.analysis_sessions.schedule_summary) {
      throw new Error('transformedAnalysis.analysis_sessions.schedule_summary is undefined');
    }

    console.log('=== DEBUG: About to generate PDF ===');
    console.log('EOTClaimReport import check:', typeof EOTClaimReport);
    
    // Generate PDF buffer with polished EOTClaimReport
    let pdfBuffer: Buffer;
    try {
      console.log('Generating professional EOT claim with EOTClaimReport...');
      
      // Use the polished EOTClaimReport component
      const pdfElement = <EOTClaimReport analysis={transformedAnalysis} claimContent={claimContent} />;
      console.log('EOTClaimReport element created successfully');
      
      console.log('Converting to buffer...');
      
      // Use the correct method to get buffer from react-pdf
      const pdfInstance = pdf(pdfElement);
      const pdfArrayBuffer = await pdfInstance.toBlob();
      
      // Convert Blob to Buffer
      const arrayBuffer = await pdfArrayBuffer.arrayBuffer();
      pdfBuffer = Buffer.from(arrayBuffer);
      
      console.log('Professional PDF buffer created successfully, size:', pdfBuffer.length);
      
      if (pdfBuffer.length === 0) {
        throw new Error('PDF buffer is empty');
      }
      
    } catch (pdfError: any) {
      console.error('EOTClaimReport PDF generation failed:', pdfError);
      console.error('PDF error stack:', pdfError.stack);
      
      // Fallback to jsPDF if react-pdf fails
      console.log('react-pdf failed, falling back to jsPDF...');
      try {
        const jsPDF = require('jspdf').jsPDF;
        const doc = new jsPDF();
        
        // Add content to jsPDF
        doc.setFontSize(16);
        doc.text('EXTENSION OF TIME CLAIM', 20, 30);
        
        doc.setFontSize(12);
        doc.text(`Project: ${transformedAnalysis.analysis_sessions.schedule_summary.projectName}`, 20, 50);
        doc.text(`Extension Requested: ${transformedAnalysis.eot_days} days`, 20, 65);
        doc.text(`Cost Impact: $${(transformedAnalysis.impact_analysis.costImpact || 0).toLocaleString()}`, 20, 80);
        doc.text(`Generated: ${new Date().toLocaleDateString()}`, 20, 95);
        
        doc.setFontSize(14);
        doc.text('DELAY DESCRIPTION:', 20, 120);
        doc.setFontSize(10);
        const delayText = transformedAnalysis.delay_description || 'Delay details as described in the analysis.';
        const splitText = doc.splitTextToSize(delayText, 170);
        doc.text(splitText, 20, 135);
        
        // Add more content for a professional look
        doc.addPage();
        doc.setFontSize(14);
        doc.text('IMPACT ANALYSIS', 20, 30);
        doc.setFontSize(10);
        doc.text(`Critical Path Impact: ${transformedAnalysis.impact_analysis.criticalPathImpact || 'Analyzing impact...'}`, 20, 50);
        
        // Get the PDF as buffer
        const pdfArrayBuffer = doc.output('arraybuffer');
        pdfBuffer = Buffer.from(pdfArrayBuffer);
        console.log('jsPDF fallback successful, size:', pdfBuffer.length);
        
      } catch (jsPdfError: any) {
        console.error('jsPDF also failed:', jsPdfError);
        throw new Error('Both PDF generation methods failed');
      }
    }
    
    // Validate PDF buffer
    if (!pdfBuffer || pdfBuffer.length === 0) {
      throw new Error('PDF buffer is invalid or empty');
    }

    // 6. Create Supabase client and upload to storage
    console.log('=== DEBUG: Uploading to Supabase ===');
    console.log('PDF buffer size for upload:', pdfBuffer.length);
    console.log('Supabase URL:', process.env.NEXT_PUBLIC_SUPABASE_URL);
    console.log('Service key available:', !!process.env.SUPABASE_SERVICE_KEY);
    
    const supabase = await createAdminClient();
    const fileName = `claims/${analysisId}/EOT_Claim_${Date.now()}.pdf`;
    console.log('Upload filename:', fileName);
    
    try {
      // Try uploading directly with the buffer first (simplest approach)
      console.log('Attempting direct buffer upload...');
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('project-files')
        .upload(fileName, pdfBuffer, {
          contentType: 'application/pdf',
          cacheControl: '3600'
        });

      if (uploadError) {
        console.error('Direct upload failed:', uploadError);
        throw uploadError;
      }
      
      console.log('Supabase upload successful:', uploadData);
      
      // Get public URL
      const { data: urlData } = supabase.storage
        .from('project-files')
        .getPublicUrl(fileName);

      console.log('Public URL generated:', urlData.publicUrl);

      // Update analysis record (optional, since we're using client-side data)
      try {
        await supabase
          .from('delay_analyses')
          .update({
            claim_pdf_url: urlData.publicUrl,
            claim_generated_at: new Date().toISOString(),
          })
          .eq('id', analysisId);
        console.log('Analysis record updated successfully');
      } catch (updateError) {
        console.warn('Failed to update analysis record (expected for client-side data):', updateError);
      }

      return NextResponse.json({
        claimUrl: urlData.publicUrl,
        pages: 6,
        generatedAt: new Date().toISOString(),
      });
      
    } catch (uploadError: any) {
      console.error('Supabase upload failed:', uploadError);
      console.error('Error details:', {
        message: uploadError.message,
        error: uploadError.error,
        statusCode: uploadError.statusCode
      });
      
      // Try alternative method with File object
      try {
        console.log('Trying File object upload method...');
        const pdfFile = new File([pdfBuffer], fileName, { 
          type: 'application/pdf',
          lastModified: Date.now()
        });
        
        const { data: uploadData, error: uploadError2 } = await supabase.storage
          .from('project-files')
          .upload(`${fileName}_retry`, pdfFile, {
            contentType: 'application/pdf',
            cacheControl: '3600'
          });

        if (uploadError2) {
          throw uploadError2;
        }
        
        console.log('File object upload successful');
        const { data: urlData } = supabase.storage
          .from('project-files')
          .getPublicUrl(`${fileName}_retry`);

        return NextResponse.json({
          claimUrl: urlData.publicUrl,
          pages: 6,
          generatedAt: new Date().toISOString(),
        });
        
      } catch (altUploadError: any) {
        console.error('All upload methods failed, using data URL fallback:', altUploadError);
        
        // Final fallback to data URL
        const base64Pdf = pdfBuffer.toString('base64');
        const dataUrl = `data:application/pdf;base64,${base64Pdf}`;
        
        return NextResponse.json({
          claimUrl: dataUrl,
          pages: 6,
          generatedAt: new Date().toISOString(),
          note: 'PDF generated successfully but served as data URL due to storage issue'
        });
      }
    }


  } catch (error) {
    console.error('Claim generation error:', error);
    return NextResponse.json(
      { error: 'Failed to generate claim' },
      { status: 500 }
    );
  }
}

async function generateClaimContent(analysis: any, contractType: string) {
  // Extract project details safely
  const projectName = analysis.analysis_sessions?.project_name || 
                     analysis.analysis_sessions?.schedule_summary?.projectName || 
                     'Unknown Project';
  const delayDescription = analysis.delay_description || 'Delay event details';
  const impactDays = analysis.impact_analysis?.projectDelay || 0;

  const prompt = `
  Generate professional EOT claim content for:
  
  Project: ${projectName}
  Delay: ${delayDescription}
  Impact: ${impactDays} days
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

function parseClaimSections(content: string) {
  // Split content into logical sections
  const sections = content.split(/\n\s*\d+\.\s+/);
  
  return {
    delayDetails: sections[1] || content.substring(0, 500),
    contractual: sections[2] || "Standard FIDIC contractual provisions apply.",
    timeImpact: sections[3] || "Critical path analysis demonstrates entitlement to extension.",
    mitigation: sections[4] || "All reasonable mitigation measures were implemented.",
    quantum: sections[5] || "Quantum calculations based on verified project costs.",
    background: "The project was progressing as planned until the delay event occurred.",
    contractClauseDetail: "Extension of Time provisions under the Contract",
    rootCause: "Detailed analysis indicates the delay was caused by factors outside the Contractor's control."
  };
}


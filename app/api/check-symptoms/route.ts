import { NextRequest, NextResponse } from 'next/server'
import { GoogleGenerativeAI } from '@google/generative-ai'

// Rate limiting - simple in-memory store (use Redis in production)
const requestCounts = new Map<string, { count: number; resetTime: number }>()
const RATE_LIMIT = 10 // requests per hour
const RATE_LIMIT_WINDOW = 60 * 60 * 1000 // 1 hour in milliseconds

// Input validation
function validateSymptoms(symptoms: string): { isValid: boolean; error?: string } {
  if (!symptoms || typeof symptoms !== 'string') {
    return { isValid: false, error: 'Valid symptoms description is required' }
  }
  
  if (symptoms.trim().length < 10) {
    return { isValid: false, error: 'Please provide more detailed symptoms (at least 10 characters)' }
  }
  
  if (symptoms.length > 2000) {
    return { isValid: false, error: 'Symptoms description is too long (max 2000 characters)' }
  }
  
  return { isValid: true }
}

// Rate limiting check
function checkRateLimit(clientIP: string): { allowed: boolean; resetTime?: number } {
  const now = Date.now()
  const clientData = requestCounts.get(clientIP)
  
  if (!clientData) {
    requestCounts.set(clientIP, { count: 1, resetTime: now + RATE_LIMIT_WINDOW })
    return { allowed: true }
  }
  
  if (now > clientData.resetTime) {
    requestCounts.set(clientIP, { count: 1, resetTime: now + RATE_LIMIT_WINDOW })
    return { allowed: true }
  }
  
  if (clientData.count >= RATE_LIMIT) {
    return { allowed: false, resetTime: clientData.resetTime }
  }
  
  clientData.count++
  return { allowed: true }
}

// Clean JSON response from Gemini
function cleanJsonResponse(text: string): string {
  // Remove markdown code blocks if present
  let cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '')
  
  // Find JSON object boundaries
  const start = cleaned.indexOf('{')
  const end = cleaned.lastIndexOf('}')
  
  if (start !== -1 && end !== -1 && end > start) {
    cleaned = cleaned.substring(start, end + 1)
  }
  
  return cleaned.trim()
}

// Validate analysis structure
function validateAnalysis(analysis: any): boolean {
  return (
    analysis &&
    typeof analysis === 'object' &&
    Array.isArray(analysis.possibleConditions) &&
    Array.isArray(analysis.nextSteps) &&
    typeof analysis.urgencyLevel === 'string' &&
    ['low', 'medium', 'high'].includes(analysis.urgencyLevel) &&
    typeof analysis.seekMedicalHelp === 'string'
  )
}

export async function POST(request: NextRequest) {
  try {
    // Check API key
    if (!process.env.GEMINI_API_KEY) {
      console.error('GEMINI_API_KEY is not configured')
      return NextResponse.json(
        { error: 'Service temporarily unavailable' },
        { status: 503 }
      )
    }

    // Get client IP for rate limiting
    const clientIP = request.ip || 
                    request.headers.get('x-forwarded-for')?.split(',')[0] || 
                    request.headers.get('x-real-ip') || 
                    'unknown'

    // Check rate limit
    const rateLimitCheck = checkRateLimit(clientIP)
    if (!rateLimitCheck.allowed) {
      const resetTime = new Date(rateLimitCheck.resetTime!).toISOString()
      return NextResponse.json(
        { 
          error: 'Rate limit exceeded. Please try again later.',
          resetTime 
        },
        { 
          status: 429,
          headers: {
            'Retry-After': Math.ceil((rateLimitCheck.resetTime! - Date.now()) / 1000).toString()
          }
        }
      )
    }

    // Parse and validate request
    let body
    try {
      body = await request.json()
    } catch {
      return NextResponse.json(
        { error: 'Invalid JSON in request body' },
        { status: 400 }
      )
    }

    const { symptoms } = body
    
    // Validate symptoms input
    const validation = validateSymptoms(symptoms)
    if (!validation.isValid) {
      return NextResponse.json(
        { error: validation.error },
        { status: 400 }
      )
    }

    // Initialize Gemini AI
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY)
    const model = genAI.getGenerativeModel({ 
      model: "gemini-2.0-flash-exp",
      generationConfig: {
        temperature: 0.3, // Lower temperature for more consistent medical responses
        topK: 40,
        topP: 0.8,
        maxOutputTokens: 1024,
      },
    })

    // Enhanced prompt with better medical guidance
    const prompt = `You are a medical information assistant. Analyze the following symptoms and provide structured information. You must respond ONLY with valid JSON in the exact format specified.

SYMPTOMS: "${symptoms.trim()}"

CRITICAL INSTRUCTIONS:
1. You are providing general health information, NOT medical diagnosis
2. Always err on the side of caution and recommend medical consultation
3. Consider emergency symptoms that require immediate attention
4. Provide educational information while emphasizing professional medical care

RESPONSE FORMAT (JSON only, no other text):
{
  "possibleConditions": [
    "Brief description of condition 1 (with likelihood: possible/likely/less likely)",
    "Brief description of condition 2 (with likelihood)",
    "Brief description of condition 3 (with likelihood)"
  ],
  "nextSteps": [
    "Immediate self-care recommendation",
    "Monitoring advice",
    "When to contact healthcare provider",
    "Additional supportive measures"
  ],
  "urgencyLevel": "low|medium|high",
  "seekMedicalHelp": "Specific guidance on when and how urgently to seek medical care, including red flag symptoms to watch for. Always mention this is not medical advice."
}

URGENCY LEVELS:
- "low": Minor symptoms, can monitor at home, routine appointment if persists
- "medium": Concerning symptoms, should see doctor within days, watch for worsening
- "high": Serious symptoms, seek immediate medical attention or emergency care

EMERGENCY SYMPTOMS (always mark as "high" urgency):
- Chest pain, difficulty breathing, severe allergic reactions
- Signs of stroke, severe head injury, loss of consciousness
- Severe abdominal pain, persistent vomiting, signs of dehydration
- High fever with severe symptoms, signs of serious infection
- Any symptom suggesting immediate danger

Remember: Respond with ONLY the JSON object, no additional text.`

    // Call Gemini API with timeout and retry logic
    let result
    let attempts = 0
    const maxAttempts = 3

    while (attempts < maxAttempts) {
      try {
        // Set timeout for API call
        const timeoutPromise = new Promise((_, reject) => 
          setTimeout(() => reject(new Error('API timeout')), 30000)
        )
        
        const apiPromise = model.generateContent(prompt)
        result = await Promise.race([apiPromise, timeoutPromise])
        break
      } catch (error) {
        attempts++
        console.error(`Gemini API attempt ${attempts} failed:`, error)
        
        if (attempts === maxAttempts) {
          throw error
        }
        
        // Wait before retry (exponential backoff)
        await new Promise(resolve => setTimeout(resolve, 1000 * attempts))
      }
    }

    if (!result) {
      throw new Error('Failed to get response from AI service')
    }

    const response = await (result as any).response
    const text = response.text()

    if (!text || text.trim().length === 0) {
      throw new Error('Empty response from AI service')
    }

    // Clean and parse JSON response
    const cleanedText = cleanJsonResponse(text)
    let analysis

    try {
      analysis = JSON.parse(cleanedText)
    } catch (parseError) {
      console.error('JSON parsing failed:', parseError)
      console.error('Raw response:', text)
      
      // Fallback response
      analysis = {
        possibleConditions: [
          "Unable to analyze symptoms properly - please consult a healthcare provider",
          "Multiple conditions could cause these symptoms",
          "Professional medical evaluation needed for accurate assessment"
        ],
        nextSteps: [
          "Contact your primary care physician",
          "Monitor your symptoms closely",
          "Seek immediate medical attention if symptoms worsen",
          "Keep a symptom diary with timing and severity"
        ],
        urgencyLevel: "medium",
        seekMedicalHelp: "Due to technical difficulties in analyzing your symptoms, we recommend consulting with a healthcare professional for proper evaluation. If you experience severe pain, difficulty breathing, chest pain, or other emergency symptoms, seek immediate medical attention. This tool is not a substitute for professional medical advice."
      }
    }

    // Validate the analysis structure
    if (!validateAnalysis(analysis)) {
      console.error('Invalid analysis structure:', analysis)
      
      // Fallback to safe response
      analysis = {
        possibleConditions: [
          "Symptoms require professional medical evaluation",
          "Multiple conditions could be responsible",
          "Healthcare provider consultation recommended"
        ],
        nextSteps: [
          "Schedule appointment with healthcare provider",
          "Monitor symptoms and note any changes",
          "Seek immediate care if symptoms worsen significantly",
          "Maintain good general health practices"
        ],
        urgencyLevel: "medium",
        seekMedicalHelp: "Based on the symptoms described, it's recommended to consult with a healthcare professional for proper evaluation and diagnosis. If you experience worsening symptoms, severe pain, difficulty breathing, or other concerning changes, seek immediate medical attention. This analysis is for informational purposes only and is not medical advice."
      }
    }

    // Ensure arrays have reasonable lengths
    analysis.possibleConditions = analysis.possibleConditions.slice(0, 5)
    analysis.nextSteps = analysis.nextSteps.slice(0, 6)

    // Log successful analysis (remove in production or use proper logging)
    console.log(`Symptom analysis completed for IP: ${clientIP}`)

    return NextResponse.json(
      { 
        analysis,
        timestamp: new Date().toISOString()
      },
      { 
        status: 200,
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate',
          'Content-Type': 'application/json'
        }
      }
    )

  } catch (error) {
    console.error('Symptom check API error:', error)

    // Check if it's a Gemini API specific error
    if (error instanceof Error) {
      if (error.message.includes('API key')) {
        return NextResponse.json(
          { error: 'Service configuration error' },
          { status: 503 }
        )
      }
      
      if (error.message.includes('quota') || error.message.includes('limit')) {
        return NextResponse.json(
          { error: 'Service temporarily unavailable due to high demand' },
          { status: 503 }
        )
      }
    }

    // Generic error response
    return NextResponse.json(
      { 
        error: 'Unable to analyze symptoms at this time. Please try again later or consult a healthcare provider.',
        code: 'ANALYSIS_FAILED'
      },
      { status: 500 }
    )
  }
}

// Health check endpoint
export async function GET() {
  return NextResponse.json(
    { 
      status: 'healthy',
      service: 'AI Healthcare Symptom Checker API',
      timestamp: new Date().toISOString()
    },
    { status: 200 }
  )
}
"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { AlertTriangle, Loader2, Heart } from "lucide-react"

interface SymptomAnalysis {
  possibleConditions: string[]
  nextSteps: string[]
  urgencyLevel: 'low' | 'medium' | 'high'
  seekMedicalHelp: string
}

export default function SymptomChecker() {
  const [symptoms, setSymptoms] = useState("")
  const [analysis, setAnalysis] = useState<SymptomAnalysis | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const analyzeSymptoms = async () => {
    if (!symptoms.trim()) {
      setError("Please describe your symptoms")
      return
    }

    setLoading(true)
    setError("")
    setAnalysis(null)

    try {
      const response = await fetch("/api/check-symptoms", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ symptoms }),
      })

      if (!response.ok) {
        throw new Error("Failed to analyze symptoms")
      }

      const data = await response.json()
      setAnalysis(data.analysis)
    } catch (err) {
      setError("Failed to analyze symptoms. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Symptom Input Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Heart className="h-6 w-6 text-blue-600" />
            Describe Your Symptoms
          </CardTitle>
          <CardDescription>
            Tell us about what you're experiencing in as much detail as possible
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Textarea
            placeholder="Example: I've been having a headache for 2 days, feeling nauseous, and have a mild fever..."
            value={symptoms}
            onChange={(e) => setSymptoms(e.target.value)}
            className="min-h-[120px]"
          />
          {error && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <Button 
            onClick={analyzeSymptoms} 
            disabled={loading || !symptoms.trim()}
            className="w-full"
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Analyzing Symptoms...
              </>
            ) : (
              "Analyze Symptoms"
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Results Section */}
      {analysis && (
        <Card>
          <CardHeader>
            <CardTitle>Analysis Results</CardTitle>
            <CardDescription>
              Based on your symptoms, here's what our AI suggests
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Possible Conditions */}
            <div>
              <h3 className="font-semibold text-lg mb-3">Possible Conditions</h3>
              <ul className="space-y-2">
                {analysis.possibleConditions.map((condition, index) => (
                  <li key={index} className="flex items-start gap-2">
                    <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0" />
                    <span className="text-sm">{condition}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Next Steps */}
            <div>
              <h3 className="font-semibold text-lg mb-3">Recommended Next Steps</h3>
              <ul className="space-y-2">
                {analysis.nextSteps.map((step, index) => (
                  <li key={index} className="flex items-start gap-2">
                    <div className="w-2 h-2 bg-green-500 rounded-full mt-2 flex-shrink-0" />
                    <span className="text-sm">{step}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Medical Help Urgency */}
            <div>
              <h3 className="font-semibold text-lg mb-3">When to Seek Medical Help</h3>
              <div className={`p-4 rounded-lg ${
                analysis.urgencyLevel === 'high' 
                  ? 'bg-red-50 border border-red-200' 
                  : analysis.urgencyLevel === 'medium'
                  ? 'bg-yellow-50 border border-yellow-200'
                  : 'bg-green-50 border border-green-200'
              }`}>
                <p className="text-sm">{analysis.seekMedicalHelp}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Disclaimer */}
      <Alert variant="destructive">
        <AlertTriangle className="h-4 w-4" />
        <AlertDescription>
          ⚠️ This tool is for informational purposes only. It is not a substitute for professional medical advice, diagnosis, or treatment. Always consult with a qualified healthcare provider for medical concerns.
        </AlertDescription>
      </Alert>
    </div>
  )
}
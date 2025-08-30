"use client"

import { Stethoscope, Shield, Clock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import SymptomChecker from "@/components/symptom-checker"

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-white">
      <div className="container mx-auto px-4 py-8">
        {/* Hero Section */}
        <div className="text-center mb-12">
          <div className="flex justify-center mb-6">
            <div className="p-4 bg-blue-100 rounded-full">
              <Stethoscope className="h-12 w-12 text-blue-600" />
            </div>
          </div>
          <h1 className="text-4xl md:text-6xl font-bold text-gray-900 mb-4">
            AI Healthcare Symptom Checker
          </h1>
          <p className="text-lg md:text-xl text-gray-600 max-w-3xl mx-auto mb-8">
            Describe your symptoms in natural language, and our AI suggests possible conditions, 
            next steps, and when to seek medical help. 
            <span className="block mt-2 text-sm text-gray-500">
              (Disclaimer: Not medical advice)
            </span>
          </p>
          <Button 
            onClick={() => document.getElementById('symptom-checker')?.scrollIntoView({ behavior: 'smooth' })}
            size="lg"
            className="bg-blue-600 hover:bg-blue-700"
          >
            Check Symptoms
          </Button>
        </div>

        {/* Features Section */}
        <div className="grid md:grid-cols-3 gap-6 mb-12">
          <Card>
            <CardHeader className="text-center">
              <div className="mx-auto p-3 bg-green-100 rounded-full w-fit mb-4">
                <Shield className="h-6 w-6 text-green-600" />
              </div>
              <CardTitle className="text-lg">AI-Powered Analysis</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription className="text-center">
                Advanced AI technology analyzes your symptoms using medical knowledge
              </CardDescription>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="text-center">
              <div className="mx-auto p-3 bg-purple-100 rounded-full w-fit mb-4">
                <Clock className="h-6 w-6 text-purple-600" />
              </div>
              <CardTitle className="text-lg">Instant Results</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription className="text-center">
                Get immediate insights about your symptoms and recommended next steps
              </CardDescription>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="text-center">
              <div className="mx-auto p-3 bg-red-100 rounded-full w-fit mb-4">
                <Stethoscope className="h-6 w-6 text-red-600" />
              </div>
              <CardTitle className="text-lg">Medical Guidance</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription className="text-center">
                Understand when to seek urgent care vs. when symptoms can wait
              </CardDescription>
            </CardContent>
          </Card>
        </div>

        {/* Symptom Checker Section */}
        <div id="symptom-checker" className="max-w-4xl mx-auto">
          <SymptomChecker />
        </div>

        {/* Footer */}
        <div className="text-center mt-16 pt-8 border-t border-gray-200">
          <p className="text-gray-500 text-sm">
            Built with Next.js, TypeScript, and Google Gemini AI
          </p>
        </div>
      </div>
    </div>
  )
}

export type ImageSize = '1K' | '2K' | '4K';

export interface Competitor {
  name: string;
  url: string;
}

export interface CompetitorAnalysis {
  uvp: string;
  targetAudience: string;
  tone: string; // Added Tone of Voice field
  mainTactics: string[];
  suggestedCounterAngle: string;
  sources?: { uri: string; title: string }[];
}

export interface SavedCompetitorSearch {
  id: string;
  timestamp: number;
  description: string;
  competitors: Competitor[];
}

export interface SavedCompetitorAnalysis {
  id: string;
  timestamp: number;
  url: string;
  analysis: CompetitorAnalysis;
}

export interface SavedAnalysisSummary {
  id: string;
  timestamp: number;
  analysisId: string; // Reference to the analysis it summarizes
  summaryText: string;
  sourceUrl?: string; // Original URL of the analyzed competitor
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

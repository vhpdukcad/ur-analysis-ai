
import { GoogleGenAI, Type, GenerateContentResponse } from "@google/genai";
import { ImageSize, CompetitorAnalysis, Competitor } from "../types";

// Always create a fresh instance right before making an API call to ensure current key is used
const getAIClient = () => new GoogleGenAI({ apiKey: process.env.API_KEY });

export async function discoverCompetitors(businessDescription: string): Promise<Competitor[]> {
  const ai = getAIClient();
  const response = await ai.models.generateContent({
    model: "gemini-3-pro-preview",
    contents: `Based on this business description: "${businessDescription}", search the web for articles like 'top alternatives' or 'market leaders'. Identify the top 5-10 direct competitors and provide their company name and primary website URL.`,
    config: {
      tools: [{ googleSearch: {} }],
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          competitors: {
            type: Type.ARRAY,
            description: "A list of the discovered competitors.",
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING, description: "The competitor's company name." },
                url: { type: Type.STRING, description: "The main website URL for the competitor." }
              },
              required: ["name", "url"]
            }
          }
        },
        required: ["competitors"]
      }
    }
  });
  const parsed = JSON.parse(response.text || '{}');
  return parsed.competitors || [];
}


export async function analyzeCompetitor(url: string): Promise<CompetitorAnalysis> {
  const ai = getAIClient();
  const response = await ai.models.generateContent({
    model: "gemini-3-pro-preview",
    contents: `Analyze the competitor's landing page at this URL: ${url}. 
    Extract their marketing strategy for a competitive analysis report, including their tone of voice.`,
    config: {
      tools: [{ googleSearch: {} }],
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          uvp: { type: Type.STRING, description: "The competitor's Unique Value Proposition." },
          targetAudience: { type: Type.STRING, description: "Who are they clearly targeting?" },
          tone: { type: Type.STRING, description: "Describe their brand voice (e.g., professional, aggressive, friendly, playful, formal)." },
          mainTactics: { 
            type: Type.ARRAY, 
            items: { type: Type.STRING },
            description: "A list of 3-4 marketing tactics they are using on the page."
          },
          suggestedCounterAngle: { 
            type: Type.STRING, 
            description: "How should our email campaign respond to or beat this specific positioning?" 
          }
        },
        required: ["uvp", "targetAudience", "tone", "mainTactics", "suggestedCounterAngle"]
      }
    }
  });

  const data = JSON.parse(response.text || '{}');
  
  const sources = response.candidates?.[0]?.groundingMetadata?.groundingChunks
    ?.filter(chunk => chunk.web)
    .map(chunk => ({
      uri: chunk.web?.uri || '',
      title: chunk.web?.title || 'Search Result'
    })) || [];

  return { ...data, sources };
}

export async function generateAnalysisSummary(analysis: CompetitorAnalysis): Promise<string> {
  const ai = getAIClient();
  const prompt = `Based on the following competitor analysis, provide a comprehensive strategic summary (3-4 paragraphs), tailored for a designer, marketer, and founder, explaining:

Competitor Analysis Details:
- Unique Value Proposition (UVP): ${analysis.uvp}
- Target Audience: ${analysis.targetAudience}
- Tone of Voice: ${analysis.tone}
- Main Marketing Tactics: ${analysis.mainTactics.join(', ')}
- Suggested Counter Angle for our campaign: ${analysis.suggestedCounterAngle}

---

**For the Founder (Strategic Overview):**
1.  **Core Business & Positioning:** What is the competitor's primary focus, core offering, and overall market positioning? What unique gap are they trying to fill?
2.  **Strategic Strengths & Threats:** What are their main strategic strengths based on their UVP and overall approach? What potential threats do they pose to our market share and how do they leverage their core offering for competitive advantage?

**For the Marketer (Campaign & Messaging Insights):**
3.  **Target Audience & Messaging Tone:** Deep dive into their target audience and explain how their 'Tone of Voice' (${analysis.tone}) is effectively used to appeal to this audience. What specific emotional triggers or rational arguments do they employ in their messaging?
4.  **Key Marketing Tactics & Adaptations:** Detail their main marketing tactics (${analysis.mainTactics.join(', ')}). How can we adapt these tactics, or what new strategies should we consider to effectively counter their positioning based on the suggested counter-angle (${analysis.suggestedCounterAngle})? Provide actionable recommendations for our own campaigns.

**For the Designer (Branding & Visual Language):**
5.  **Brand Identity & Visual Implications:** How does their 'Tone of Voice' (${analysis.tone}) translate into their overall brand identity and visual language? What are the implications for our visual design, website aesthetic, ad creatives, and overall user experience to either differentiate or strategically align with market expectations?`;

  const response = await ai.models.generateContent({
    model: "gemini-3-pro-preview",
    contents: prompt,
    config: {
      thinkingConfig: { thinkingBudget: 4000 }
    },
  });

  return response.text || "Failed to generate summary.";
}

export async function sendChatMessage(history: { role: string; parts: { text: string }[] }[], message: string) {
  const ai = getAIClient();
  const chat = ai.chats.create({
    model: 'gemini-3-pro-preview',
    config: {
      systemInstruction: 'You are a Senior Strategic Marketing Consultant. Help the user optimize their email campaigns, refine their messaging, and answer questions about marketing psychology and conversion rate optimization (CRO).',
    },
    history: history // Properly initialize chat session with previous messages
  });
  
  const response = await chat.sendMessage({ message });
  return response.text;
}

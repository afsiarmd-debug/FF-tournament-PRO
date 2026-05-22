import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export interface MatchResultExtra {
  ign: string;
  kills: number;
  position: number;
}

export const analyzeMatchScreenshot = async (base64Image: string): Promise<MatchResultExtra[]> => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [
        {
          parts: [
            {
              text: "Extract player result information from this Free Fire match screenshot. For each player visible, provide their In-Game Name (IGN), number of kills, and their finishing position (rank). Return the data as a clean JSON array of objects with keys 'ign', 'kills', and 'position'. Only include players where data is clearly visible. If position is not clear for a player, estimate it based on the scoreboard order.",
            },
            {
              inlineData: {
                data: base64Image,
                mimeType: "image/png",
              },
            },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              ign: { type: Type.STRING },
              kills: { type: Type.INTEGER },
              position: { type: Type.INTEGER },
            },
            required: ["ign", "kills", "position"],
          },
        },
      },
    });

    if (!response.text) {
      throw new Error("AI failed to extract data from the image.");
    }

    return JSON.parse(response.text) as MatchResultExtra[];
  } catch (error) {
    console.error("Gemini Analysis Error:", error);
    throw error;
  }
};

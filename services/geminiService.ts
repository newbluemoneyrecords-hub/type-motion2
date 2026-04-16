/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/


import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { cleanBase64 } from "../utils";

// Helper to ensure we always get a fresh instance with the latest key
const getAI = () => new GoogleGenAI({ apiKey: process.env.API_KEY });

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Helper to create a blank black image for the video start frame
const createBlankImage = (width: number, height: number): string => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, width, height);
  }
  const dataUrl = canvas.toDataURL('image/png');
  return cleanBase64(dataUrl);
};

export const generateStyleSuggestion = async (text: string): Promise<string> => {
  const ai = getAI();
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Generate a single, creative, short (10-15 words) visual art direction description for a cinematic text animation of the word/phrase: "${text}". 
      Focus on material, lighting, and environment. 
      Examples: "Formed by fluffy white clouds in a deep blue sky", "Glowing neon signs reflected in a rainy street", "Carved from ancient stone in a mossy forest".
      Output ONLY the description.`
    });
    return response.text?.trim() || "";
  } catch (e) {
    console.error("Failed to generate style suggestion", e);
    return "";
  }
};

export const generateContentWithSearch = async (prompt: string): Promise<string> => {
  const ai = getAI();
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }]
      }
    });
    return response.text?.trim() || "";
  } catch (e) {
    console.error("Failed to generate content with search", e);
    return "";
  }
};

export const generateContentComplex = async (prompt: string): Promise<string> => {
  const ai = getAI();
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.1-pro-preview',
      contents: prompt,
    });
    return response.text?.trim() || "";
  } catch (e) {
    console.error("Failed to generate complex content", e);
    return "";
  }
};

export const generateContentFast = async (prompt: string): Promise<string> => {
  const ai = getAI();
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.1-flash-lite-preview',
      contents: prompt,
    });
    return response.text?.trim() || "";
  } catch (e) {
    console.error("Failed to generate fast content", e);
    return "";
  }
};

export const generateContentWithThinking = async (prompt: string): Promise<string> => {
  const ai = getAI();
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.1-pro-preview',
      contents: prompt,
      config: {
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.HIGH
        }
      }
    });
    return response.text?.trim() || "";
  } catch (e) {
    console.error("Failed to generate content with thinking", e);
    return "";
  }
};

interface TextImageOptions {
  text: string;
  style: string;
  typographyPrompt?: string;
  personImages?: string[]; // Array of Data URLs
  fontImages?: string[]; // Array of Data URLs
  aspectRatio?: string;
}

export const generateTextImage = async ({ text, style, typographyPrompt, personImages = [], fontImages = [], aspectRatio = "16:9" }: TextImageOptions): Promise<{ data: string, mimeType: string }> => {
  const ai = getAI();
  const parts: any[] = [];
  
  const typoInstruction = typographyPrompt && typographyPrompt.trim().length > 0 
    ? typographyPrompt 
    : "3D/4D cinematic typography, bold and artistic, integrated into the environment.";

  // Add person references
  personImages.forEach((img, idx) => {
    const [mimeTypePart, data] = img.split(';base64,');
    parts.push({
      inlineData: {
        data: data,
        mimeType: mimeTypePart.replace('data:', '')
      }
    });
  });

  // Add font references
  fontImages.forEach((img, idx) => {
    const [mimeTypePart, data] = img.split(';base64,');
    parts.push({
      inlineData: {
        data: data,
        mimeType: mimeTypePart.replace('data:', '')
      }
    });
  });

  let prompt = `Create a high-resolution cinematic music video visual (first frame) featuring the text "${text}".\n`;
  prompt += `Visual Style: ${style}.\n`;
  prompt += `Typography/Text Instruction: ${typoInstruction}. The text should be 3D or 4D, looking extremely professional and cinematic.\n`;

  if (personImages.length > 0) {
    prompt += `Incorporate the likeness, style, and persona of the person(s) shown in the first ${personImages.length} reference images. The person should be naturally integrated with the 3D text.\n`;
  }

  if (fontImages.length > 0) {
    prompt += `Use the typography style, materials, and aesthetic from the last ${fontImages.length} reference images for the text "${text}".\n`;
  }

  prompt += `The final image must be a cohesive, hyper-realistic masterpiece suitable for a high-budget music video. Dramatic lighting, atmospheric effects, 8k resolution.`;

  parts.push({ text: prompt });

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.1-flash-image-preview',
      contents: { parts },
      config: {
        imageConfig: {
          aspectRatio: aspectRatio,
          imageSize: "1K"
        }
      }
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return { 
          data: part.inlineData.data, 
          mimeType: part.inlineData.mimeType || 'image/png' 
        };
      }
    }
    throw new Error("No image generated");
  } catch (error: any) {
    throw error;
  }
};

const pollForVideo = async (operation: any) => {
  const ai = getAI();
  let op = operation;
  const startTime = Date.now();
  const MAX_WAIT_TIME = 180000; 
  
  while (!op.done) {
    if (Date.now() - startTime > MAX_WAIT_TIME) {
      throw new Error("Video generation timed out.");
    }
    await sleep(5000); 
    op = await ai.operations.getVideosOperation({ operation: op });
  }
  return op;
};

const fetchVideoBlob = async (uri: string) => {
  try {
    const url = new URL(uri);
    url.searchParams.append('key', process.env.API_KEY || '');
    
    const videoResponse = await fetch(url.toString());
    if (!videoResponse.ok) {
      throw new Error(`Failed to fetch video content: ${videoResponse.statusText}`);
    }
    const blob = await videoResponse.blob();
    return URL.createObjectURL(blob);
  } catch (e: any) {
    const fallbackUrl = `${uri}${uri.includes('?') ? '&' : '?'}key=${process.env.API_KEY}`;
    const videoResponse = await fetch(fallbackUrl);
    if (!videoResponse.ok) {
      throw new Error(`Failed to fetch video content: ${videoResponse.statusText}`);
    }
    const blob = await videoResponse.blob();
    return URL.createObjectURL(blob);
  }
};

export const generateTextVideo = async (text: string, imageBase64: string, imageMimeType: string, promptStyle: string, enhancePrompt: string = "", aspectRatio: string = "16:9"): Promise<string> => {
  const ai = getAI();
  
  if (!imageBase64) throw new Error("Image generation failed, cannot generate video.");
  
  const cleanImageBase64 = cleanBase64(imageBase64);
  
  const maxRevealRetries = 1; 
  for (let i = 0; i <= maxRevealRetries; i++) {
    try {
      const startImage = createBlankImage(1280, 720);
      const motionInstructions = enhancePrompt.trim() ? ` Motion details: ${enhancePrompt}` : "";
      const revealPrompt = `Cinematic music video transition. The 3D text "${text}" and artist gradually materialize and animate into the scene.${motionInstructions} ${promptStyle}. High quality, 8k, professional camera work, smooth motion.`;
      
      let operation = await ai.models.generateVideos({
        model: 'veo-3.1-fast-generate-preview',
        prompt: revealPrompt,
        image: {
          imageBytes: startImage,
          mimeType: 'image/png'
        },
        config: {
          numberOfVideos: 1,
          resolution: '720p',
          aspectRatio: aspectRatio as any,
          lastFrame: {
            imageBytes: cleanImageBase64,
            mimeType: imageMimeType
          }
        }
      });
      
      const op = await pollForVideo(operation);
      
      if (!op.error && op.response?.generatedVideos?.[0]?.video?.uri) {
        return await fetchVideoBlob(op.response.generatedVideos[0].video.uri);
      }
      
      if (op.error) {
        if (i < maxRevealRetries) {
          await sleep(3000);
          continue; 
        }
        throw new Error(op.error.message);
      }
    } catch (error: any) {
      if (i === maxRevealRetries) throw error;
      await sleep(3000);
    }
  }
  
  throw new Error("Unable to generate video.");
};

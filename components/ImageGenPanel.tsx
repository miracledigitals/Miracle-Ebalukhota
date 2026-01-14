import React, { useState, useCallback } from 'react';
import { generateImage } from '../services/geminiService';
import { AspectRatio } from '../types';
import Loader from './Loader';
import { Image as ImageIcon, Wand2, AlertCircle } from 'lucide-react';

const aspectRatios: { value: AspectRatio; label: string }[] = [
  { value: '1:1', label: 'Square (1:1)' },
  { value: '16:9', label: 'Landscape (16:9)' },
  { value: '9:16', label: 'Portrait (9:16)' },
  { value: '4:3', label: 'Standard (4:3)' },
  { value: '3:4', label: 'Tall (3:4)' },
];

const ImageGenPanel: React.FC = () => {
  const [prompt, setPrompt] = useState<string>('');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('1:1');
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) {
      setError('Please enter a prompt to generate an image.');
      return;
    }
    setIsLoading(true);
    setError('');
    setGeneratedImage(null);
    try {
      const imageUrl = await generateImage(prompt, aspectRatio);
      setGeneratedImage(imageUrl);
    } catch (err: any) {
      setError(err.message || 'An unknown error occurred during image generation.');
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  }, [prompt, aspectRatio]);

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-slate-100">AI Image Generation</h2>
        <p className="mt-2 text-slate-400">Describe the image you want to create. Powered by Imagen 4.</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="space-y-2">
          <label htmlFor="prompt" className="font-medium text-slate-300">Prompt</label>
          <textarea
            id="prompt"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="e.g., A cinematic shot of a raccoon astronaut exploring a neon-lit alien jungle"
            className="w-full h-24 p-3 bg-slate-900 border border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="aspectRatio" className="font-medium text-slate-300">Aspect Ratio</label>
          <select
            id="aspectRatio"
            value={aspectRatio}
            onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
            className="w-full p-3 bg-slate-900 border border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
          >
            {aspectRatios.map((ar) => (
              <option key={ar.value} value={ar.value}>{ar.label}</option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full flex items-center justify-center gap-2 bg-blue-600 text-white font-semibold px-4 py-3 rounded-lg hover:bg-blue-700 transition-colors disabled:bg-slate-600 disabled:cursor-not-allowed"
        >
          <Wand2 size={20} />
          {isLoading ? 'Generating...' : 'Generate Image'}
        </button>
      </form>
      
      {error && (
        <div className="bg-red-900/40 border border-red-700/50 text-red-300 p-4 rounded-lg space-y-2">
          <div className="flex items-center gap-2">
            <AlertCircle size={20} className="text-red-400" />
            <h4 className="font-semibold text-red-200">Image Generation Failed</h4>
          </div>
          <p className="text-sm pl-7">{error}</p>
        </div>
      )}

      <div className="mt-8 flex justify-center items-center bg-slate-900/50 min-h-[400px] rounded-xl border border-slate-700">
        {isLoading ? (
          <Loader text="Generating your masterpiece..." />
        ) : generatedImage ? (
          <img src={generatedImage} alt={prompt} className="max-w-full max-h-[60vh] rounded-lg object-contain animate-fade-in" />
        ) : (
          <div className="text-center text-slate-500">
            <ImageIcon size={48} className="mx-auto" />
            <p className="mt-4">Your generated image will appear here</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default ImageGenPanel;
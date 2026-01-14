import React, { useState, useCallback } from 'react';
import { runComplexQuery } from '../services/geminiService';
import Loader from './Loader';
import { Bot, BrainCircuit, AlertCircle } from 'lucide-react';

const ThinkingModePanel: React.FC = () => {
  const [query, setQuery] = useState<string>('');
  const [response, setResponse] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) {
      setError('Please enter a query.');
      return;
    }
    setIsLoading(true);
    setError('');
    setResponse('');
    try {
      const result = await runComplexQuery(query);
      setResponse(result);
    } catch (err) {
      setError('Failed to get a response. The model may be busy, please try again.');
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  }, [query]);

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-slate-100">AI Thinking Mode</h2>
        <p className="mt-2 text-slate-400">
          Ask complex questions or give intricate tasks. Gemini Pro will use its maximum "thinking" budget to provide a detailed response.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <textarea
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="e.g., 'Develop a comprehensive business plan for a sustainable energy startup, including market analysis, financial projections, and marketing strategy...'"
          className="w-full h-40 p-3 bg-slate-900 border border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
        />
        <button
          type="submit"
          disabled={isLoading}
          className="w-full flex items-center justify-center gap-2 bg-purple-600 text-white font-semibold px-4 py-3 rounded-lg hover:bg-purple-700 transition-colors disabled:bg-slate-600 disabled:cursor-not-allowed"
        >
          <BrainCircuit size={20} />
          {isLoading ? 'Thinking...' : 'Submit to Gemini Pro'}
        </button>
      </form>

      {error && (
        <div className="flex items-center gap-2 text-red-400 bg-red-900/50 p-3 rounded-lg">
            <AlertCircle size={20}/>
            <p>{error}</p>
        </div>
      )}

      {(isLoading || response) && (
        <div className="pt-4 space-y-4">
          <h3 className="font-semibold text-slate-200 text-lg flex items-center gap-2">
            <Bot size={24} className="text-purple-400" />
            Gemini Pro's Response
          </h3>
          <div className="bg-slate-900/50 p-6 rounded-lg border border-slate-700 min-h-[200px]">
            {isLoading ? (
              <Loader text="Gemini is thinking deeply..." />
            ) : (
              <p className="text-slate-300 whitespace-pre-wrap animate-fade-in">{response}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ThinkingModePanel;
import React, { useState, useCallback } from 'react';
import { UploadCloud, AlertCircle } from 'lucide-react';

interface SinglePdfUploadProps {
  onFileChange: (file: File | null) => void;
  fileName: string;
}

const SinglePdfUpload: React.FC<SinglePdfUploadProps> = ({ onFileChange, fileName }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string>('');

  const handleFile = useCallback((file: File | null) => {
    if (!file) {
      setError('');
      onFileChange(null);
      return;
    }

    if (file.type !== 'application/pdf') {
      setError('Unsupported file type. Please upload a PDF file.');
      onFileChange(null);
    } else {
      setError('');
      onFileChange(file);
    }
  }, [onFileChange]);

  const handleDrag = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setIsDragging(true);
    } else if (e.type === 'dragleave') {
      setIsDragging(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  }, [handleFile]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0]);
    } else {
      handleFile(null);
    }
  };

  return (
    <div
      onDragEnter={handleDrag}
      onDragOver={handleDrag}
      onDragLeave={handleDrag}
      onDrop={handleDrop}
      className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors duration-300 ${isDragging ? 'border-blue-500 bg-slate-700/50' : 'border-slate-600 bg-slate-800/50 hover:border-slate-500'}`}
    >
      <input
        type="file"
        id="single-pdf-upload"
        className="hidden"
        onChange={handleChange}
        accept="application/pdf"
      />
      <label htmlFor="single-pdf-upload" className="cursor-pointer flex flex-col items-center justify-center gap-4">
        <UploadCloud className={`w-12 h-12 transition-colors ${isDragging ? 'text-blue-400' : 'text-slate-500'}`} />
        <p className="text-slate-300">
          <span className="font-semibold text-blue-400">Click to upload a PDF</span> or drag and drop
        </p>
        <p className="text-xs text-slate-500">Select a single PDF file to begin splitting</p>
        
        {fileName && !error && <p className="text-sm text-green-400 mt-2">Selected: {fileName}</p>}

        {error && (
            <div className="flex items-center gap-2 text-red-400 bg-red-900/50 p-3 rounded-lg mt-2">
                <AlertCircle size={20}/>
                <p className="text-sm">{error}</p>
            </div>
        )}
      </label>
    </div>
  );
};

export default SinglePdfUpload;

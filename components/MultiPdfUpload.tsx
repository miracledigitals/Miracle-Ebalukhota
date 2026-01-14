import React, { useState, useCallback } from 'react';
import { UploadCloud, AlertCircle } from 'lucide-react';

interface MultiPdfUploadProps {
  onFilesChange: (files: File[]) => void;
}

const MultiPdfUpload: React.FC<MultiPdfUploadProps> = ({ onFilesChange }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [fileCount, setFileCount] = useState(0);
  const [error, setError] = useState<string>('');

  const handleFiles = useCallback((files: FileList | null) => {
    if (!files || files.length === 0) {
      setFileCount(0);
      setError('');
      onFilesChange([]);
      return;
    }

    const pdfFiles = Array.from(files).filter(file => file.type === 'application/pdf');
    
    if (pdfFiles.length !== files.length) {
        setError('Some files were not PDFs and were ignored. Please upload only PDF files.');
    } else {
        setError('');
    }

    if (pdfFiles.length > 0) {
        setFileCount(pdfFiles.length);
        onFilesChange(pdfFiles);
    } else {
        if (!error) {
            setError('No PDF files selected. Please choose files with a .pdf extension.');
        }
        setFileCount(0);
        onFilesChange([]);
    }
  }, [onFilesChange, error]);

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
    if (e.dataTransfer.files) {
      handleFiles(e.dataTransfer.files);
    }
  }, [handleFiles]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    handleFiles(e.target.files);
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
        id="multi-pdf-upload"
        className="hidden"
        onChange={handleChange}
        accept="application/pdf"
        multiple
      />
      <label htmlFor="multi-pdf-upload" className="cursor-pointer flex flex-col items-center justify-center gap-4">
        <UploadCloud className={`w-12 h-12 transition-colors ${isDragging ? 'text-blue-400' : 'text-slate-500'}`} />
        <p className="text-slate-300">
          <span className="font-semibold text-blue-400">Click to upload PDFs</span> or drag and drop
        </p>
        <p className="text-xs text-slate-500">Select multiple PDF files to begin merging</p>
        
        {fileCount > 0 && !error && <p className="text-sm text-green-400 mt-2">Selected {fileCount} PDF file(s).</p>}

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

export default MultiPdfUpload;
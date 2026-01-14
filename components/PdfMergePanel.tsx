import React, { useState, useCallback } from 'react';
import MultiPdfUpload from './MultiPdfUpload';
import Loader from './Loader';
import { Merge, File as FileIcon, ArrowUp, ArrowDown, X, AlertCircle } from 'lucide-react';

const PdfMergePanel: React.FC = () => {
  const [files, setFiles] = useState<File[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  const handleFilesChange = (selectedFiles: File[]) => {
    setFiles(selectedFiles);
    setError('');
  };
  
  const handleRemoveFile = (indexToRemove: number) => {
    setFiles(files.filter((_, index) => index !== indexToRemove));
  };

  const handleMoveFile = (index: number, direction: 'up' | 'down') => {
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === files.length - 1) return;

    const newFiles = [...files];
    const item = newFiles.splice(index, 1)[0];
    const newIndex = direction === 'up' ? index - 1 : index + 1;
    newFiles.splice(newIndex, 0, item);
    setFiles(newFiles);
  };
  
  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleMerge = useCallback(async () => {
    if (files.length < 2) {
      setError('Please upload at least two PDF files to merge.');
      return;
    }
    
    setIsLoading(true);
    setError('');

    try {
      // @ts-ignore
      const { PDFDocument } = window.PDFLib;
      const mergedPdf = await PDFDocument.create();

      for (const file of files) {
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
        const copiedPages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
        copiedPages.forEach(page => mergedPdf.addPage(page));
      }

      const mergedPdfBytes = await mergedPdf.save();
      const blob = new Blob([mergedPdfBytes], { type: 'application/pdf' });
      triggerDownload(blob, 'merged-document.pdf');
    } catch (err: any) {
      setError('Failed to merge PDFs. Please ensure all files are valid, uncorrupted, and not password-protected.');
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  }, [files]);

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-slate-100">PDF Merger</h2>
        <p className="mt-2 text-slate-400">Combine multiple PDF files into a single document. Upload your files, arrange them in the desired order, and merge.</p>
      </div>

      <MultiPdfUpload onFilesChange={handleFilesChange} />

      {files.length > 0 && (
        <div className="space-y-4 animate-fade-in">
          <h3 className="font-semibold text-slate-200">Files to Merge (in order):</h3>
          <div className="bg-slate-900/50 p-4 rounded-lg border border-slate-700 space-y-3">
            {files.map((file, index) => (
              <div key={file.name + index} className="flex items-center justify-between bg-slate-800 p-3 rounded-md animate-fade-in">
                <div className="flex items-center gap-3 truncate">
                  <FileIcon className="h-5 w-5 text-slate-400 flex-shrink-0" />
                  <span className="text-sm text-slate-300 truncate">{file.name}</span>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button onClick={() => handleMoveFile(index, 'up')} disabled={index === 0} className="p-1.5 rounded-md hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed">
                    <ArrowUp size={16} />
                  </button>
                  <button onClick={() => handleMoveFile(index, 'down')} disabled={index === files.length - 1} className="p-1.5 rounded-md hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed">
                    <ArrowDown size={16} />
                  </button>
                  <button onClick={() => handleRemoveFile(index)} className="p-1.5 rounded-md text-red-400 hover:bg-red-900/50">
                    <X size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      
      {isLoading && <Loader text="Merging documents..." />}
      
      {error && (
        <div className="flex items-center gap-2 text-red-400 bg-red-900/50 p-3 rounded-lg">
            <AlertCircle size={20}/>
            <p>{error}</p>
        </div>
      )}

      <div className="pt-4">
        <button
          onClick={handleMerge}
          disabled={isLoading || files.length < 2}
          className="w-full flex items-center justify-center gap-2 bg-green-600 text-white font-semibold px-4 py-3 rounded-lg hover:bg-green-700 transition-colors disabled:bg-slate-600 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Merge size={20} />
          {isLoading ? 'Merging...' : `Merge ${files.length} PDFs`}
        </button>
      </div>
    </div>
  );
};

export default PdfMergePanel;
import React, { useState, useCallback } from 'react';
import { summarizeContent, extractTextFromDocument, extractAndReformatContent } from '../services/geminiService';
import FileUpload from './FileUpload';
import Loader from './Loader';
import { Sparkles, FileDown, AlertCircle, FileText } from 'lucide-react';

type TargetFormat = 'pdf' | 'docx' | 'txt' | 'md' | 'jpg' | 'png';
type JpgCompression = 'low' | 'medium' | 'high';

// Moved outside for performance: avoids re-declaration on every render.
const JPG_QUALITY_MAP: Record<JpgCompression, number> = {
  low: 0.95,    // Low compression, high quality
  medium: 0.75, // Medium compression, medium quality
  high: 0.5,    // High compression, low quality
};

const ConversionPanel: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [fileContent, setFileContent] = useState<string | null>(null);
  const [summary, setSummary] = useState<string>('');
  const [extractedText, setExtractedText] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [loadingAction, setLoadingAction] = useState<'convert' | 'summarize' | 'extract' | null>(null);
  const [error, setError] = useState<string>('');
  const [orientation, setOrientation] = useState<'p' | 'l'>('p');
  const [margin, setMargin] = useState<number>(20);
  const [progress, setProgress] = useState<number | null>(null);
  const [targetFormat, setTargetFormat] = useState<TargetFormat>('pdf');
  const [loaderText, setLoaderText] = useState<string>('');
  const [jpgCompression, setJpgCompression] = useState<JpgCompression>('medium');


  const handleFileChange = (selectedFile: File | null) => {
    setFile(selectedFile);
    setSummary('');
    setError('');
    setFileContent(null);
    setExtractedText('');
    setProgress(null);
    setLoaderText('');

    if (selectedFile?.type !== 'application/pdf' && (targetFormat === 'jpg' || targetFormat === 'png')) {
      setTargetFormat('pdf');
    }
  };

  const getTextContent = useCallback(async (onProgress: (p: number) => void): Promise<string> => {
    if (fileContent) {
      onProgress(100);
      return fileContent;
    }
    if (!file) {
      throw new Error("No file selected.");
    }
    const extracted = await extractTextFromDocument(file, onProgress);
    setFileContent(extracted);
    return extracted;
  }, [file, fileContent]);


  const handleSummarize = useCallback(async () => {
    if (!file) {
      setError('Please select a file first.');
      return;
    }

    setIsLoading(true);
    setLoadingAction('summarize');
    setError('');
    setSummary('');
    setProgress(0);
    setLoaderText('Preparing your file for analysis...');
    try {
      const textContent = await getTextContent((p) => {
        setProgress(p);
        setLoaderText(`Reading file: ${Math.round(p)}%`);
      });
      if (!textContent.trim()) {
        throw new Error("The document appears to be empty or contains no text.");
      }
      setProgress(100);
      setLoaderText('Summarizing content with AI...');
      const result = await summarizeContent(textContent);
      setSummary(result);
    } catch (err: any) {
      setError(err.message || 'Failed to get summary from AI. Please try again.');
      console.error(err);
    } finally {
      setIsLoading(false);
      setLoadingAction(null);
      setProgress(null);
    }
  }, [file, getTextContent]);

  const handleConvert = useCallback(async () => {
    if (!file) {
        setError('Please select a file first.');
        return;
    }

    setIsLoading(true);
    setLoadingAction('convert');
    setError('');
    setProgress(0);
    setLoaderText('Starting conversion...');

    try {
        const fileName = file.name.split('.').slice(0, -1).join('.') || 'document';
        
        if (targetFormat === 'jpg' || targetFormat === 'png') {
            if (file.type !== 'application/pdf') {
                throw new Error("Image conversion is only available for PDF files.");
            }
            setLoaderText('Loading PDF document...');

            // @ts-ignore
            const { pdfjsLib } = window;
            if (!pdfjsLib) throw new Error("PDF processing library not available.");
            // @ts-ignore
            const { JSZip } = window;
            if (!JSZip) throw new Error("Zipping library not available for multi-page downloads.");

            pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.5.136/pdf.worker.mjs`;
            const arrayBuffer = await file.arrayBuffer();
            const loadingTask = pdfjsLib.getDocument(arrayBuffer);
            const pdf = await loadingTask.promise;
            
            const numPages = pdf.numPages;
            const imageBlobs: { name: string, blob: Blob }[] = [];

            for (let i = 1; i <= numPages; i++) {
                setProgress(Math.round((i / numPages) * 100));
                setLoaderText(`Converting page ${i} of ${numPages}...`);

                const page = await pdf.getPage(i);
                const scale = 2; // High resolution
                const viewport = page.getViewport({ scale });

                const canvas = document.createElement('canvas');
                const context = canvas.getContext('2d');
                if (!context) throw new Error("Could not create canvas context.");
                
                canvas.height = viewport.height;
                canvas.width = viewport.width;

                await page.render({ canvasContext: context, viewport }).promise;

                const mimeType = `image/${targetFormat === 'jpg' ? 'jpeg' : 'png'}`;
                
                const quality = targetFormat === 'jpg' ? JPG_QUALITY_MAP[jpgCompression] : undefined;

                const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, mimeType, quality));

                if (blob) {
                    imageBlobs.push({
                        name: `${fileName}_page_${i}.${targetFormat}`,
                        blob: blob
                    });
                }
            }
            
            setLoaderText('Finalizing files...');
            if (numPages > 1) {
                const zip = new JSZip();
                for (const img of imageBlobs) {
                    zip.file(img.name, img.blob);
                }
                const zipBlob = await zip.generateAsync({ type: 'blob' });
                triggerDownload(zipBlob, `${fileName}_images.zip`);
            } else if (imageBlobs.length === 1) {
                triggerDownload(imageBlobs[0].blob, imageBlobs[0].name);
            } else {
                throw new Error("Could not generate any images from the PDF.");
            }
        } else if (targetFormat === 'docx' || targetFormat === 'md') {
            setLoaderText(`Converting to ${targetFormat.toUpperCase()} with AI...`);
            const reformattedContent = await extractAndReformatContent(
                file,
                targetFormat === 'docx' ? 'simple_html_for__doc' : 'markdown',
                (p) => {
                    setProgress(p);
                    setLoaderText(`Processing with AI: ${Math.round(p)}%`);
                }
            );
            if (!reformattedContent.trim()) throw new Error("AI could not process the document.");
            setLoaderText('Finalizing file...');
            if (targetFormat === 'docx') {
                const blobDocx = new Blob([`<!DOCTYPE html><html><head><meta charset="UTF-8"></head><body>${reformattedContent}</body></html>`], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
                triggerDownload(blobDocx, `${fileName}.docx`);
            } else {
                const blobMd = new Blob([reformattedContent], { type: 'text/markdown;charset=utf-8' });
                triggerDownload(blobMd, `${fileName}.md`);
            }
        } else {
            const textContent = await getTextContent((p) => {
                setProgress(p);
                setLoaderText(`Reading file: ${Math.round(p)}%`);
            });

            if (!textContent.trim()) throw new Error("The document appears to be empty.");
            setLoaderText(targetFormat === 'pdf' ? 'Generating PDF...' : 'Creating text file...');

            if (targetFormat === 'pdf') {
                // @ts-ignore
                const { jsPDF } = window.jspdf;
                const doc = new jsPDF({ orientation, unit: 'mm', format: 'a4' });
                const FONT_SIZE_PT = 11;
                const LINE_HEIGHT_FACTOR = 1.4;
                const PARAGRAPH_SPACING_FACTOR = 0.7;
                doc.setFont('Helvetica', 'normal');
                doc.setFontSize(FONT_SIZE_PT);
                doc.setLineHeightFactor(LINE_HEIGHT_FACTOR);
                const lineHeightMm = (doc.getFontSize() * 0.352778) * LINE_HEIGHT_FACTOR;
                const paragraphSpacingMm = lineHeightMm * PARAGRAPH_SPACING_FACTOR;
                const pageHeight = doc.internal.pageSize.getHeight();
                const pageWidth = doc.internal.pageSize.getWidth();
                const effectiveMargin = Math.max(5, Math.min(50, margin));
                const usableWidth = pageWidth - (effectiveMargin * 2);
                let cursorY = effectiveMargin;
                const paragraphs = textContent.split(/\n\s*\n/);
                paragraphs.forEach((paragraph, pIndex) => {
                    const trimmedParagraph = paragraph.trim();
                    if (!trimmedParagraph) return;
                    
                    if (pIndex > 0) {
                      if (cursorY + paragraphSpacingMm > pageHeight - effectiveMargin) {
                          doc.addPage();
                          cursorY = effectiveMargin;
                      } else {
                          cursorY += paragraphSpacingMm;
                      }
                    }

                    const textLines = doc.splitTextToSize(trimmedParagraph, usableWidth);
                    textLines.forEach((line: string) => {
                        if (cursorY + lineHeightMm > pageHeight - effectiveMargin) {
                            doc.addPage();
                            cursorY = effectiveMargin;
                        }
                        doc.text(line, effectiveMargin, cursorY);
                        cursorY += lineHeightMm;
                    });
                });
                const pageCount = doc.internal.getNumberOfPages();
                for (let i = 1; i <= pageCount; i++) {
                    doc.setPage(i);
                    doc.setFontSize(9);
                    doc.setTextColor(150);
                    doc.text(`Page ${i} of ${pageCount}`, pageWidth / 2, pageHeight - 10, { align: 'center' });
                    doc.setFontSize(FONT_SIZE_PT);
                    doc.setTextColor(0);
                }
                doc.save(`${fileName}.pdf`);
            } else {
                const blobTxt = new Blob([textContent], { type: 'text/plain;charset=utf-8' });
                triggerDownload(blobTxt, `${fileName}.txt`);
            }
        }
        
        setProgress(100);
        setLoaderText('Conversion complete!');
        setTimeout(() => {
            setIsLoading(false);
            setLoadingAction(null);
            setProgress(null);
        }, 500);

    } catch (err: any) {
        setError(err.message || `Failed to convert file to ${targetFormat.toUpperCase()}.`);
        console.error(err);
        setIsLoading(false);
        setLoadingAction(null);
        setProgress(null);
    }
  }, [file, getTextContent, orientation, margin, targetFormat, jpgCompression]);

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
  
  const handleExtractText = useCallback(async () => {
    if (!file || file.type !== 'application/pdf') {
        setError('Please select a PDF file to extract text.');
        return;
    }
    setIsLoading(true);
    setLoadingAction('extract');
    setError('');
    setExtractedText('');
    setProgress(0);
    setLoaderText('Preparing PDF for text extraction...');
    try {
        const textContent = await getTextContent((p) => {
            setProgress(p);
            setLoaderText(`Reading PDF file: ${Math.round(p)}%`);
        });
        if (!textContent.trim()) {
            throw new Error("The PDF appears to be empty or contains no readable text.");
        }
        setExtractedText(textContent);
    } catch (err: any) {
        setError(err.message || 'Failed to extract text from PDF. Please try again.');
        console.error(err);
    } finally {
        setIsLoading(false);
        setLoadingAction(null);
        setProgress(null);
    }
  }, [file, getTextContent]);

  const isConversionDisabled = () => {
    if (isLoading || !file) return true;
    const fileExtension = file.name.split('.').pop()?.toLowerCase();
    if (targetFormat === 'pdf' && fileExtension === 'pdf') return true;
    if (targetFormat === 'docx' && (fileExtension === 'doc' || fileExtension === 'docx')) return true;
    if (targetFormat === 'txt' && fileExtension === 'txt') return true;
    if (targetFormat === 'md' && fileExtension === 'md') return true;
    if ((targetFormat === 'jpg' || targetFormat === 'png') && file.type !== 'application/pdf') return true;
    return false;
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-slate-100">Document Converter & Analyzer</h2>
        <p className="mt-2 text-slate-400">Upload a document to convert, extract text (including from scanned PDFs), or analyze its content with AI.</p>
      </div>

      <FileUpload onFileChange={handleFileChange} />

      {file && (
        <div className="bg-slate-800 p-6 rounded-lg border border-slate-700 space-y-6 animate-fade-in">
          <div>
            <h3 className="font-semibold text-slate-200">File Details:</h3>
            <p className="text-sm text-slate-400 truncate">Name: {file.name}</p>
            <p className="text-sm text-slate-400">Size: {(file.size / 1024).toFixed(2)} KB</p>
          </div>
          
          <div className="bg-slate-900/50 p-4 rounded-lg border border-slate-700">
            <h4 className="font-semibold text-slate-300 mb-3">Conversion Settings</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="targetFormat" className="block text-sm font-medium text-slate-400 mb-1">Convert To</label>
                <select
                  id="targetFormat"
                  value={targetFormat}
                  onChange={(e) => setTargetFormat(e.target.value as TargetFormat)}
                  className="w-full p-2 bg-slate-800 border border-slate-600 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="pdf">PDF</option>
                  <option value="docx">DOCX</option>
                  <option value="txt">TXT (Plain Text)</option>
                  <option value="md">Markdown</option>
                  {file.type === 'application/pdf' && <option value="jpg">JPG</option>}
                  {file.type === 'application/pdf' && <option value="png">PNG</option>}
                </select>
              </div>

              {targetFormat === 'pdf' && (
                <>
                  <div>
                    <label htmlFor="orientation" className="block text-sm font-medium text-slate-400 mb-1">Orientation</label>
                    <select
                      id="orientation"
                      value={orientation}
                      onChange={(e) => setOrientation(e.target.value as 'p' | 'l')}
                      className="w-full p-2 bg-slate-800 border border-slate-600 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    >
                      <option value="p">Portrait</option>
                      <option value="l">Landscape</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="margin" className="block text-sm font-medium text-slate-400 mb-1">Margin (mm)</label>
                    <input
                      id="margin"
                      type="number"
                      value={margin}
                      onChange={(e) => setMargin(Number(e.target.value))}
                      min="5"
                      max="50"
                      step="1"
                      className="w-full p-2 bg-slate-800 border border-slate-600 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                </>
              )}

              {file.type === 'application/pdf' && targetFormat === 'jpg' && (
                 <div className="sm:col-span-2">
                    <label htmlFor="compression" className="block text-sm font-medium text-slate-400 mb-1">JPG Compression Level</label>
                    <select
                      id="compression"
                      value={jpgCompression}
                      onChange={(e) => setJpgCompression(e.target.value as JpgCompression)}
                      className="w-full p-2 bg-slate-800 border border-slate-600 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    >
                      <option value="low">Low (Best Quality)</option>
                      <option value="medium">Medium (Balanced)</option>
                      <option value="high">High (Smallest Size)</option>
                    </select>
                    <p className="mt-2 text-xs text-slate-500">
                      Lower compression results in a higher quality image with a larger file size.
                    </p>
                  </div>
              )}
            </div>
          </div>
          
          <div className="flex flex-wrap gap-4 pt-2">
            <button
              onClick={handleConvert}
              disabled={isConversionDisabled()}
              title={isConversionDisabled() ? `Cannot convert ${file?.name.split('.').pop()?.toUpperCase()} to ${targetFormat.toUpperCase()}.` : `Convert to ${targetFormat.toUpperCase()}`}
              className="flex items-center gap-2 bg-green-600 text-white font-semibold px-4 py-2 rounded-lg hover:bg-green-700 transition-colors disabled:bg-slate-600 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <FileDown size={18} />
              {isLoading && loadingAction === 'convert' ? 'Converting...' : `Convert to ${targetFormat.toUpperCase()}`}
            </button>
            <button
              onClick={handleExtractText}
              disabled={isLoading || !file || file.type !== 'application/pdf'}
              title={file?.type !== 'application/pdf' ? 'This action is only for PDF files.' : 'Extract text from PDF'}
              className="flex items-center gap-2 bg-teal-600 text-white font-semibold px-4 py-2 rounded-lg hover:bg-teal-700 transition-colors disabled:bg-slate-600 disabled:opacity-50 disabled:cursor-not-allowed"
            >
                <FileText size={18} />
                {isLoading && loadingAction === 'extract' ? 'Extracting...' : 'Extract Text from PDF'}
            </button>
            <button
              onClick={handleSummarize}
              disabled={isLoading || !file}
              className="flex items-center gap-2 bg-blue-600 text-white font-semibold px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors disabled:bg-slate-600 disabled:cursor-not-allowed"
            >
              <Sparkles size={18} />
              {isLoading && loadingAction === 'summarize' ? 'Summarizing...' : 'Summarize with AI'}
            </button>
          </div>

          {isLoading && <Loader progress={progress} text={loaderText} />}
          
          {error && (
            <div className="flex items-center gap-2 text-red-400 bg-red-900/50 p-3 rounded-lg">
                <AlertCircle size={20}/>
                <p>{error}</p>
            </div>
          )}
          
          {extractedText && (
            <div className="pt-4 space-y-2">
              <h4 className="font-semibold text-slate-200">Extracted Text:</h4>
              <div className="bg-slate-900/50 p-4 rounded-lg border border-slate-700">
                <textarea
                    readOnly
                    className="w-full h-48 bg-transparent text-slate-300 border-none focus:ring-0 resize-none"
                    value={extractedText}
                />
              </div>
            </div>
          )}

          {summary && (
            <div className="pt-4 space-y-2">
              <h4 className="font-semibold text-slate-200">AI Summary:</h4>
              <div className="bg-slate-900/50 p-4 rounded-lg border border-slate-700">
                <p className="text-slate-300 whitespace-pre-wrap">{summary}</p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ConversionPanel;
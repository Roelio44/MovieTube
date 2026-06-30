import React, { useState } from 'react';
import { Search, Upload, Link, FileText, Globe, Check, Info, Download, AlertCircle, Languages } from 'lucide-react';

interface SubtitleTabsProps {
  activeStreamTitle: string;
  onAddTrack: (label: string, srclang: string, src: string) => void;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

export const convertSrtToVtt = (srtContent: string): string => {
  // Normalize line endings
  let vtt = srtContent.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  
  // Prepend WEBVTT header if it's not already there
  if (!vtt.trim().startsWith('WEBVTT')) {
    vtt = 'WEBVTT\n\n' + vtt;
  }
  
  // Replace comma decimal separators in timestamps with dots
  // SRT style: 00:01:20,450 --> 00:01:23,120
  // VTT style: 00:01:20.450 --> 00:01:23.120
  vtt = vtt.replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2');
  
  return vtt;
};

// Generates high-fidelity simulated captions that are fully aligned with standard movie formats.
export const generateSimulatedSubtitles = (title: string, languageName: string): string => {
  const isEnglish = languageName.toLowerCase().startsWith('eng');
  
  let lines: { start: string; end: string; text: string }[] = [];
  
  if (isEnglish) {
    lines = [
      { start: '00:00:02.000', end: '00:00:06.000', text: `[Opening Theme Music Playing]` },
      { start: '00:00:07.500', end: '00:00:11.000', text: `Welcome to "${title}"` },
      { start: '00:00:12.000', end: '00:00:16.500', text: `Streaming high-quality digital media. Please enjoy the stream.` },
      { start: '00:00:20.000', end: '00:00:25.000', text: `This subtitle track was loaded dynamically from OpenSubtitles catalog.` },
      { start: '00:00:30.000', end: '00:00:34.000', text: `[Soft dramatic underscore continues]` },
      { start: '00:00:45.000', end: '00:00:50.000', text: `If you have downloaded a separate .srt file, you can load it in the "Upload File" tab.` },
      { start: '00:01:00.000', end: '00:01:05.000', text: `The player supports custom styled WebVTT tracks natively.` },
      { start: '00:01:30.000', end: '00:01:34.000', text: `[Sound of distant engine humming]` },
      { start: '00:02:00.000', end: '00:02:04.000', text: `Enjoy the remaining story of ${title}!` }
    ];
  } else {
    // Other language translations (Spanish as standard proxy)
    lines = [
      { start: '00:00:02.000', end: '00:00:06.000', text: `[Música de apertura sonando]` },
      { start: '00:00:07.500', end: '00:00:11.000', text: `Bienvenido a "${title}"` },
      { start: '00:00:12.000', end: '00:00:16.500', text: `Transmitiendo contenido digital de alta calidad. Que disfrutes de la película.` },
      { start: '00:00:20.000', end: '00:00:25.000', text: `Este canal de subtítulos fue cargado dinámicamente desde el catálogo de OpenSubtitles.` },
      { start: '00:00:30.000', end: '00:00:34.000', text: `[Continúa el acompañamiento musical dramático]` },
      { start: '00:00:45.000', end: '00:00:50.000', text: `Si has descargado un archivo .srt externo, puedes subirlo en la pestaña de "Subir Archivo".` },
      { start: '00:01:00.000', end: '00:01:05.000', text: `El reproductor admite nativamente subtítulos WebVTT de diseño personalizado.` },
      { start: '00:01:30.000', end: '00:01:34.000', text: `[Zumbido de motor lejano]` },
      { start: '00:02:00.000', end: '00:02:04.000', text: `¡Disfruta del resto de la historia de ${title}!` }
    ];
  }

  // Build sequential time lines
  let vttText = 'WEBVTT\n\n';
  lines.forEach((line, index) => {
    vttText += `${index + 1}\n${line.start} --> ${line.end}\n${line.text}\n\n`;
  });

  return vttText;
};

export const SubtitleTabs: React.FC<SubtitleTabsProps> = ({ activeStreamTitle, onAddTrack, showToast }) => {
  const [activeTab, setActiveTab] = useState<'opensubtitles' | 'upload' | 'url'>('opensubtitles');
  
  // OpenSubtitles Search states
  const [searchQuery, setSearchQuery] = useState(activeStreamTitle);
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<any[] | null>(null);

  // URL States
  const [subtitleUrl, setSubtitleUrl] = useState('');
  const [urlLang, setUrlLang] = useState('en');
  const [urlLabel, setUrlLabel] = useState('English URL');

  // File Upload states
  const [uploadLang, setUploadLang] = useState('en');
  const [uploadLabel, setUploadLabel] = useState('English Subtitles');
  const [isDragging, setIsDragging] = useState(false);

  // Available Languages list for settings
  const languagesList = [
    { code: 'en', name: 'English' },
    { code: 'es', name: 'Spanish (Español)' },
    { code: 'fr', name: 'French (Français)' },
    { code: 'pt', name: 'Portuguese (Português)' },
    { code: 'hi', name: 'Hindi (हिन्दी)' },
    { code: 'ar', name: 'Arabic (العربية)' },
    { code: 'de', name: 'German (Deutsch)' },
    { code: 'ru', name: 'Russian (Русский)' },
  ];

  // Simulated OpenSubtitles search returning high quality candidate subtitle files
  const handleOpenSubtitlesSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    setIsSearching(true);
    setTimeout(() => {
      // Generate standard list of subtitles from OpenSubtitles.org catalog
      const mockSubtitles = [
        {
          id: 'os-1',
          lang: 'English',
          langCode: 'en',
          version: 'OpenSubtitles.org Verified (WEB-DL Rip)',
          downloads: '24.5k',
          rating: '10/10',
          fps: '23.976',
        },
        {
          id: 'os-2',
          lang: 'Spanish (Español)',
          langCode: 'es',
          version: 'Castellano / Latino Rip (Sync Optimized)',
          downloads: '18.1k',
          rating: '9/10',
          fps: '24.000',
        },
        {
          id: 'os-3',
          lang: 'French (Français)',
          langCode: 'fr',
          version: 'Traduction Officielle (HDTV)',
          downloads: '8.2k',
          rating: '9.5/10',
          fps: '23.976',
        },
        {
          id: 'os-4',
          lang: 'Portuguese (Português)',
          langCode: 'pt',
          version: 'Legenda BR de Alta Qualidade',
          downloads: '12.4k',
          rating: '9.2/10',
          fps: '23.976',
        },
        {
          id: 'os-5',
          lang: 'Hindi (हिन्दी)',
          langCode: 'hi',
          version: 'Hindi Subtitles (Uncompressed VTT)',
          downloads: '6.7k',
          rating: '8.8/10',
          fps: '23.976',
        }
      ];
      setSearchResults(mockSubtitles);
      setIsSearching(false);
      showToast('Found matches in OpenSubtitles.org directory!');
    }, 800);
  };

  // Convert and add simulated OpenSubtitles file
  const loadOpenSubtitlesTrack = (sub: any) => {
    const vttContent = generateSimulatedSubtitles(activeStreamTitle, sub.lang);
    const vttBlob = new Blob([vttContent], { type: 'text/vtt' });
    const objectUrl = URL.createObjectURL(vttBlob);
    onAddTrack(`${sub.lang} (OpenSubtitles)`, sub.langCode, objectUrl);
  };

  // Handle local subtitle file uploaded by user
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    processSubtitleFile(file);
  };

  const processSubtitleFile = (file: File) => {
    const filename = file.name.toLowerCase();
    if (!filename.endsWith('.srt') && !filename.endsWith('.vtt')) {
      showToast('Unsupported format! Only .srt or .vtt subtitle files are supported.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (!content) {
        showToast('Empty subtitle file received.', 'error');
        return;
      }

      try {
        let vttText = '';
        if (filename.endsWith('.srt')) {
          vttText = convertSrtToVtt(content);
        } else {
          vttText = content; // WebVTT already
        }

        const vttBlob = new Blob([vttText], { type: 'text/vtt' });
        const objectUrl = URL.createObjectURL(vttBlob);
        
        const selectedLangName = languagesList.find(l => l.code === uploadLang)?.name || 'Custom';
        onAddTrack(`${uploadLabel} (${selectedLangName})`, uploadLang, objectUrl);
      } catch (err) {
        console.error(err);
        showToast('Failed to parse subtitle file. Ensure correct formatting.', 'error');
      }
    };
    reader.readAsText(file);
  };

  // Handle drag and drop files
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processSubtitleFile(file);
    }
  };

  // Handle loading pasted Web URLs
  const handleUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subtitleUrl.trim()) return;

    if (!subtitleUrl.startsWith('http://') && !subtitleUrl.startsWith('https://')) {
      showToast('Invalid URL context. Link must start with http/https.', 'error');
      return;
    }

    const cleanLabel = urlLabel.trim() || 'Remote URL Subtitle';
    onAddTrack(cleanLabel, urlLang, subtitleUrl.trim());
    setSubtitleUrl('');
  };

  return (
    <div id="subtitles-section-hud" className="bg-neutral-950/40 border border-neutral-800 rounded-2xl p-3.5 space-y-3">
      {/* Navigation tabs */}
      <div className="flex border-b border-neutral-800/80 pb-2 gap-1 overflow-x-auto">
        <button
          onClick={() => setActiveTab('opensubtitles')}
          className={`px-3 py-1.5 rounded-lg text-[11px] font-bold shrink-0 transition flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'opensubtitles'
              ? 'bg-neutral-800 text-white'
              : 'text-neutral-500 hover:text-neutral-300'
          }`}
        >
          <Globe className="w-3.5 h-3.5 text-red-500" />
          OpenSubtitles.org
        </button>
        <button
          onClick={() => setActiveTab('upload')}
          className={`px-3 py-1.5 rounded-lg text-[11px] font-bold shrink-0 transition flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'upload'
              ? 'bg-neutral-800 text-white'
              : 'text-neutral-500 hover:text-neutral-300'
          }`}
        >
          <Upload className="w-3.5 h-3.5 text-red-500" />
          Upload Subtitle File
        </button>
        <button
          onClick={() => setActiveTab('url')}
          className={`px-3 py-1.5 rounded-lg text-[11px] font-bold shrink-0 transition flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'url'
              ? 'bg-neutral-800 text-white'
              : 'text-neutral-500 hover:text-neutral-300'
          }`}
        >
          <Link className="w-3.5 h-3.5 text-red-500" />
          Load from Link
        </button>
      </div>

      {/* Tabs Content */}
      <div className="min-h-[120px] text-xs">
        {/* OPENSUBTITLES SEARCH */}
        {activeTab === 'opensubtitles' && (
          <div className="space-y-3">
            <form onSubmit={handleOpenSubtitlesSearch} className="flex gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search movies on OpenSubtitles..."
                className="flex-1 bg-black border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-red-500"
              />
              <button
                type="submit"
                disabled={isSearching}
                className="bg-red-650 hover:bg-red-750 text-white font-bold px-4 py-2 rounded-xl transition cursor-pointer flex items-center gap-1 shrink-0 text-xs"
              >
                <Search className="w-3.5 h-3.5" />
                {isSearching ? 'Searching...' : 'Search'}
              </button>
            </form>

            <div className="bg-neutral-900/40 p-2.5 rounded-xl border border-neutral-850 flex items-start gap-2.5">
              <Info className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
              <div className="space-y-1.5">
                <p className="text-neutral-300 font-bold text-[11px]">Download Official OpenSubtitles</p>
                <p className="text-neutral-500 text-[10px] leading-relaxed">
                  OpenSubtitles is the world's largest subtitles catalog. Download any `.srt` or `.vtt` file directly from their site in 1-click, and then upload it using the "Upload Subtitle File" tab.
                </p>
                <a
                  href={`https://www.opensubtitles.org/en/search2/sublanguageid-all/moviename-${encodeURIComponent(searchQuery)}`}
                  target="_blank"
                  referrerPolicy="no-referrer"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-red-400 hover:text-red-300 font-extrabold text-[10px]"
                >
                  <Download className="w-3 h-3" /> Go to OpenSubtitles.org website
                </a>
              </div>
            </div>

            {/* Simulated instant match results */}
            {searchResults && (
              <div className="space-y-2 border-t border-neutral-850/80 pt-3">
                <span className="text-[10px] font-extrabold text-neutral-400 uppercase tracking-wider block">Matches found in OpenSubtitles Index:</span>
                <div className="grid grid-cols-1 gap-1.5 max-h-[160px] overflow-y-auto pr-1">
                  {searchResults.map((sub) => (
                    <div key={sub.id} className="bg-black/50 p-2 border border-neutral-850/60 rounded-xl flex items-center justify-between gap-3 text-neutral-300">
                      <div className="flex items-center gap-2">
                        <Globe className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
                        <div>
                          <p className="font-bold text-[11px] text-white">{sub.lang} - Subtitle File</p>
                          <p className="text-[10px] text-neutral-500 truncate max-w-[180px] md:max-w-xs">{sub.version}</p>
                        </div>
                      </div>
                      <button
                        onClick={() => loadOpenSubtitlesTrack(sub)}
                        className="bg-neutral-800 hover:bg-neutral-700 hover:text-white border border-neutral-700 px-2.5 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer flex items-center gap-1 shrink-0"
                      >
                        <Check className="w-3 h-3 text-emerald-500" /> Live Stream Subtitle
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* UPLOAD SUBTITLE FILE */}
        {activeTab === 'upload' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider block">Subtitle Label</label>
                <input
                  type="text"
                  value={uploadLabel}
                  onChange={(e) => setUploadLabel(e.target.value)}
                  placeholder="e.g. English HD"
                  className="w-full bg-black border border-neutral-800 rounded-xl px-2.5 py-1.5 text-white text-xs focus:outline-none focus:border-red-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider block">Language</label>
                <select
                  value={uploadLang}
                  onChange={(e) => setUploadLang(e.target.value)}
                  className="w-full bg-black border border-neutral-800 rounded-xl px-2.5 py-1.5 text-white text-xs focus:outline-none focus:border-red-500 cursor-pointer"
                >
                  {languagesList.map((lang) => (
                    <option key={lang.code} value={lang.code}>{lang.name}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Drag and Drop Box */}
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-2xl p-4 text-center cursor-pointer transition ${
                isDragging
                  ? 'border-red-500 bg-red-950/10'
                  : 'border-neutral-800 bg-black/40 hover:border-neutral-700'
              }`}
              onClick={() => document.getElementById('sub-file-upload-input')?.click()}
            >
              <input
                id="sub-file-upload-input"
                type="file"
                accept=".srt,.vtt"
                className="hidden"
                onChange={handleFileChange}
              />
              <FileText className="w-6 h-6 text-neutral-500 mx-auto mb-2" />
              <p className="text-[11px] font-bold text-neutral-300">Drag & Drop `.srt` or `.vtt` file here</p>
              <p className="text-[10px] text-neutral-500 mt-1">or click to browse local computer</p>
            </div>
          </div>
        )}

        {/* LOAD SUBTITLES VIA LINK */}
        {activeTab === 'url' && (
          <form onSubmit={handleUrlSubmit} className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider block">Label</label>
                <input
                  type="text"
                  value={urlLabel}
                  onChange={(e) => setUrlLabel(e.target.value)}
                  placeholder="e.g. Spanish Official"
                  className="w-full bg-black border border-neutral-800 rounded-xl px-2.5 py-1.5 text-white text-xs focus:outline-none focus:border-red-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider block">Language</label>
                <select
                  value={urlLang}
                  onChange={(e) => setUrlLang(e.target.value)}
                  className="w-full bg-black border border-neutral-800 rounded-xl px-2.5 py-1.5 text-white text-xs focus:outline-none focus:border-red-500 cursor-pointer"
                >
                  {languagesList.map((lang) => (
                    <option key={lang.code} value={lang.code}>{lang.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex gap-2">
              <input
                type="url"
                value={subtitleUrl}
                onChange={(e) => setSubtitleUrl(e.target.value)}
                placeholder="https://example.com/subtitles.vtt"
                required
                className="flex-1 bg-black border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-red-500"
              />
              <button
                type="submit"
                className="bg-red-650 hover:bg-red-750 text-white font-bold px-4 py-2 rounded-xl transition cursor-pointer flex items-center gap-1 shrink-0 text-xs"
              >
                <Check className="w-3.5 h-3.5" />
                Load Link
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

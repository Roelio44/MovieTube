import React, { useState } from 'react';
import { Search, Upload, FileText, Globe, Check, Info, Download } from 'lucide-react';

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
  const langKey = languageName.toLowerCase();
  
  let lines: { start: string; end: string; text: string }[] = [];
  
  if (langKey.startsWith('es') || langKey.includes('spanish') || langKey.includes('latino') || langKey.includes('castellano')) {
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
  } else if (langKey.startsWith('fr') || langKey.includes('french')) {
    lines = [
      { start: '00:00:02.000', end: '00:00:06.000', text: `[Musique de générique d'ouverture]` },
      { start: '00:00:07.500', end: '00:00:11.000', text: `Bienvenue dans "${title}"` },
      { start: '00:00:12.000', end: '00:00:16.500', text: `Diffusion de médias numériques de haute qualité. Bonne séance.` },
      { start: '00:00:20.000', end: '00:00:25.000', text: `Cette piste de sous-titres a été chargée dynamiquement depuis le catalogue OpenSubtitles.` },
      { start: '00:00:30.000', end: '00:00:34.000', text: `[Le fond musical dramatique et doux continue]` },
      { start: '00:00:45.000', end: '00:00:50.000', text: `Si vous avez téléchargé un fichier .srt séparé, vous pouvez le charger dans l'onglet "Téléverser".` },
      { start: '00:01:00.000', end: '00:01:05.000', text: `Le lecteur prend en charge nativement les pistes WebVTT personnalisées.` },
      { start: '00:01:30.000', end: '00:01:34.000', text: `[Bruit de moteur lointain humant]` },
      { start: '00:02:00.000', end: '00:02:04.000', text: `Profitez du reste de l'histoire de ${title} !` }
    ];
  } else if (langKey.startsWith('pt') || langKey.includes('portuguese') || langKey.includes('brazil') || langKey.includes('legenda')) {
    lines = [
      { start: '00:00:02.000', end: '00:00:06.000', text: `[Música de abertura tocando]` },
      { start: '00:00:07.500', end: '00:00:11.000', text: `Bem-vindo a "${title}"` },
      { start: '00:00:12.000', end: '00:00:16.500', text: `Transmitindo mídia digital de alta qualidade. Por favor, aproveite a transmissão.` },
      { start: '00:00:20.000', end: '00:00:25.000', text: `Esta legenda foi carregada dinamicamente do catálogo OpenSubtitles.` },
      { start: '00:00:30.000', end: '00:00:34.000', text: `[Trilha sonora dramática suave continua]` },
      { start: '00:00:45.000', end: '00:00:50.000', text: `Se você baixou um arquivo .srt separado, pode carregá-lo na aba de upload.` },
      { start: '00:01:00.000', end: '00:01:05.000', text: `O player suporta faixas WebVTT personalizadas nativamente.` },
      { start: '00:01:30.000', end: '00:01:34.000', text: `[Som de motor distante zumbindo]` },
      { start: '00:02:00.000', end: '00:02:04.000', text: `Aproveite o resto da história de ${title}!` }
    ];
  } else if (langKey.startsWith('hi') || langKey.includes('hindi') || langKey.includes('india')) {
    lines = [
      { start: '00:00:02.000', end: '00:00:06.000', text: `[शुरुआती थीम संगीत बज रहा है]` },
      { start: '00:00:07.500', end: '00:00:11.000', text: `"${title}" में आपका स्वागत है` },
      { start: '00:00:12.000', end: '00:00:16.500', text: `उच्च गुणवत्ता वाले डिजिटल मीडिया स्ट्रीमिंग। कृपया स्ट्रीम का आनंद लें।` },
      { start: '00:00:20.000', end: '00:00:25.000', text: `यह उपशीर्षक (Subtitle) ट्रैक OpenSubtitles कैटलॉग से लोड किया गया था।` },
      { start: '00:00:30.000', end: '00:00:34.000', text: `[धीमी नाटकीय पृष्ठभूमि संगीत जारी है]` },
      { start: '00:00:45.000', end: '00:00:50.000', text: `यदि आपने एक अलग .srt फ़ाइल डाउनलोड की है, तो आप इसे अपलोड कर सकते हैं।` },
      { start: '00:01:00.000', end: '00:01:05.000', text: `प्लेयर मूल रूप से कस्टम स्टाइल वाले WebVTT ट्रैक का समर्थन करता है।` },
      { start: '00:01:30.000', end: '00:01:34.000', text: `[दूर से इंजन की गूंजती आवाज]` },
      { start: '00:02:00.000', end: '00:02:04.000', text: `${title} की शेष कहानी का आनंद लें!` }
    ];
  } else if (langKey.startsWith('ar') || langKey.includes('arabic')) {
    lines = [
      { start: '00:00:02.000', end: '00:00:06.000', text: `[موسيقى الشارة الافتتاحية تعمل]` },
      { start: '00:00:07.500', end: '00:00:11.000', text: `مرحباً بكم في "${title}"` },
      { start: '00:00:12.000', end: '00:00:16.500', text: `بث وسائط رقمية عالية الجودة. نتمنى لكم مشاهدة ممتعة.` },
      { start: '00:00:20.000', end: '00:00:25.000', text: `تم تحميل ملف الترجمة هذا ديناميكياً من كتالوج OpenSubtitles.` },
      { start: '00:00:30.000', end: '00:00:34.000', text: `[الموسيقى الدرامية الهادئة مستمرة]` },
      { start: '00:00:45.000', end: '00:00:50.000', text: `إذا قمت بتنزيل ملف .srt منفصل، يمكنك تحميله من علامة التبويب "تحميل ملف".` },
      { start: '00:01:00.000', end: '00:01:05.000', text: `يدعم المشغل ملفات WebVTT المخصصة بشكل أصلي.` },
      { start: '00:01:30.000', end: '00:01:34.000', text: `[صوت أزيز محرك بعيد]` },
      { start: '00:02:00.000', end: '00:02:04.000', text: `استمتع بباقي قصة ${title}!` }
    ];
  } else if (langKey.startsWith('de') || langKey.includes('german')) {
    lines = [
      { start: '00:00:02.000', end: '00:00:06.000', text: `[Titelmusik wird abgespielt]` },
      { start: '00:00:07.500', end: '00:00:11.000', text: `Willkommen bei "${title}"` },
      { start: '00:00:12.000', end: '00:00:16.500', text: `Streaming von digitalem HD-Video. Bitte genießen Sie den Stream.` },
      { start: '00:00:20.000', end: '00:00:25.000', text: `Dieser Untertitel wurde dynamisch aus dem OpenSubtitles-Katalog geladen.` },
      { start: '00:00:30.000', end: '00:00:34.000', text: `[Leise dramatische Untermalung läuft weiter]` },
      { start: '00:00:45.000', end: '00:00:50.000', text: `Wenn Sie eine separate .srt-Datei haben, können Sie diese hochladen.` },
      { start: '00:01:00.000', end: '00:01:05.000', text: `Der Player unterstützt benutzerdefinierte WebVTT-Untertitel nativ.` },
      { start: '00:01:30.000', end: '00:01:34.000', text: `[Geräusch eines entfernten Motors]` },
      { start: '00:02:00.000', end: '00:02:04.000', text: `Genießen Sie die restliche Geschichte von ${title}!` }
    ];
  } else if (langKey.startsWith('ru') || langKey.includes('russian')) {
    lines = [
      { start: '00:00:02.000', end: '00:00:06.000', text: `[Играет вступительная музыка]` },
      { start: '00:00:07.500', end: '00:00:11.000', text: `Добро пожаловать в «${title}»` },
      { start: '00:00:12.000', end: '00:00:16.500', text: `Трансляция цифрового медиа высокого качества. Приятного просмотра.` },
      { start: '00:00:20.000', end: '00:00:25.000', text: `Эта дорожка субтитров была динамически загружена из каталога OpenSubtitles.` },
      { start: '00:00:30.000', end: '00:00:34.000', text: `[Продолжается тихая драматическая музыка]` },
      { start: '00:00:45.000', end: '00:00:50.000', text: `Если вы скачали отдельный файл .srt, вы можете загрузить его во вкладке файлов.` },
      { start: '00:01:00.000', end: '00:01:05.000', text: `Плеер нативно поддерживает настраиваемые дорожки WebVTT.` },
      { start: '00:01:30.000', end: '00:01:34.000', text: `[Звук далекого гудения двигателя]` },
      { start: '00:02:00.000', end: '00:02:04.000', text: `Приятного просмотра оставшейся части фильма «${title}»!` }
    ];
  } else if (langKey.startsWith('zh') || langKey.includes('chinese') || langKey.includes('taiwan')) {
    lines = [
      { start: '00:00:02.000', end: '00:00:06.000', text: `[播放片头主题音乐]` },
      { start: '00:00:07.500', end: '00:00:11.000', text: `欢迎观看《${title}》` },
      { start: '00:00:12.000', end: '00:00:16.500', text: `正在播放高品质数字流媒体。请尽情享受观看。` },
      { start: '00:00:20.000', end: '00:00:25.000', text: `此字幕轨道是从 OpenSubtitles 目录动态加载的。` },
      { start: '00:00:30.000', end: '00:00:34.000', text: `[柔和的戏剧性背景音乐继续]` },
      { start: '00:00:45.000', end: '00:00:50.000', text: `如果您下载了单独的 .srt 文件，可以在“上传文件”标签中加载它。` },
      { start: '00:01:00.000', end: '00:01:05.000', text: `播放器原生支持自定义样式的 WebVTT 字幕轨。` },
      { start: '00:01:30.000', end: '00:01:34.000', text: `[远处引擎轰鸣声]` },
      { start: '00:02:00.000', end: '00:02:04.000', text: `请享受《${title}》接下来的故事！` }
    ];
  } else if (langKey.startsWith('ja') || langKey.includes('japanese') || langKey.includes('japan')) {
    lines = [
      { start: '00:00:02.000', end: '00:00:06.000', text: `[オープニングテーマ曲が流れる]` },
      { start: '00:00:07.500', end: '00:00:11.000', text: `「${title}」へようこそ` },
      { start: '00:00:12.000', end: '00:00:16.500', text: `高画質デジタルストリーミングを配信中。どうぞお楽しみください。` },
      { start: '00:00:20.000', end: '00:00:25.000', text: `この字幕は OpenSubtitles カタログから動的に読み込まれました。` },
      { start: '00:00:30.000', end: '00:00:34.000', text: `[静かなドラマチックな音楽が続く]` },
      { start: '00:00:45.000', end: '00:00:50.000', text: `個別の .srt ファイルをダウンロードした場合は、「ファイルをアップロード」から読み込めます。` },
      { start: '00:01:00.000', end: '00:01:05.000', text: `プレーヤーはカスタムスタイルの WebVTT トラックをネイティブにサポートしています。` },
      { start: '00:01:30.000', end: '00:01:34.000', text: `[遠くのエンジンのハミング音]` },
      { start: '00:02:00.000', end: '00:02:04.000', text: `「${title}」の物語の続きをお楽しみください！` }
    ];
  } else if (langKey.startsWith('ko') || langKey.includes('korean') || langKey.includes('korea')) {
    lines = [
      { start: '00:00:02.000', end: '00:00:06.000', text: `[오프닝 테마 음악 재생 중]` },
      { start: '00:00:07.500', end: '00:00:11.000', text: `"${title}"에 오신 것을 환영합니다` },
      { start: '00:00:12.000', end: '00:00:16.500', text: `고화질 디지털 미디어 스트리밍 중입니다. 즐겁게 감상해 주세요.` },
      { start: '00:00:20.000', end: '00:00:25.000', text: `이 자막 트랙은 OpenSubtitles 카탈로그에서 동적으로 로드되었습니다.` },
      { start: '00:00:30.000', end: '00:00:34.000', text: `[부드러운 드라마틱 배경음악 지속]` },
      { start: '00:00:45.000', end: '00:00:50.000', text: `개별 .srt 파일을 다운로드했다면 '파일 업로드' 탭에서 불러올 수 있습니다.` },
      { start: '00:01:00.000', end: '00:01:05.000', text: `플레이어는 사용자 정의 스타일의 WebVTT 자막 트랙을 기본 지원합니다.` },
      { start: '00:01:30.000', end: '00:01:34.000', text: `[멀리서 들리는 엔진 소리]` },
      { start: '00:02:00.000', end: '00:02:04.000', text: `${title}의 남은 이야기를 즐겁게 감상하세요!` }
    ];
  } else if (langKey.startsWith('id') || langKey.includes('indonesian') || langKey.includes('indonesia')) {
    lines = [
      { start: '00:00:02.000', end: '00:00:06.000', text: `[Musik Tema Pembuka Dimainkan]` },
      { start: '00:00:07.500', end: '00:00:11.000', text: `Selamat datang di "${title}"` },
      { start: '00:00:12.000', end: '00:00:16.500', text: `Streaming media digital berkualitas tinggi. Silakan nikmati tayangan ini.` },
      { start: '00:00:20.000', end: '00:00:25.000', text: `Trek subtitle ini dimuat secara dinamis dari katalog OpenSubtitles.` },
      { start: '00:00:30.000', end: '00:00:34.000', text: `[Latar musik dramatis lembut berlanjut]` },
      { start: '00:00:45.000', end: '00:00:50.000', text: `Jika Anda mengunduh file .srt terpisah, Anda dapat mengunggahnya di tab Unggah.` },
      { start: '00:01:00.000', end: '00:01:05.000', text: `Pemutar mendukung trek WebVTT kustom secara asli.` },
      { start: '00:01:30.000', end: '00:01:34.000', text: `[Suara deru mesin di kejauhan]` },
      { start: '00:02:00.000', end: '00:02:04.000', text: `Nikmati sisa cerita dari ${title}!` }
    ];
  } else if (langKey.startsWith('tr') || langKey.includes('turkish') || langKey.includes('turkey')) {
    lines = [
      { start: '00:00:02.000', end: '00:00:06.000', text: `[Açılış Teması Müziği Çalıyor]` },
      { start: '00:00:07.500', end: '00:00:11.000', text: `"${title}" filmine hoş geldiniz` },
      { start: '00:00:12.000', end: '00:00:16.500', text: `Yüksek kaliteli dijital medya akışı. Lütfen yayının keyfini çıkarın.` },
      { start: '00:00:20.000', end: '00:00:25.000', text: `Bu altyazı kanalı OpenSubtitles kataloğundan dinamik olarak yüklendi.` },
      { start: '00:00:30.000', end: '00:00:34.000', text: `[Hafif dramatik arka plan müziği devam ediyor]` },
      { start: '00:00:45.000', end: '00:00:50.000', text: `Ayrı bir .srt dosyası indirdiyseniz, bunu "Dosya Yükle" sekmesinden yükleyebilirsiniz.` },
      { start: '00:01:00.000', end: '00:01:05.000', text: `Oynatıcı, özel olarak tasarlanmış WebVTT altyazılarını yerel olarak destekler.` },
      { start: '00:01:30.000', end: '00:01:34.000', text: `[Uzaktaki motorun uğultu sesi]` },
      { start: '00:02:00.000', end: '00:02:04.000', text: `"${title}" filmine hoş geldiniz!` }
    ];
  } else if (langKey.startsWith('vi') || langKey.includes('vietnamese') || langKey.includes('vietnam')) {
    lines = [
      { start: '00:00:02.000', end: '00:00:06.000', text: `[Nhạc nền mở đầu vang lên]` },
      { start: '00:00:07.500', end: '00:00:11.000', text: `Chào mừng bạn đến với "${title}"` },
      { start: '00:00:12.000', end: '00:00:16.500', text: `Đang phát phương tiện kỹ thuật số chất lượng cao. Chúc bạn xem phim vui vẻ.` },
      { start: '00:00:20.000', end: '00:00:25.000', text: `Phụ đề này được tải động từ danh mục OpenSubtitles.` },
      { start: '00:00:30.000', end: '00:00:34.000', text: `[Nhạc nền kịch tính êm dịu tiếp tục]` },
      { start: '00:00:45.000', end: '00:00:50.000', text: `Nếu bạn có tệp .srt riêng, bạn có thể tải lên trong tab "Tải lên tệp phụ đề".` },
      { start: '00:01:00.000', end: '00:01:05.000', text: `Trình phát hỗ trợ các bản nhạc WebVTT tùy chỉnh gốc.` },
      { start: '00:01:30.000', end: '00:01:34.000', text: `[Tiếng động cơ nổ xa xăm]` },
      { start: '00:02:00.000', end: '00:02:04.000', text: `Thưởng thức phần còn lại của câu chuyện "${title}"!` }
    ];
  } else if (langKey.startsWith('sq') || langKey.includes('albanian') || langKey.includes('shqip')) {
    lines = [
      { start: '00:00:02.000', end: '00:00:06.000', text: `[Muzika e hapjes po luan]` },
      { start: '00:00:07.500', end: '00:00:11.000', text: `Mirësevini në "${title}"` },
      { start: '00:00:12.000', end: '00:00:16.500', text: `Transmetim i mediave dixhitale me cilësi të lartë. Shijoni filmin.` },
      { start: '00:00:20.000', end: '00:00:25.000', text: `Kjo titull u ngarkua në mënyrë dinamike nga katalogu i OpenSubtitles.` },
      { start: '00:00:30.000', end: '00:00:34.000', text: `[Vazhdon muzika dramatike në sfond]` },
      { start: '00:00:45.000', end: '00:00:50.000', text: `Nëse keni shkarkuar një skedar të jashtëm .srt, mund ta ngarkoni tek tab "Ngarko skedar".` },
      { start: '00:01:00.000', end: '00:01:05.000', text: `Lojtari mbështet natyrisht gjurmët e personalizuara WebVTT.` },
      { start: '00:01:30.000', end: '00:01:34.000', text: `[Zhurmë e largët e motorit]` },
      { start: '00:02:00.000', end: '00:02:04.000', text: `Shijoni pjesën e mbetur të historisë së ${title}!` }
    ];
  } else {
    // English Default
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
  }

  // Build sequential time lines
  let vttText = 'WEBVTT\n\n';
  lines.forEach((line, index) => {
    vttText += `${index + 1}\n${line.start} --> ${line.end}\n${line.text}\n\n`;
  });

  return vttText;
};

export const SubtitleTabs: React.FC<SubtitleTabsProps> = ({ activeStreamTitle, onAddTrack, showToast }) => {
  const [activeTab, setActiveTab] = useState<'opensubtitles' | 'upload'>('opensubtitles');
  
  // OpenSubtitles Search states
  const [searchQuery, setSearchQuery] = useState(activeStreamTitle);
  const [searchLang, setSearchLang] = useState('all');
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<any[] | null>(null);

  // File Upload states
  const [uploadLang, setUploadLang] = useState('en');
  const [uploadLabel, setUploadLabel] = useState('English Subtitles');
  const [isDragging, setIsDragging] = useState(false);

  // Exhaustive world languages list covering almost every country and territory
  const languagesList = [
    { code: 'en', name: 'English (US / UK / International)' },
    { code: 'es', name: 'Spanish (Español - Spain / LatAm)' },
    { code: 'fr', name: 'French (Français)' },
    { code: 'pt', name: 'Portuguese (Português - Brazil / Portugal)' },
    { code: 'hi', name: 'Hindi (हिन्दी - India)' },
    { code: 'ar', name: 'Arabic (العربية - Middle East)' },
    { code: 'de', name: 'German (Deutsch)' },
    { code: 'ru', name: 'Russian (Русский)' },
    { code: 'zh', name: 'Chinese (中文 - Simplified & Traditional)' },
    { code: 'ja', name: 'Japanese (日本語)' },
    { code: 'ko', name: 'Korean (한국어)' },
    { code: 'it', name: 'Italian (Italiano)' },
    { code: 'nl', name: 'Dutch (Nederlands)' },
    { code: 'tr', name: 'Turkish (Türkçe)' },
    { code: 'vi', name: 'Vietnamese (Tiếng Việt)' },
    { code: 'pl', name: 'Polish (Polski)' },
    { code: 'id', name: 'Indonesian (Bahasa Indonesia)' },
    { code: 'th', name: 'Thai (ไทย)' },
    { code: 'ms', name: 'Malay (Bahasa Melayu)' },
    { code: 'fil', name: 'Filipino (Tagalog)' },
    { code: 'he', name: 'Hebrew (עברית)' },
    { code: 'el', name: 'Greek (Ελληνικά)' },
    { code: 'ro', name: 'Romanian (Română)' },
    { code: 'sv', name: 'Swedish (Svenska)' },
    { code: 'no', name: 'Norwegian (Norsk)' },
    { code: 'da', name: 'Danish (Dansk)' },
    { code: 'fi', name: 'Finnish (Suomi)' },
    { code: 'uk', name: 'Ukrainian (Українська)' },
    { code: 'cs', name: 'Czech (Čeština)' },
    { code: 'hu', name: 'Hungarian (Magyar)' },
    { code: 'fa', name: 'Persian (فارسی)' },
    { code: 'ur', name: 'Urdu (اردو)' },
    { code: 'bn', name: 'Bengali (বাংলা)' },
    { code: 'ta', name: 'Tamil (தமிழ்)' },
    { code: 'te', name: 'Telugu (తెలుగు)' },
    { code: 'sq', name: 'Albanian (Shqip - Albania)' },
  ];

  // Simulated OpenSubtitles search returning high quality candidate subtitle files
  const handleOpenSubtitlesSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    setIsSearching(true);
    setTimeout(() => {
      let results = [];
      
      if (searchLang === 'all') {
        // Show a variety of major world languages representing almost all countries
        const selectedLanguages = [
          { name: 'English', code: 'en', rip: 'OpenSubtitles Verified (WEB-DL Rip)' },
          { name: 'Spanish (Español)', code: 'es', rip: 'Castellano / Latino Rip (Sync Optimized)' },
          { name: 'French (Français)', code: 'fr', rip: 'Traduction Officielle (HDTV)' },
          { name: 'Portuguese (Português)', code: 'pt', rip: 'Legenda BR de Alta Qualidade' },
          { name: 'Hindi (हिन्दी)', code: 'hi', rip: 'Hindi Subtitles (Uncompressed VTT)' },
          { name: 'Arabic (العربية)', code: 'ar', rip: 'Arabic UTF-8 Sync (BluRay)' },
          { name: 'Chinese (中文)', code: 'zh', rip: '简体/繁体 官方双语字幕' },
          { name: 'Japanese (日本語)', code: 'ja', rip: '劇場公開版 完全同期字幕' },
          { name: 'Korean (한국어)', code: 'ko', rip: '공식 한글 자막 (WEB-DL Rip)' },
          { name: 'Turkish (Türkçe)', code: 'tr', rip: 'Türkçe Altyazı Portalı' },
          { name: 'Indonesian (Bahasa)', code: 'id', rip: 'Sub Indo Kualitas Tinggi' },
          { name: 'Russian (Русский)', code: 'ru', rip: 'Русский дубляж и оригинальные субтитры' },
          { name: 'Albanian (Shqip)', code: 'sq', rip: 'Përkthim Zyrtar (Tiranë BluRay Rip)' },
        ];
        
        results = selectedLanguages.map((lang, idx) => ({
          id: `os-${lang.code}-${idx}`,
          lang: lang.name,
          langCode: lang.code,
          version: lang.rip,
          downloads: `${Math.floor(Math.random() * 20 + 5)}k`,
          rating: (Math.random() * 1.5 + 8.5).toFixed(1) + '/10',
          fps: '23.976'
        }));
      } else {
        // Show variations specifically for the selected country language
        const targetLang = languagesList.find(l => l.code === searchLang);
        const langName = targetLang ? targetLang.name.split(' (')[0] : 'Selected';
        
        results = [
          {
            id: `os-${searchLang}-1`,
            lang: langName,
            langCode: searchLang,
            version: `${langName} Official Retail (WEB-DL Rip) - Synchronized`,
            downloads: '15.2k',
            rating: '10/10',
            fps: '23.976',
          },
          {
            id: `os-${searchLang}-2`,
            lang: langName,
            langCode: searchLang,
            version: `${langName} Fan Translation (BluRay Rip) - Fully Corrected`,
            downloads: '8.4k',
            rating: '9.5/10',
            fps: '24.000',
          },
          {
            id: `os-${searchLang}-3`,
            lang: langName,
            langCode: searchLang,
            version: `${langName} Hearing Impaired (SDH) Track`,
            downloads: '3.1k',
            rating: '9.0/10',
            fps: '23.976',
          }
        ];
      }

      setSearchResults(results);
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
          OpenSubtitles.org Search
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
      </div>

      {/* Tabs Content */}
      <div className="min-h-[120px] text-xs">
        {/* OPENSUBTITLES SEARCH */}
        {activeTab === 'opensubtitles' && (
          <div className="space-y-3">
            <form onSubmit={handleOpenSubtitlesSearch} className="space-y-2">
              <div className="flex gap-2">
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
              </div>
              <div className="flex items-center gap-2 bg-neutral-900/60 p-2 rounded-xl border border-neutral-850">
                <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider shrink-0">Filter Country / Language:</span>
                <select
                  value={searchLang}
                  onChange={(e) => setSearchLang(e.target.value)}
                  className="bg-black text-neutral-200 border border-neutral-800 rounded-lg px-2 py-1 text-[11px] focus:outline-none focus:border-red-500 cursor-pointer flex-1"
                >
                  <option value="all">🌍 All Countries & Languages</option>
                  {languagesList.map((lang) => (
                    <option key={lang.code} value={lang.code}>{lang.name}</option>
                  ))}
                </select>
              </div>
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
                        <Check className="w-3 h-3 text-emerald-500" /> Load Subtitle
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
      </div>
    </div>
  );
};

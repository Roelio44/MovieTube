import React, { useState } from 'react';
import { Search, Download, Trash, Edit2, Play, Save, Film, HelpCircle, X, ExternalLink, Plus, Check, Crown, Eye, Globe, Upload as UploadIcon, Sparkles } from 'lucide-react';
import { Movie, Category, CastMember, SubtitleTrack } from '../types';

const LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'es', name: 'Spanish' },
  { code: 'fr', name: 'French' },
  { code: 'pt', name: 'Portuguese' },
  { code: 'hi', name: 'Hindi' },
  { code: 'ar', name: 'Arabic' },
  { code: 'de', name: 'German' },
  { code: 'ru', name: 'Russian' },
  { code: 'zh', name: 'Chinese' },
  { code: 'ja', name: 'Japanese' },
  { code: 'ko', name: 'Korean' },
  { code: 'it', name: 'Italian' },
];

interface MoviesProps {
  movies: Movie[];
  categories: Category[];
  onSaveMovie: (movie: Omit<Movie, 'id'>) => Promise<void>;
  onUpdateMovie: (id: string, movie: Movie) => Promise<void>;
  onDeleteMovie: (id: string) => Promise<void>;
  showLoading: (loading: boolean) => void;
  showToast: (msg: string, type?: 'success' | 'error') => void;
  viewsMap?: Record<string, number>;
}

const TMDB_KEY = '2e211dfda888f7cc55ce433d743f9bc3';
const TMDB_BASE = 'https://api.themoviedb.org/3';
const TMDB_IMG = 'https://image.tmdb.org/t/p';

export const Movies: React.FC<MoviesProps> = ({
  movies,
  categories,
  onSaveMovie,
  onUpdateMovie,
  onDeleteMovie,
  showLoading,
  showToast,
  viewsMap = {},
}) => {
  const [activeTab, setActiveTab] = useState<'add' | 'edit'>('add');
  
  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [directTmdbId, setDirectTmdbId] = useState('');

  // Form State
  const [movieTmdbId, setMovieTmdbId] = useState('');
  const [movieTitle, setMovieTitle] = useState('');
  const [moviePoster, setMoviePoster] = useState('');
  const [movieBackdrop, setMovieBackdrop] = useState('');
  const [movieLogo, setMovieLogo] = useState('');
  const [movieYear, setMovieYear] = useState('');
  const [movieRating, setMovieRating] = useState('');
  const [movieStoryline, setMovieStoryline] = useState('');
  const [movieTrailer, setMovieTrailer] = useState('');
  const [movieLanguage, setMovieLanguage] = useState('');
  const [movieCategory, setMovieCategory] = useState('');
  const [movieAccess, setMovieAccess] = useState<'free' | 'vip'>('free');
  const [movieCast, setMovieCast] = useState<CastMember[]>([]);
  const [movieStreamUrl, setMovieStreamUrl] = useState('');
  const [link1080, setLink1080] = useState('');
  const [link720, setLink720] = useState('');
  const [link480, setLink480] = useState('');

  // Edit / List Filters
  const [listSearch, setListSearch] = useState('');
  const [editingMovie, setEditingMovie] = useState<Movie | null>(null);

  // TMDB Functions
  const handleTmdbSearch = async () => {
    if (!searchQuery.trim()) return;
    showLoading(true);
    try {
      const res = await fetch(`${TMDB_BASE}/search/movie?api_key=${TMDB_KEY}&query=${encodeURIComponent(searchQuery)}`);
      const data = await res.json();
      if (data.results) {
        setSearchResults(data.results.slice(0, 8));
      } else {
        setSearchResults([]);
      }
    } catch (err) {
      showToast('Search failed', 'error');
    } finally {
      showLoading(false);
    }
  };

  const selectMovie = async (tmdbId: number) => {
    setSearchResults([]);
    setSearchQuery('');
    await fetchMovieData(tmdbId.toString());
  };

  const fetchMovieData = async (id: string) => {
    if (!id.trim()) {
      showToast('Please specify a TMDB ID', 'error');
      return;
    }
    showLoading(true);
    try {
      const [movieRes, imagesRes, creditsRes, videosRes] = await Promise.all([
        fetch(`${TMDB_BASE}/movie/${id}?api_key=${TMDB_KEY}`),
        fetch(`${TMDB_BASE}/movie/${id}/images?api_key=${TMDB_KEY}`),
        fetch(`${TMDB_BASE}/movie/${id}/credits?api_key=${TMDB_KEY}`),
        fetch(`${TMDB_BASE}/movie/${id}/videos?api_key=${TMDB_KEY}`)
      ]);

      if (!movieRes.ok) throw new Error('Failed to load movie info');

      const movie = await movieRes.json();
      const images = await imagesRes.json();
      const credits = await creditsRes.json();
      const videos = await videosRes.json();

      setMovieTmdbId(id);
      setMovieTitle(movie.title || '');
      setMoviePoster(movie.poster_path ? `${TMDB_IMG}/w500${movie.poster_path}` : '');
      setMovieBackdrop(movie.backdrop_path ? `${TMDB_IMG}/w1280${movie.backdrop_path}` : '');
      setMovieYear(movie.release_date ? movie.release_date.split('-')[0] : '');
      setMovieRating(movie.vote_average ? movie.vote_average.toFixed(1) : '');
      setMovieStoryline(movie.overview || '');

      const logo = images.logos?.find((l: any) => l.iso_639_1 === 'en') || images.logos?.[0];
      setMovieLogo(logo ? `${TMDB_IMG}/w500${logo.file_path}` : '');

      const castData = credits.cast?.slice(0, 10).map((c: any) => ({
        name: c.name,
        photo: c.profile_path ? `${TMDB_IMG}/w185${c.profile_path}` : 'https://www.gravatar.com/avatar/?d=mp'
      })) || [];
      setMovieCast(castData);

      const trailer = videos.results?.find((v: any) => v.type === 'Trailer' && v.site === 'YouTube');
      setMovieTrailer(trailer ? `https://www.youtube.com/watch?v=${trailer.key}` : '');

      showToast('Movie details fetched from TMDB!');
    } catch (err) {
      showToast('Error loading TMDB details', 'error');
    } finally {
      showLoading(false);
    }
  };

  const handleSave = async () => {
    if (!movieTitle.trim()) {
      showToast('Movie Title is required', 'error');
      return;
    }
    if (!movieCategory) {
      showToast('Please select a category', 'error');
      return;
    }

    const movieObj: Omit<Movie, 'id'> = {
      tmdbId: movieTmdbId,
      title: movieTitle,
      poster: moviePoster,
      backdrop: movieBackdrop,
      logo: movieLogo,
      year: movieYear,
      rating: movieRating,
      storyline: movieStoryline,
      trailer: movieTrailer,
      language: movieLanguage,
      category: movieCategory,
      access: movieAccess,
      cast: movieCast,
      streamUrl: movieStreamUrl, // Streaming link (optional play link)
      links: {
        quality1080: link1080 || undefined,
        quality720: link720 || undefined,
        quality480: link480 || undefined
      },
      createdAt: Date.now()
    };

    try {
      await onSaveMovie(movieObj);
      clearForm();
    } catch (e) {
      // toast shown by parent
    }
  };

  const clearForm = () => {
    setMovieTmdbId('');
    setMovieTitle('');
    setMoviePoster('');
    setMovieBackdrop('');
    setMovieLogo('');
    setMovieYear('');
    setMovieRating('');
    setMovieStoryline('');
    setMovieTrailer('');
    setMovieLanguage('');
    setMovieCategory('');
    setMovieAccess('free');
    setMovieCast([]);
    setMovieStreamUrl('');
    setLink1080('');
    setLink720('');
    setLink480('');
    setDirectTmdbId('');
  };

  const handleUpdate = async () => {
    if (!editingMovie) return;
    if (!editingMovie.title.trim()) {
      showToast('Title cannot be empty', 'error');
      return;
    }
    try {
      await onUpdateMovie(editingMovie.id!, editingMovie);
      setEditingMovie(null);
    } catch (e) {}
  };

  const filteredMovies = movies.filter((m) =>
    m.title.toLowerCase().includes(listSearch.toLowerCase()) ||
    m.year.toString().includes(listSearch) ||
    m.language.toLowerCase().includes(listSearch.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Sub Header Navigation */}
      <div className="flex gap-2 border-b border-neutral-800 pb-3">
        <button
          onClick={() => setActiveTab('add')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition cursor-pointer flex items-center gap-2 ${
            activeTab === 'add'
              ? 'bg-red-600 text-white shadow shadow-red-600/30'
              : 'text-neutral-400 hover:text-white bg-transparent border border-neutral-800'
          }`}
        >
          <Plus className="w-4 h-4" /> Add Movie
        </button>
        <button
          onClick={() => setActiveTab('edit')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition cursor-pointer flex items-center gap-2 ${
            activeTab === 'edit'
              ? 'bg-red-600 text-white shadow shadow-red-600/30'
              : 'text-neutral-400 hover:text-white bg-transparent border border-neutral-800'
          }`}
        >
          <Edit2 className="w-4 h-4" /> Edit & Manage Movies ({movies.length})
        </button>
      </div>

      {activeTab === 'add' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* TMDB Search Column */}
          <div className="lg:col-span-1 space-y-4">
            <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5 space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-neutral-200">
                <Search className="w-4 h-4 text-red-500" />
                <span>Search TMDB Database</span>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="e.g. Iron Man"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleTmdbSearch()}
                  className="flex-1 h-11 px-3 bg-neutral-950 border border-neutral-800 rounded-xl text-sm text-white focus:outline-none focus:border-red-600 focus:ring-1 focus:ring-red-600"
                />
                <button
                  onClick={handleTmdbSearch}
                  className="h-11 px-4 bg-red-600 hover:bg-red-500 text-white font-semibold rounded-xl text-sm transition cursor-pointer flex items-center justify-center"
                >
                  Search
                </button>
              </div>

              {/* Advanced search results */}
              <div className="space-y-2 max-h-[300px] overflow-y-auto no-scrollbar pt-2">
                {searchResults.map((m) => (
                  <div
                    key={m.id}
                    onClick={() => selectMovie(m.id)}
                    className="flex gap-3 p-2.5 rounded-xl bg-neutral-950/60 border border-neutral-800 hover:border-red-500/50 cursor-pointer transition"
                  >
                    <img
                      src={m.poster_path ? `${TMDB_IMG}/w92${m.poster_path}` : 'data:image/svg+xml,<svg fill="%23333"/>'}
                      alt=""
                      className="w-10 h-14 rounded-lg object-cover bg-neutral-900"
                      referrerPolicy="no-referrer"
                    />
                    <div className="flex-1 min-w-0 flex flex-col justify-center">
                      <h4 className="text-xs font-semibold text-white truncate">{m.title}</h4>
                      <p className="text-[11px] text-neutral-400 mt-1">
                        {m.release_date ? m.release_date.split('-')[0] : 'N/A'}
                      </p>
                    </div>
                    <div className="flex items-center">
                      <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-red-500/10 text-red-400 border border-red-500/20">
                        {m.id}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Direct TMDB Fetch ID */}
            <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5 space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-neutral-200">
                <Download className="w-4 h-4 text-red-500" />
                <span>Fetch Directly by TMDB ID</span>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="e.g. 299534"
                  value={directTmdbId}
                  onChange={(e) => setDirectTmdbId(e.target.value)}
                  className="flex-1 h-11 px-3 bg-neutral-950 border border-neutral-800 rounded-xl text-sm text-white focus:outline-none focus:border-red-600 focus:ring-1 focus:ring-red-600"
                />
                <button
                  onClick={() => fetchMovieData(directTmdbId)}
                  className="h-11 px-4 bg-neutral-850 hover:bg-neutral-800 text-white border border-neutral-700 font-semibold rounded-xl text-sm transition cursor-pointer"
                >
                  Fetch
                </button>
              </div>
            </div>



            {/* Form Previews */}
            {(moviePoster || movieBackdrop || movieLogo) && (
              <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5 space-y-4">
                <div className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Asset Previews</div>
                <div className="grid grid-cols-3 gap-3">
                  {moviePoster && (
                    <div className="space-y-1">
                      <img src={moviePoster} alt="Poster" className="w-full aspect-[2/3] object-cover rounded-lg border border-neutral-800" referrerPolicy="no-referrer" />
                      <div className="text-[10px] text-center text-neutral-400">Poster</div>
                    </div>
                  )}
                  {movieBackdrop && (
                    <div className="col-span-2 space-y-1">
                      <img src={movieBackdrop} alt="Backdrop" className="w-full aspect-[16/9] object-cover rounded-lg border border-neutral-800" referrerPolicy="no-referrer" />
                      <div className="text-[10px] text-center text-neutral-400">Backdrop</div>
                    </div>
                  )}
                </div>
                {movieLogo && (
                  <div className="space-y-1">
                    <div className="bg-neutral-950 p-2 rounded-lg border border-neutral-800 flex items-center justify-center">
                      <img src={movieLogo} alt="Logo" className="max-h-8 object-contain" referrerPolicy="no-referrer" />
                    </div>
                    <div className="text-[10px] text-center text-neutral-400">Title Logo</div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Details & Custom Links Form Column */}
          <div className="lg:col-span-2 space-y-4">
            <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 space-y-5">
              <div className="flex items-center gap-3 border-b border-neutral-800 pb-3">
                <Film className="w-5 h-5 text-red-500" />
                <h3 className="text-base font-bold text-white">Movie Customization Form</h3>
              </div>

              {/* Form Input Container */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5 col-span-2">
                  <label className="text-xs font-semibold text-neutral-400">Title</label>
                  <input
                    type="text"
                    value={movieTitle}
                    onChange={(e) => setMovieTitle(e.target.value)}
                    placeholder="Enter movie title"
                    className="w-full h-11 px-3 bg-neutral-950 border border-neutral-800 rounded-xl text-sm text-white focus:outline-none focus:border-red-600"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-neutral-400">Poster URL</label>
                  <input
                    type="text"
                    value={moviePoster}
                    onChange={(e) => setMoviePoster(e.target.value)}
                    placeholder="Poster image URL"
                    className="w-full h-11 px-3 bg-neutral-950 border border-neutral-800 rounded-xl text-sm text-white focus:outline-none focus:border-red-600"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-neutral-400">Backdrop URL</label>
                  <input
                    type="text"
                    value={movieBackdrop}
                    onChange={(e) => setMovieBackdrop(e.target.value)}
                    placeholder="Backdrop image URL"
                    className="w-full h-11 px-3 bg-neutral-950 border border-neutral-800 rounded-xl text-sm text-white focus:outline-none focus:border-red-600"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-neutral-400">Title Logo URL</label>
                  <input
                    type="text"
                    value={movieLogo}
                    onChange={(e) => setMovieLogo(e.target.value)}
                    placeholder="Logo PNG URL"
                    className="w-full h-11 px-3 bg-neutral-950 border border-neutral-800 rounded-xl text-sm text-white focus:outline-none focus:border-red-600"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-neutral-400">Year</label>
                    <input
                      type="text"
                      value={movieYear}
                      onChange={(e) => setMovieYear(e.target.value)}
                      placeholder="e.g. 2024"
                      className="w-full h-11 px-3 bg-neutral-950 border border-neutral-800 rounded-xl text-sm text-white focus:outline-none focus:border-red-600"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-neutral-400">Rating</label>
                    <input
                      type="text"
                      value={movieRating}
                      onChange={(e) => setMovieRating(e.target.value)}
                      placeholder="e.g. 8.4"
                      className="w-full h-11 px-3 bg-neutral-950 border border-neutral-800 rounded-xl text-sm text-white focus:outline-none focus:border-red-600"
                    />
                  </div>
                </div>

                <div className="space-y-1.5 col-span-2">
                  <label className="text-xs font-semibold text-neutral-400">Storyline / Overview</label>
                  <textarea
                    value={movieStoryline}
                    onChange={(e) => setMovieStoryline(e.target.value)}
                    rows={3}
                    placeholder="Describe the movie plot..."
                    className="w-full p-3 bg-neutral-950 border border-neutral-800 rounded-xl text-sm text-white focus:outline-none focus:border-red-600 resize-none"
                  />
                </div>

                {movieCast.length > 0 && (
                  <div className="space-y-1.5 col-span-2">
                    <label className="text-xs font-semibold text-neutral-400">Cast Members</label>
                    <div className="flex gap-3 overflow-x-auto pb-2 no-scrollbar">
                      {movieCast.map((c, i) => (
                        <div key={i} className="flex-shrink-0 text-center w-14">
                          <img src={c.photo} alt="" className="w-12 h-12 rounded-xl object-cover border border-neutral-800" referrerPolicy="no-referrer" />
                          <div className="text-[9px] text-neutral-400 truncate mt-1">{c.name}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-1.5 col-span-2">
                  <label className="text-xs font-semibold text-neutral-400">Trailer URL (YouTube)</label>
                  <input
                    type="text"
                    value={movieTrailer}
                    onChange={(e) => setMovieTrailer(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="w-full h-11 px-3 bg-neutral-950 border border-neutral-800 rounded-xl text-sm text-white focus:outline-none focus:border-red-600"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-neutral-400">Language</label>
                  <select
                    value={movieLanguage}
                    onChange={(e) => setMovieLanguage(e.target.value)}
                    className="w-full h-11 px-3 bg-neutral-950 border border-neutral-800 rounded-xl text-sm text-white focus:outline-none focus:border-red-600"
                  >
                    <option value="">Select language</option>
                    <option value="English">English</option>
                    <option value="Hindi">Hindi</option>
                    <option value="Tamil">Tamil</option>
                    <option value="Telugu">Telugu</option>
                    <option value="Malayalam">Malayalam</option>
                    <option value="Kannada">Kannada</option>
                    <option value="Korean">Korean</option>
                    <option value="Japanese">Japanese</option>
                    <option value="Spanish">Spanish</option>
                    <option value="French">French</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-neutral-400">Category</label>
                  <select
                    value={movieCategory}
                    onChange={(e) => setMovieCategory(e.target.value)}
                    className="w-full h-11 px-3 bg-neutral-950 border border-neutral-800 rounded-xl text-sm text-white focus:outline-none focus:border-red-600"
                  >
                    <option value="">Select Category</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </div>

                {/* Free / VIP Access Toggle */}
                <div className="space-y-1.5 col-span-2">
                  <label className="text-xs font-semibold text-neutral-400">Access Type</label>
                  <div className="flex gap-4">
                    <button
                      type="button"
                      onClick={() => setMovieAccess('free')}
                      className={`flex-1 h-11 rounded-xl border font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition ${
                        movieAccess === 'free'
                          ? 'border-emerald-500 bg-emerald-500/10 text-emerald-500'
                          : 'border-neutral-800 bg-neutral-950 text-neutral-400'
                      }`}
                    >
                      <Check className={`w-4 h-4 ${movieAccess === 'free' ? 'opacity-100' : 'opacity-0'}`} />
                      FREE ACCESS
                    </button>
                    <button
                      type="button"
                      onClick={() => setMovieAccess('vip')}
                      className={`flex-1 h-11 rounded-xl border font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition ${
                        movieAccess === 'vip'
                          ? 'border-amber-500 bg-amber-500/10 text-amber-500'
                          : 'border-neutral-800 bg-neutral-950 text-neutral-400'
                      }`}
                    >
                      <Crown className="w-4 h-4 text-amber-500" />
                      VIP ACCESS ONLY
                    </button>
                  </div>
                </div>

                <div className="col-span-2 border-t border-neutral-800 my-2 pt-4">
                  <h4 className="text-xs font-bold text-red-500 uppercase tracking-wider mb-3">
                    Video Player & Media Links
                  </h4>
                </div>

                {/* Play link / Stream Option */}
                <div className="space-y-1.5 col-span-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-neutral-200">
                      Direct Play URL / Stream Link <span className="text-neutral-500">(Optional Embed / Direct MP4)</span>
                    </label>
                    <span className="text-[10px] bg-red-600/15 text-red-400 px-1.5 py-0.5 rounded-md border border-red-500/15">New Option</span>
                  </div>
                  <input
                    type="text"
                    value={movieStreamUrl}
                    onChange={(e) => setMovieStreamUrl(e.target.value)}
                    placeholder="e.g. https://multiembed.mov/directstream.php?video_id=... or direct MP4/HLS"
                    className="w-full h-11 px-3 bg-neutral-950 border border-neutral-800 rounded-xl text-sm text-white focus:outline-none focus:border-red-600"
                  />
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        const targetId = movieTmdbId || directTmdbId;
                        if (!targetId) {
                          showToast('Please fetch or enter TMDB ID first', 'error');
                          return;
                        }
                        const isImdb = targetId.toLowerCase().startsWith('tt');
                        const url = isImdb 
                          ? `https://multiembed.mov/directstream.php?video_id=${targetId}`
                          : `https://multiembed.mov/directstream.php?video_id=${targetId}&tmdb=1`;
                        setMovieStreamUrl(url);
                        showToast('Auto-filled SuperEmbed VIP Stream URL!', 'success');
                      }}
                      className="px-2.5 py-1 bg-red-650/20 hover:bg-red-650/30 text-red-400 border border-red-500/30 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" /> ⚡ SuperEmbed VIP Link
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const targetId = movieTmdbId || directTmdbId;
                        if (!targetId) {
                          showToast('Please fetch or enter TMDB ID first', 'error');
                          return;
                        }
                        const isImdb = targetId.toLowerCase().startsWith('tt');
                        const url = isImdb 
                          ? `https://multiembed.mov/?video_id=${targetId}`
                          : `https://multiembed.mov/?video_id=${targetId}&tmdb=1`;
                        setMovieStreamUrl(url);
                        showToast('Auto-filled SuperEmbed MultiEmbed URL!', 'success');
                      }}
                      className="px-2.5 py-1 bg-blue-650/20 hover:bg-blue-650/30 text-blue-400 border border-blue-500/30 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <Globe className="w-3.5 h-3.5" /> 🌐 SuperEmbed Multi Player
                    </button>
                  </div>
                  <p className="text-[10px] text-neutral-500 leading-normal">
                    Supports direct MP4/HLS/CDN links (including Cloudflare Workers <code>.workers.dev/v/...</code> for In-App, ExoPlayer, VLC &amp; MX Player), SuperEmbed streams, embedded iFrames, or magnet torrent links.
                  </p>
                </div>

                {/* Optional Download Links Section */}
                <div className="space-y-3 col-span-2 bg-neutral-950 p-4 border border-neutral-850 rounded-2xl">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-neutral-300">
                      Download Links <span className="text-neutral-500">(Optional)</span>
                    </label>
                    <span className="text-[10px] text-neutral-500">Links can be blank</span>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="w-16 text-center font-bold text-[10px] px-2 py-1 bg-gradient-to-r from-red-600 to-red-700 rounded text-white select-none">
                        1080p
                      </span>
                      <input
                        type="text"
                        value={link1080}
                        onChange={(e) => setLink1080(e.target.value)}
                        placeholder="1080p high definition download link"
                        className="flex-1 h-9 px-3 bg-neutral-900 border border-neutral-800 rounded-lg text-xs text-white focus:outline-none"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-16 text-center font-bold text-[10px] px-2 py-1 bg-gradient-to-r from-orange-600 to-orange-700 rounded text-white select-none">
                        720p
                      </span>
                      <input
                        type="text"
                        value={link720}
                        onChange={(e) => setLink720(e.target.value)}
                        placeholder="720p high definition download link"
                        className="flex-1 h-9 px-3 bg-neutral-900 border border-neutral-800 rounded-lg text-xs text-white focus:outline-none"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-16 text-center font-bold text-[10px] px-2 py-1 bg-gradient-to-r from-yellow-500 to-yellow-600 rounded text-black select-none">
                        480p
                      </span>
                      <input
                        type="text"
                        value={link480}
                        onChange={(e) => setLink480(e.target.value)}
                        placeholder="480p normal quality download link"
                        className="flex-1 h-9 px-3 bg-neutral-900 border border-neutral-800 rounded-lg text-xs text-white focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

              </div>

              <button
                onClick={handleSave}
                className="w-full h-13 bg-gradient-to-r from-red-600 to-red-800 hover:from-red-500 hover:to-red-700 text-white font-bold rounded-xl text-sm tracking-wide shadow-lg shadow-red-950/40 hover:shadow-red-650/20 transition-all duration-200 cursor-pointer flex items-center justify-center gap-2"
              >
                <Save className="w-4 h-4" /> Save Movie Record
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Edit & Manage Movies Tab */
        <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6">
          <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center border-b border-neutral-800 pb-4 mb-4">
            <h3 className="font-bold text-base text-white flex items-center gap-2">
              <Film className="w-4 h-4 text-red-500" />
              <span>Configure Uploaded Movies</span>
            </h3>
            <div className="relative w-full sm:w-72">
              <input
                type="text"
                placeholder="Search movies..."
                value={listSearch}
                onChange={(e) => setListSearch(e.target.value)}
                className="w-full h-10 pl-9 pr-4 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white focus:outline-none focus:border-red-600"
              />
              <Search className="w-3.5 h-3.5 text-neutral-500 absolute left-3 top-3.5" />
            </div>
          </div>

          <div className="space-y-3" id="moviesList">
            {filteredMovies.length === 0 ? (
              <div className="text-center py-16 text-neutral-500 border border-dashed border-neutral-800 rounded-2xl">
                <HelpCircle className="w-12 h-12 mx-auto mb-3 opacity-30 text-neutral-500" />
                <p className="text-sm">No matched movies in records</p>
              </div>
            ) : (
              filteredMovies.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center gap-4 p-4 bg-neutral-950/70 border border-neutral-800/80 rounded-xl transition hover:border-neutral-700"
                >
                  <img
                    src={m.poster || 'data:image/svg+xml,<svg fill="%23222"/>'}
                    alt=""
                    className="w-12 h-18 rounded-lg object-cover bg-neutral-900 shadow"
                    referrerPolicy="no-referrer"
                  />
                  <div className="flex-1 min-w-0">
                    <h4 className="font-bold text-sm text-white truncate">{m.title}</h4>
                    <div className="text-xs text-neutral-400 mt-1 flex flex-wrap items-center gap-y-1 gap-x-2">
                      <span>{m.year}</span>
                      <span>•</span>
                      <span>{m.category}</span>
                      <span>•</span>
                      <span>{m.language}</span>
                      {m.streamUrl && (
                        <>
                          <span>•</span>
                          <span className="text-blue-400 font-semibold inline-flex items-center gap-1 text-[10px]">
                            <Play className="w-2.5 h-2.5 fill-blue-400" /> Watch
                          </span>
                        </>
                      )}
                    </div>
                    <div className="mt-2 text-[10px] flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded font-bold uppercase tracking-wide ${
                        m.access === 'vip' ? 'bg-amber-500/10 text-amber-500' : 'bg-emerald-500/10 text-emerald-500'
                      }`}>
                        {m.access || 'free'}
                      </span>
                      <span className="bg-neutral-900 border border-neutral-800 text-neutral-400 px-2 py-0.5 rounded font-medium inline-flex items-center gap-1.5">
                        <Eye className="w-3.5 h-3.5 text-neutral-400" />
                        {(viewsMap[m.id || ''] || 0).toLocaleString()} Views
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => setEditingMovie({ ...m })}
                      className="w-8 h-8 rounded-lg bg-blue-600/10 text-blue-500 hover:bg-blue-600/20 flex items-center justify-center cursor-pointer transition border border-blue-500/15"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onDeleteMovie(m.id!)}
                      className="w-8 h-8 rounded-lg bg-red-600/10 text-red-500 hover:bg-red-600/20 flex items-center justify-center cursor-pointer transition border border-red-500/15"
                    >
                      <Trash className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Inline Editing Modal */}
      {editingMovie && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl w-full max-w-xl max-height-[90vh] overflow-y-auto no-scrollbar p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-neutral-850 pb-3">
              <div className="flex items-center gap-2">
                <Edit2 className="w-4 h-4 text-red-500" />
                <h4 className="font-bold text-white text-base">Modify Film Record</h4>
              </div>
              <button
                onClick={() => setEditingMovie(null)}
                className="w-7 h-7 bg-neutral-950 border border-neutral-800 rounded-full flex items-center justify-center text-neutral-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs">
              <div className="space-y-1 py-0.5 md:col-span-2">
                <label className="text-neutral-400 font-semibold">Title</label>
                <input
                  type="text"
                  value={editingMovie.title}
                  onChange={(e) => setEditingMovie({ ...editingMovie, title: e.target.value })}
                  className="w-full h-10 px-3 bg-neutral-950 border border-neutral-800 rounded-lg text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-neutral-400 font-semibold">Poster Link</label>
                <input
                  type="text"
                  value={editingMovie.poster}
                  onChange={(e) => setEditingMovie({ ...editingMovie, poster: e.target.value })}
                  className="w-full h-10 px-3 bg-neutral-950 border border-neutral-800 rounded-lg text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-neutral-400 font-semibold">Backdrop Link</label>
                <input
                  type="text"
                  value={editingMovie.backdrop}
                  onChange={(e) => setEditingMovie({ ...editingMovie, backdrop: e.target.value })}
                  className="w-full h-10 px-3 bg-neutral-950 border border-neutral-800 rounded-lg text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-neutral-400 font-semibold">Title Logo</label>
                <input
                  type="text"
                  value={editingMovie.logo || ''}
                  onChange={(e) => setEditingMovie({ ...editingMovie, logo: e.target.value })}
                  className="w-full h-10 px-3 bg-neutral-950 border border-neutral-800 rounded-lg text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-neutral-400 font-semibold">Year</label>
                  <input
                    type="text"
                    value={editingMovie.year}
                    onChange={(e) => setEditingMovie({ ...editingMovie, year: e.target.value })}
                    className="w-full h-10 px-3 bg-neutral-950 border border-neutral-800 rounded-lg text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-neutral-400 font-semibold">Rating</label>
                  <input
                    type="text"
                    value={editingMovie.rating}
                    onChange={(e) => setEditingMovie({ ...editingMovie, rating: e.target.value })}
                    className="w-full h-10 px-3 bg-neutral-950 border border-neutral-800 rounded-lg text-white"
                  />
                </div>
              </div>

              <div className="space-y-1 md:col-span-2">
                <label className="text-neutral-400 font-semibold">Storyline</label>
                <textarea
                  value={editingMovie.storyline}
                  onChange={(e) => setEditingMovie({ ...editingMovie, storyline: e.target.value })}
                  rows={2}
                  className="w-full p-3 bg-neutral-950 border border-neutral-800 rounded-lg text-white resize-none"
                />
              </div>

              <div className="space-y-1 md:col-span-2">
                <label className="text-neutral-400 font-semibold">Trailer Link</label>
                <input
                  type="text"
                  value={editingMovie.trailer}
                  onChange={(e) => setEditingMovie({ ...editingMovie, trailer: e.target.value })}
                  className="w-full h-10 px-3 bg-neutral-950 border border-neutral-800 rounded-lg text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-neutral-400 font-semibold">Language</label>
                <select
                  value={editingMovie.language}
                  onChange={(e) => setEditingMovie({ ...editingMovie, language: e.target.value })}
                  className="w-full h-10 px-3 bg-neutral-950 border border-neutral-800 rounded-lg text-white"
                >
                  <option value="English">English</option>
                  <option value="Hindi">Hindi</option>
                  <option value="Tamil">Tamil</option>
                  <option value="Telugu">Telugu</option>
                  <option value="Malayalam">Malayalam</option>
                  <option value="Kannada">Kannada</option>
                  <option value="Korean">Korean</option>
                  <option value="Japanese">Japanese</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-neutral-400 font-semibold">Category</label>
                <select
                  value={editingMovie.category || ''}
                  onChange={(e) => setEditingMovie({ ...editingMovie, category: e.target.value })}
                  className="w-full h-10 px-3 bg-neutral-950 border border-neutral-800 rounded-lg text-white"
                >
                  <option value="">Select Category</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1 md:col-span-2">
                <label className="text-neutral-400 font-semibold font-bold text-amber-500">Access Level</label>
                <select
                  value={editingMovie.access || 'free'}
                  onChange={(e) => setEditingMovie({ ...editingMovie, access: e.target.value as 'free' | 'vip' })}
                  className="w-full h-10 px-3 bg-neutral-950 border border-neutral-800 rounded-lg text-white"
                >
                  <option value="free">FREE</option>
                  <option value="vip">VIP</option>
                </select>
              </div>

              <div className="space-y-1.5 md:col-span-2 border-t border-neutral-800 pt-3">
                <div className="flex items-center justify-between">
                  <label className="text-neutral-200 font-semibold text-xs">Direct Streaming Link</label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const targetId = editingMovie.tmdbId;
                        if (!targetId) {
                          showToast('No TMDB ID on this movie', 'error');
                          return;
                        }
                        const isImdb = String(targetId).toLowerCase().startsWith('tt');
                        const url = isImdb 
                          ? `https://multiembed.mov/directstream.php?video_id=${targetId}`
                          : `https://multiembed.mov/directstream.php?video_id=${targetId}&tmdb=1`;
                        setEditingMovie({ ...editingMovie, streamUrl: url });
                        showToast('Auto-filled SuperEmbed VIP Stream URL!', 'success');
                      }}
                      className="px-2 py-0.5 bg-red-650/20 hover:bg-red-650/30 text-red-400 border border-red-500/30 rounded text-[10px] font-bold flex items-center gap-1 cursor-pointer transition"
                    >
                      <Sparkles className="w-3 h-3" /> Auto SuperEmbed VIP
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const targetId = editingMovie.tmdbId;
                        if (!targetId) {
                          showToast('No TMDB ID on this movie', 'error');
                          return;
                        }
                        const isImdb = String(targetId).toLowerCase().startsWith('tt');
                        const url = isImdb 
                          ? `https://multiembed.mov/?video_id=${targetId}`
                          : `https://multiembed.mov/?video_id=${targetId}&tmdb=1`;
                        setEditingMovie({ ...editingMovie, streamUrl: url });
                        showToast('Auto-filled SuperEmbed Multi URL!', 'success');
                      }}
                      className="px-2 py-0.5 bg-blue-650/20 hover:bg-blue-650/30 text-blue-400 border border-blue-500/30 rounded text-[10px] font-bold flex items-center gap-1 cursor-pointer transition"
                    >
                      <Globe className="w-3 h-3" /> Auto Multi
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  value={editingMovie.streamUrl || ''}
                  onChange={(e) => setEditingMovie({ ...editingMovie, streamUrl: e.target.value })}
                  placeholder="Insert play/stream link or SuperEmbed URL"
                  className="w-full h-10 px-3 bg-neutral-950 border border-neutral-800 rounded-lg text-white"
                />
              </div>

              <div className="space-y-2 md:col-span-2 bg-neutral-950 p-3 rounded-lg border border-neutral-850">
                <span className="font-semibold text-neutral-300">Download Links (Optional)</span>
                <div className="space-y-1.5 mt-2">
                  <div className="flex gap-2 items-center">
                    <span className="w-12 text-[10px] bg-red-600/30 text-white font-bold p-1 rounded text-center">1080p</span>
                    <input
                      type="text"
                      value={editingMovie.links?.quality1080 || ''}
                      onChange={(e) => setEditingMovie({
                        ...editingMovie,
                        links: { ...editingMovie.links, quality1080: e.target.value }
                      })}
                      className="flex-1 h-8 px-2 bg-neutral-900 border border-neutral-800 rounded text-xs text-white"
                    />
                  </div>
                  <div className="flex gap-2 items-center">
                    <span className="w-12 text-[10px] bg-orange-600/30 text-white font-bold p-1 rounded text-center">720p</span>
                    <input
                      type="text"
                      value={editingMovie.links?.quality720 || ''}
                      onChange={(e) => setEditingMovie({
                        ...editingMovie,
                        links: { ...editingMovie.links, quality720: e.target.value }
                      })}
                      className="flex-1 h-8 px-2 bg-neutral-900 border border-neutral-800 rounded text-xs text-white"
                    />
                  </div>
                  <div className="flex gap-2 items-center">
                    <span className="w-12 text-[10px] bg-yellow-500/30 text-black font-bold p-1 rounded text-center font-bold">480p</span>
                    <input
                      type="text"
                      value={editingMovie.links?.quality480 || ''}
                      onChange={(e) => setEditingMovie({
                        ...editingMovie,
                        links: { ...editingMovie.links, quality480: e.target.value }
                      })}
                      className="flex-1 h-8 px-2 bg-neutral-900 border border-neutral-800 rounded text-xs text-white"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="flex gap-3 pt-3">
              <button
                onClick={handleUpdate}
                className="flex-1 h-11 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl text-xs transition cursor-pointer"
              >
                Apply Edit Changes
              </button>
              <button
                onClick={() => setEditingMovie(null)}
                className="flex-1 h-11 bg-neutral-950 border border-neutral-800 text-neutral-400 hover:text-white rounded-xl text-xs"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

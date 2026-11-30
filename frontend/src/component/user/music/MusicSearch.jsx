import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch, readError } from '../../../lib/api';
import './MusicSearch.css';
export default function MusicSearch() {
  const [query, setQuery] = useState('');
  const [songs, setSongs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const username = localStorage.getItem('username');
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    const timer = setTimeout(async () => {
      try {
        const response = await apiFetch(`/user/music/search?q=${encodeURIComponent(query)}`, { signal: controller.signal });
        if (!response.ok) throw new Error(await readError(response));
        const data = await response.json();
        if (!controller.signal.aborted) setSongs(data);
      } catch (error) { if (!controller.signal.aborted) setError(error.message); }
      finally { if (!controller.signal.aborted) setLoading(false); }
    }, 300);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [query]);
  return <section className="music-search-section">
    <div className="music-search-header"><input type="search" aria-label="Search music" placeholder="Search music or artists..." value={query} onChange={event => setQuery(event.target.value)} className="music-search-header-search-bar"/></div>
    {loading && <p className="page-status" role="status">Searching...</p>}
    {error && <p className="page-status" role="alert">{error}</p>}
    {!loading && !error && !songs.length && <p className="page-status">No music found.</p>}
    <div className="music-search-list">{songs.map(song => <Link key={song.id} to={`/${username}/music/${song.id}`} className="music-search-link">
      <article className="music-search-card"><img src={song.image || '/image-placeholder.svg'} alt={song.title} loading="lazy" className="music-search-card-img"/>
        <div className="music-search-card-content"><h3 className="music-search-card-title">{song.title}</h3><p className="music-search-card-artist">{song.artists?.join(', ')}</p></div>
      </article></Link>)}</div>
  </section>;
}

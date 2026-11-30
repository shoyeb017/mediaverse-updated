import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { apiFetch, readError } from '../../../lib/api';
import SearchFilter from './SearchFilter';
import SearchResults from './SearchResults';
import './Search.css';
export default function Search() {
  const [params, setParams] = useSearchParams();
  const searchTerm = params.get('q') || '';
  const selectedMediaType = params.get('type') || '';
  const genreKey = params.get('genres') || '';
  const selectedGenres = genreKey ? genreKey.split(',') : [];
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const update = (key, value) => setParams(previous => { const next = new URLSearchParams(previous); value ? next.set(key, value) : next.delete(key); return next; }, { replace: true });
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    const timer = setTimeout(async () => {
      try {
        const response = await apiFetch('/media/search', { method: 'POST', signal: controller.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ searchTerm, selectedGenres: genreKey ? genreKey.split(',') : [], selectedMediaType }) });
        if (!response.ok) throw new Error(await readError(response));
        const data = await response.json();
        if (!controller.signal.aborted) setResults(data);
      } catch (error) { if (!controller.signal.aborted) setError(error.message); }
      finally { if (!controller.signal.aborted) setLoading(false); }
    }, 300);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [searchTerm, genreKey, selectedMediaType]);
  return <div><SearchFilter searchTerm={searchTerm} setSearchTerm={value => update('q', value)}
    selectedGenres={selectedGenres} setSelectedGenres={value => update('genres', value.join(','))}
    selectedMediaType={selectedMediaType} setSelectedMediaType={value => update('type', value)}/>
    {loading && <p className="page-status" role="status">Searching?</p>}
    {error && <p className="page-status" role="alert">{error}</p>}
    {!loading && !error && !results.length && <p className="page-status">No titles match these filters.</p>}
    {!error && <SearchResults results={results}/>}</div>;
}

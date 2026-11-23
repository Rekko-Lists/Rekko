import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import EpisodeRatingInputs from '../src/components/ui/anime-detail/EpisodeRatingInputs';
import '../src/index.css';

function Fixture() {
  const [episodes, setEpisodes] = useState(6);
  const [rating, setRating] = useState(0);
  const [fail, setFail] = useState(false);
  return <div style={{ width: 209 }}>
    <button onClick={() => setFail(!fail)}>Toggle failure</button>
    <EpisodeRatingInputs totalEpisodes={64} episodeProgress={episodes} rating={rating}
      onEpisodesChange={async value => { setEpisodes(value); }}
      onRatingChange={async value => { if (fail) throw new Error('offline'); setRating(value); }} />
    <output>{episodes}:{rating}</output>
  </div>;
}
createRoot(document.getElementById('root')!).render(<Fixture />);

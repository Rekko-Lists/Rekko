import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import api from '../src/lib/api';
import AnimeSearchSelect from '../src/components/ui/common/AnimeSearchSelect';
import AnimeGuessInput from '../src/components/animedle/AnimeGuessInput';
import CreatePostModal from '../src/components/ui/post/CreatePostModal';

api.defaults.adapter = async (config) => ({
  data: { data: { animes: [{ malId: 123, name: 'Mock Anime', imgMedium: '' }] } },
  status: 200, statusText: 'OK', headers: {}, config,
});

function Fixture() {
  const [selected, setSelected] = useState('');
  const [guess, setGuess] = useState('');
  const [open, setOpen] = useState(false);
  return <>
    <button onClick={() => setOpen(true)}>Open modal</button>
    <button>Background</button>
    <AnimeSearchSelect value={selected ? 123 : null} selectedName={selected} onSelect={(_, name) => setSelected(name)} onClear={() => setSelected('')} />
    <AnimeGuessInput onGuess={setGuess} />
    <output data-testid="guess">{guess}</output>
    <CreatePostModal isOpen={open} onClose={() => setOpen(false)} />
  </>;
}
createRoot(document.getElementById('root')!).render(<Fixture />);

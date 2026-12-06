import { Cloud, CloudOff } from 'lucide-react';

interface Props {
  enabled: boolean;
  onToggle: () => void;
}

const styles = {
  // bottom-20 en movil para no chocar con la bottom nav
  button: 'rk-btn fixed bottom-20 left-4 z-40 lg:bottom-4 lg:z-50',
};

export default function ExploreCloudToggle({ enabled, onToggle }: Props) {
  return (
    <button type="button" className={styles.button} onClick={onToggle} aria-pressed={enabled}>
      {enabled ? <Cloud size={16} /> : <CloudOff size={16} />}
      Clouds: {enabled ? 'on' : 'off'}
    </button>
  );
}

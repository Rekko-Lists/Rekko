const styles = {
  banner: 'relative flex h-[110px] items-center overflow-hidden rounded-card border-[1.5px] border-border bg-[#FF8A00] sm:h-[164px]',
  clouds: 'pointer-events-none absolute inset-0 bg-[url("/bg-clouds-banner.png")] bg-cover bg-center bg-no-repeat',
  logo: 'relative z-10 ml-[8%] w-[260px] max-w-[42vw] object-contain drop-shadow-[0_2px_2px_rgba(0,0,0,0.18)]',
  sword:
    'absolute right-[6%] top-1/2 z-10 h-[92px] translate-x-[-15%] translate-y-[-40%] object-contain drop-shadow-[0_4px_6px_rgba(0,0,0,0.2)] sm:h-[138px]',
};

export default function ExploreHeroBanner() {
  return (
    <header className={styles.banner}>
      <div className={styles.clouds} aria-hidden="true" />
      <h1 className="sr-only">Explore Rekko</h1>
      <img src="/RekkoText.png" alt="Rekko" className={styles.logo} />
      <img src="/RekkoSwordBanner.png" alt="" aria-hidden="true" className={styles.sword} />
    </header>
  );
}

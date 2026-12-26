import PublicHeader from '../components/PublicHeader';
import Footer from '../components/Footer';

const PICS = ['artitems1', 'art', 'art1', 'art3', 'art2', 'art5', 'artitems'];

export default function Home() {
  const strip = PICS.map((p) => <img key={p} src={`/pics/${p}.jpg`} alt="Art supplies" />);
  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader />
      <div className="marquee-container">
        <div className="marquee-track">
          <div className="marquee-content">{strip}</div>
          <div className="marquee-content" aria-hidden="true">{strip}</div>
        </div>
      </div>
      <main className="flex-1 text-center px-5 py-10">
        <h1 style={{ fontWeight: 700 }}>Hello, Welcome to Inizio, where we share and care together. &lt;3</h1>
        <p className="mt-4 text-xl font-bold text-accent">Buy and sell art supplies from artists near you</p>
        <p className="mt-3 text-xl font-bold text-accent">Paints, brushes, canvases and more. Give your unused supplies a second life.</p>
      </main>
      <Footer />
    </div>
  );
}
